"use strict";
const QR = "QR_CODE",
  CODE = "CODE_39",
  names = { [QR]: "QR Code", [CODE]: "Code 39" };
const lists = { generator: [], reader: [], history: [] };
let page = "designer",
  db,
  selected = new Set(),
  offset = 0,
  sortKey = "",
  direction = 1,
  filtered = [],
  columns = [],
  hiddenCols = new Set();
const rows = () => lists[page],
  size = 20;
function guard(fn) {
  return async (e) => {
    try {
      await fn(e);
    } catch (err) {
      toast(err.message);
    }
  };
}
function choices(id, values) {
  const s = $(id),
    v = s.value;
  s.replaceChildren(...values.map((x) => new Option(x, x)));
  if (values.includes(v)) s.value = v;
}
function openWorkspace(next) {
  stopCamera();
  page = next;
  $("results").hidden = next === "designer";
  $("formatsPanel").hidden = next !== "history";
  if (next === "designer") return;
  if (next === "history") renderHistory();
  for (const id of ["genFormat", "scanFormat", "historyFormat"])
    choices(id, ["Raw content", "Current draft", ...saved.map((f) => f.name)]);
  $("resultTitle").textContent = {
    generator: "Generation results",
    reader: "Scan results",
    history: "Activity",
  }[page];
  $("dedup").hidden = page !== "reader";
  $("remove").hidden = page !== "history";
  choices("fileType", [
    "Excel",
    "CSV",
    "JSON",
    "TXT",
    "ZIP",
    "Copy",
    "Print",
    ...(page === "reader" ? [] : ["PNG", "SVG"]),
  ]);
  selected.clear();
  $("scope").selectedIndex = 0;
  hiddenCols.clear();
  sortKey = "";
  $("reset").click();
  preview();
}
function schemaFor(id) {
  const i = $(id).selectedIndex;
  return i <= 0 ? null : normalize(i === 1 ? format : saved[i - 2]);
}
function fieldsFor(s) {
  if (!s) return [];
  const keys = s.fields.map((f) => f.name.trim());
  if (new Set(keys).size !== keys.length) throw Error("Use unique field names");
  return s.fields;
}
function encode(s, values) {
  return fieldsFor(s)
    .map((f) => {
      const v = f.type === "Constant" ? f.value : String(values[f.name] ?? "");
      const err = checkField({ ...f, value: v });
      if (err) throw Error(f.name + " " + err);
      const pad = f.padding.repeat(f.length - lengthOf(v));
      return f.alignment === "right" ? pad + v : v + pad;
    })
    .join("");
}
function parseRow(r, s) {
  r.fields = {};
  r.format = s?.name || "—";
  r.error = "";
  try {
    if (!r.content) throw Error("No barcode detected");
    if (r.type === CODE && !/^[A-Z0-9 .$/+%\-]+$/.test(r.content))
      throw Error("Invalid Code 39 characters");
    if (s) {
      const chars = Array.from(r.content);
      let pos = 0;
      for (const f of fieldsFor(s)) {
        const part = chars.slice(pos, (pos += f.length));
        if (part.length !== f.length) throw Error("Too short at " + f.name);
        if (
          f.type === "Constant" &&
          part.join("") !== encode({ fields: [f] }, {})
        )
          throw Error(f.name + " mismatch");
        const right = f.alignment === "right";
        if (right) part.reverse();
        while (part.length && part.at(-1) === f.padding) part.pop();
        if (right) part.reverse();
        const value =
          f.type === "Constant"
            ? f.value
            : part.join("") ||
              (f.type === "Numeric" && f.padding === "0" ? "0" : "");
        const err = checkField({ ...f, value });
        if (err || !value) throw Error(f.name + " " + (err || "is empty"));
        r.fields["Field · " + f.name] = value;
      }
      if (pos !== chars.length) throw Error("Expected " + pos + " characters");
      if (s.barcodeType !== r.type) throw Error("Barcode type mismatch");
    }
  } catch (e) {
    r.error = e.message;
  }
  return r;
}
function record(content, type, source, s) {
  return parseRow(
    { id: crypto.randomUUID(), time: Date.now(), content, type, source },
    s,
  );
}
function persist(add = [], remove = []) {
  if (!db) return;
  const t = db.transaction("results", "readwrite"),
    store = t.objectStore("results");
  t.onabort = () => {
    $("storage").textContent = "Save failed · session only";
    toast("History could not be saved");
  };
  remove.forEach((id) => store.delete(id));
  add.forEach((r) => store.put(r));
}
function append(target, batch) {
  lists[target].push(...batch);
  lists.history.unshift(...batch.map((r) => ({ ...r })));
  persist(batch);
  if (page === target || page === "history") {
    offset =
      page === target ? Math.floor((rows().length - 1) / size) * size : 0;
    draw();
  }
}
function barcode(r) {
  if (!names[r.type] || !r.content) throw Error("Cannot generate this barcode");
  if (r.type === CODE && !/^[A-Z0-9 .$/+%\-]+$/.test(r.content))
    throw Error("Invalid Code 39 characters");
  return bwipjs.toSVG({
    bcid: r.type === QR ? "qrcode" : "code39",
    text: r.content,
    scale: 3,
    padding: 10,
    backgroundcolor: "FFFFFF",
    ...(r.type === CODE ? { height: 14 } : {}),
  });
}
function imageOf(r) {
  const img = element("img");
  img.alt = "Barcode";
  img.src =
    "data:image/svg+xml;charset=utf-8," + encodeURIComponent(barcode(r));
  return img;
}
const lines = () =>
  $("genContent")
    .value.split(/\r?\n/)
    .filter((x) => x.length);
