"use strict";
function saveFile(name, data) {
  const a = element("a");
  a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function csvRows(text) {
  const result = [];
  let row = [],
    value = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        value += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && c === ",") {
      row.push(value);
      value = "";
    } else if (!quoted && /[\r\n]/.test(c)) {
      row.push(value);
      result.push(row);
      row = [];
      value = "";
      if (c === "\r" && text[i + 1] === "\n") i++;
    } else value += c;
  }
  if (quoted) throw Error("Unclosed CSV quote");
  if (row.length || value) result.push([...row, value]);
  return result;
}
$("loadFile").onclick = () => $("sheet").click();
$("sheet").onchange = guard(async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  let matrix = [];
  if (/\.csv$/i.test(file.name)) matrix = csvRows(await file.text());
  else {
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(await file.arrayBuffer());
    book.worksheets[0].eachRow((row) =>
      matrix.push(
        Array.from(
          { length: row.cellCount },
          (_, i) => row.getCell(i + 1).text,
        ),
      ),
    );
  }
  const headers =
      matrix.shift()?.map((h) => h.trim().replace(/^Field · /, "")) || [],
    s = schemaFor("genFormat");
  const idx = headers.findIndex((h) => h.toLowerCase() === "content");
  if (
    idx < 0 &&
    (!s ||
      fieldsFor(s).some(
        (f) => f.type !== "Constant" && !headers.includes(f.name),
      ))
  )
    throw Error("Use a Content header or match all format fields");
  const data = matrix
    .filter((row) => row.some(Boolean))
    .map((row) =>
      idx >= 0
        ? row[idx]
        : encode(s, Object.fromEntries(headers.map((h, i) => [h, row[i]]))),
    );
  if (!data.length || data.some((x) => !x || /[\r\n]/.test(x)))
    throw Error("Expected one non-empty label per row");
  $("genContent").value = data.join("\n");
  preview();
});
function csvCell(v) {
  return (
    '"' +
    String(v)
      .replace(/^(?=\s*[=+\-@])/, "'")
      .replaceAll('"', '""') +
    '"'
  );
}
async function png(r) {
  const img = imageOf(r);
  await img.decode();
  const c = element("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  c.getContext("2d").drawImage(img, 0, 0);
  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(Error("Image too large")))),
  );
}
$("download").onclick = guard(async () => {
  const batch = exportRows();
  if (!batch.length) throw Error("No rows in this scope");
  const type = $("fileType").value,
    key = $("filename").value,
    cols = columns.slice(),
    data = batch.map(values);
  const matrix = [cols, ...data.map((v) => cols.map((k) => v[k] ?? ""))];
  const csv = () =>
    "\ufeff" + matrix.map((row) => row.map(csvCell).join(",")).join("\r\n");
  const text = () =>
    matrix
      .map((row) =>
        row.map((x) => String(x).replace(/[\r\n\t]/g, " ")).join("\t"),
      )
      .join("\r\n");
  const filename = (i) =>
    String(data[i][key] || "label")
      .replace(/[^\p{L}\p{N}_.-]+/gu, "_")
      .slice(0, 70) +
    "-" +
    (i + 1);
  if (type === "CSV") return saveFile("results.csv", csv());
  if (type === "TXT") return saveFile("results.txt", text());
  if (type === "Copy") {
    await navigator.clipboard.writeText(text());
    return toast("Copied " + batch.length + " rows");
  }
  if (type === "JSON")
    return saveFile("results.json", JSON.stringify(data, null, 2));
  if (type === "Excel") {
    const book = new ExcelJS.Workbook(),
      sheet = book.addWorksheet("Results");
    sheet.addRows(matrix);
    sheet.getRow(1).font = { bold: true };
    sheet.columns.forEach((c) => (c.width = 22));
    sheet.views = [{ state: "frozen", ySplit: 1 }];
    return saveFile("results.xlsx", await book.xlsx.writeBuffer());
  }
  if (type === "Print") {
    const area = element("section");
    area.id = "printArea";
    const table = element("table");
    area.append(table);
    const images = [];
    matrix.forEach((row, i) => {
      const tr = table.insertRow();
      row.forEach((x) => cell(tr, x));
      if (i && page !== "reader" && !batch[i - 1].error) {
        try {
          const img = imageOf(batch[i - 1]);
          images.push(img.decode());
          cell(tr, img);
        } catch {}
      }
    });
    document.body.append(area);
    try {
      await Promise.allSettled(images);
      window.print();
    } finally {
      area.remove();
    }
    return;
  }
  const zip = new JSZip();
  if (type === "ZIP") zip.file("results.csv", csv());
  if (page !== "reader")
    for (const [i, r] of batch.entries()) {
      if (type === "ZIP" && (r.error || !names[r.type])) continue;
      const ext = type === "SVG" ? "svg" : "png",
        file = filename(i) + "." + ext,
        blob = ext === "png" ? await png(r) : barcode(r);
      if (batch.length === 1 && type !== "ZIP") return saveFile(file, blob);
      zip.file(file, blob);
    }
  saveFile("results.zip", await zip.generateAsync({ type: "blob" }));
});
$("backup").onclick = () =>
  saveFile(
    "history.json",
    JSON.stringify({ version: 2, history: lists.history }),
  );
$("restore").onclick = () => $("archive").click();
$("archive").onchange = guard(async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  const obj = JSON.parse(await file.text());
  if (
    obj.version !== 2 ||
    !Array.isArray(obj.history) ||
    obj.history.some(
      (r) =>
        !r ||
        !Number.isFinite(new Date(r.time).getTime()) ||
        typeof r.time !== "number" ||
        !r.fields ||
        Object.entries(r.fields).some(
          ([k, v]) => !k.startsWith("Field · ") || typeof v !== "string",
        ) ||
        ["content", "id", "source", "type", "format", "error"].some(
          (k) => typeof r[k] !== "string",
        ),
    )
  )
    throw Error("Invalid history backup");
  const ids = new Set(lists.history.map((r) => r.id)),
    fresh = obj.history.filter((r) => !ids.has(r.id) && ids.add(r.id));
  lists.history = fresh.concat(lists.history);
  persist(fresh);
  draw();
  toast(fresh.length + " entries restored");
});