function preview() {
  const box = $("preview"),
    data = lines();
  box.replaceChildren();
  $("genCount").textContent = data.length + " labels";
  $("generate").disabled = !data.length;
  if (!data.length) {
    box.textContent = "Enter content to preview a label";
    return;
  }
  try {
    const r = record(data[0], $("genType").value, "", schemaFor("genFormat"));
    box.append(
      imageOf(r),
      element(
        "p",
        "",
        r.error || "First label · " + lengthOf(r.content) + " characters",
      ),
    );
  } catch (e) {
    box.textContent = e.message || String(e);
  }
}
$("genContent").oninput = preview;
$("genType").onchange = preview;
$("genFormat").onchange = guard(() => {
  const s = schemaFor("genFormat");
  if (s) $("genType").value = s.barcodeType;
  preview();
});
function loadBatch(content, type, index) {
  go("generator");
  $("genContent").value = content;
  $("genType").value = type;
  $("genFormat").selectedIndex = index;
  preview();
}
$("useFormat").onclick = () => loadBatch(output, format.barcodeType, 1);
const example = () =>
  ["001", "002", "001"].map((n) =>
    encode(sample(), {
      Date: "20261222",
      "Item Code": "ITEM" + n,
      "Lot No.": "LOT" + n,
      Qty: n === "001" ? 150 : 200,
    }),
  );
function exampleIndex() {
  const s = sample();
  if (JSON.stringify(format) === JSON.stringify(s)) return 1;
  const index = saved.findIndex((f) => f.name === s.name);
  return index < 0 ? 0 : index + 2;
}
$("sampleBatch").onclick = () =>
  loadBatch(example().join("\n"), QR, exampleIndex());
$("generate").onclick = guard(() => {
  const s = schemaFor("genFormat"),
    batch = lines().map((v, i) => {
      const r = record(v, $("genType").value, "Generator " + (i + 1), s);
      try {
        barcode(r);
      } catch (e) {
        r.error = e.message || String(e);
      }
      return r;
    });
  append("generator", batch);
});
$("demo").onclick = () => {
  $("scanFormat").selectedIndex = exampleIndex();
  append(
    "reader",
    example().map((v, i) =>
      record(v, QR, "Sample " + (i + 1), schemaFor("scanFormat")),
    ),
  );
};
$("scanFormat").onchange = guard(() => {
  const s = schemaFor("scanFormat");
  lists.reader.forEach((r) => parseRow(r, s));
  draw();
});
async function decode(img, w, h) {
  const c = element("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0);
  return (await zbarWasm.scanImageData(ctx.getImageData(0, 0, w, h))).map(
    (sym) => ({
      content: sym.decode(),
      type: { 64: QR, 39: CODE }[sym.type] || sym.typeName,
    }),
  );
}
async function readFiles(files) {
  for (const f of files) {
    $("fileInfo").textContent = "Reading " + f.name;
    const url = URL.createObjectURL(f),
      img = $("imagePreview");
    try {
      img.src = url;
      img.hidden = false;
      await img.decode();
      const hits = await decode(img, img.naturalWidth, img.naturalHeight);
      if (!hits.length) hits.push({ content: "", type: "—" });
      append(
        "reader",
        hits.map((h, i) =>
          record(
            h.content,
            h.type,
            f.name + " #" + (i + 1),
            schemaFor("scanFormat"),
          ),
        ),
      );
    } catch (e) {
      toast(f.name + ": " + e.message);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  $("fileInfo").textContent = "Ready";
}
$("chooseImage").onclick = () => $("imageFile").click();
$("imageFile").onchange = (e) => {
  readFiles([...e.target.files]);
  e.target.value = "";
};
$("dropzone").ondragover = (e) => e.preventDefault();
$("dropzone").ondrop = (e) => {
  e.preventDefault();
  readFiles(e.dataTransfer.files);
};
document.addEventListener("paste", (e) => {
  if (page === "reader" && e.clipboardData.files.length)
    readFiles(e.clipboardData.files);
});
const video = $("video");
function stopCamera() {
  video.srcObject?.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
  video.hidden = true;
  $("camera").textContent = "Start camera";
}
window.addEventListener("pagehide", stopCamera);
$("camera").onclick = guard(async () => {
  if (video.srcObject) return stopCamera();
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: "environment" },
  });
  if (page !== "reader") {
    stream.getTracks().forEach((t) => t.stop());
    return;
  }
  video.srcObject = stream;
  video.hidden = false;
  $("imagePreview").hidden = true;
  $("camera").textContent = "Stop camera";
  try {
    await video.play();
    let last = new Set();
    while (video.srcObject === stream) {
      const hits = await decode(video, video.videoWidth, video.videoHeight);
      if (video.srcObject !== stream) break;
      const batch = hits
        .filter((h) => !last.has(h.content))
        .map((h) =>
          record(h.content, h.type, "Camera", schemaFor("scanFormat")),
        );
      if (batch.length) append("reader", batch);
      last = new Set(hits.map((h) => h.content));
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  } finally {
    if (video.srcObject === stream) stopCamera();
  }
});

function checkbox(value, fn, label) {
  const b = element("input");
  b.type = "checkbox";
  b.checked = value;
  b.ariaLabel = label;
  b.onchange = () => {
    fn(b.checked);
    draw();
  };
  return b;
}
function localDate(t) {
  const d = new Date(t);
  return new Date(t - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
function values(r) {
  return {
    Content: r.content,
    Type: names[r.type] || r.type,
    Length: lengthOf(r.content),
    Status: r.error || (r.duplicate ? "Duplicate" : "Valid"),
    Format: r.format,
    ...r.fields,
    Source: r.source,
    Time: localDate(r.time) + " " + new Date(r.time).toLocaleTimeString(),
  };
}
function draw() {
  if (page === "designer") return;
  const data = rows(),
    seen = new Set();
  for (const r of data) {
    r.duplicate = page === "reader" && !!r.content && seen.has(r.content);
    if (r.content) seen.add(r.content);
  }
  $("stats").textContent =
    data.filter((r) => r.content).length +
    " scanned   ·   " +
    seen.size +
    " unique   ·   " +
    data.filter((r) => r.duplicate).length +
    " duplicates";
  const fields = [...new Set(data.flatMap((r) => Object.keys(r.fields)))];
  columns = [
    "Content",
    "Type",
    "Length",
    "Status",
    "Format",
    ...fields,
    "Source",
    "Time",
  ];
  choices("caption", ["Content", ...fields]);
  $("labels").hidden = page === "reader";
  choices("filename", ["Content", ...fields]);
  choices("kind", [
    "All types",
    ...new Set(data.map((r) => names[r.type] || r.type)),
  ]);
  choices("schema", ["All formats", ...new Set(data.map((r) => r.format))]);
  choices("statusFilter", ["All statuses", "Valid", "Invalid", "Duplicate"]);
  const q = $("query").value.toLowerCase();
  filtered = data.filter(
    (r) =>
      (!$("kind").selectedIndex || values(r).Type === $("kind").value) &&
      (!$("schema").selectedIndex || r.format === $("schema").value) &&
      (!$("day").value || localDate(r.time) === $("day").value) &&
      [true, !r.error && !r.duplicate, !!r.error, r.duplicate][
        $("statusFilter").selectedIndex
      ] &&
      (!q || Object.values(values(r)).join(" ").toLowerCase().includes(q)),
  );
  if (sortKey)
    filtered.sort(
      (a, b) =>
        direction *
        String(
          sortKey === "Time" ? a.time : (values(a)[sortKey] ?? ""),
        ).localeCompare(
          String(sortKey === "Time" ? b.time : (values(b)[sortKey] ?? "")),
          undefined,
          { numeric: true },
        ),
    );
  if (offset >= filtered.length) offset = 0;
  const slice = filtered.slice(offset, offset + size);
  const table = $("grid");
  table.replaceChildren();
  const head = table.createTHead().insertRow(),
    body = table.createTBody();
  function header(node) {
    const th = element("th");
    th.append(node);
    head.append(th);
  }
  function mark(r, on) {
    if (on) selected.add(r.id);
    else selected.delete(r.id);
  }
  header(
    checkbox(
      slice.length > 0 && slice.every((r) => selected.has(r.id)),
      (v) => slice.forEach((r) => mark(r, v)),
      "Select page",
    ),
  );
  $("columns").replaceChildren();
  for (const k of columns) {
    const label = element("label");
    label.append(
      checkbox(
        !hiddenCols.has(k),
        (v) => (v ? hiddenCols.delete(k) : hiddenCols.add(k)),
        k,
      ),
      k,
    );
    $("columns").append(label);
    if (hiddenCols.has(k)) continue;
    const b = element(
      "button",
      "text-btn",
      k + (sortKey === k ? (direction === 1 ? " ↑" : " ↓") : ""),
    );
    b.onclick = () => {
      direction = sortKey === k ? -direction : 1;
      sortKey = k;
      offset = 0;
      draw();
    };
    header(b);
  }
  for (const r of slice) {
    const tr = body.insertRow(),
      v = values(r);
    cell(
      tr,
      checkbox(selected.has(r.id), (on) => mark(r, on), "Select " + r.content),
    );
    for (const k of columns)
      if (!hiddenCols.has(k))
        cell(
          tr,
          k === "Status"
            ? element(
                "span",
                r.error ? "bad" : r.duplicate ? "warn" : "ok",
                v[k],
              )
            : (v[k] ?? ""),
        );
  }
  if (!slice.length) {
    const td = body.insertRow().insertCell();
    td.colSpan = head.cells.length;
    td.textContent = data.length ? "No matching rows" : "No results yet";
  }
  $("summary").textContent =
    (slice.length ? offset + 1 : 0) +
    "–" +
    (offset + slice.length) +
    " of " +
    filtered.length +
    " · " +
    selected.size +
    " selected";
  $("prev").disabled = !offset;
  $("next").disabled = offset + size >= filtered.length;
  for (const id of ["parse", "remove", "reuse"])
    $(id).disabled = !selected.size;
  $("dedup").disabled = !data.some((r) => r.duplicate);
  $("download").disabled = !data.length;
}
const controls = ["query", "kind", "schema", "day", "statusFilter"];
controls.forEach(
  (id) =>
    ($(id).oninput = () => {
      offset = 0;
      draw();
    }),
);
$("reset").onclick = () => {
  controls.forEach((id) => ($(id).value = ""));
  offset = 0;
  draw();
};
$("next").onclick = () => {
  offset += size;
  draw();
};
$("prev").onclick = () => {
  offset -= size;
  draw();
};
const chosen = () => rows().filter((r) => selected.has(r.id));
$("dedup").onclick = () => {
  lists.reader = rows().filter((r) => !r.duplicate);
  selected.clear();
  draw();
};
$("remove").onclick = () => {
  if (confirm("Delete " + selected.size + " history entries?")) {
    persist([], Array.from(selected));
    lists.history = rows().filter((r) => !selected.has(r.id));
    selected.clear();
    draw();
  }
};
$("parse").onclick = guard(() => {
  const s = schemaFor("historyFormat"),
    batch = chosen();
  batch.forEach((r) => parseRow(r, s));
  persist(batch);
  draw();
});
$("reuse").onclick = () => {
  const batch = chosen(),
    type = batch[0].type;
  if (
    !names[type] ||
    batch.some((r) => r.type !== type || !r.content || /[\r\n]/.test(r.content))
  )
    return toast("Choose single-line labels of one supported type");
  loadBatch(batch.map((r) => r.content).join("\n"), type, 0);
};
function initHistory() {
  const req = indexedDB.open("anybarcode-v2", 1);
  req.onupgradeneeded = () =>
    req.result.createObjectStore("results", { keyPath: "id" });
  req.onerror = () => {
    $("storage").textContent = "Session only · storage unavailable";
  };
  req.onsuccess = () => {
    db = req.result;
    const read = db.transaction("results").objectStore("results").getAll();
    read.onsuccess = () => {
      const pending = lists.history;
      persist(pending);
      lists.history = pending.concat(
        read.result.sort((a, b) => b.time - a.time),
      );
      if (page === "history") draw();
    };
  };
}
render();
try {
  initHistory();
} catch {
  $("storage").textContent = "Session only";
}
