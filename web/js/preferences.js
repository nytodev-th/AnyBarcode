"use strict";
function exportRows() {
  return [filtered, chosen(), rows()][$("scope").selectedIndex].slice();
}
$("printLabels").onclick = guard(async () => {
  const data = exportRows();
  if (!data.length || data.some((r) => r.error))
    throw Error("Select valid labels and check export scope");
  const area = element("section");
  area.id = "printArea";
  area.className = "labels";
  area.style.gridTemplateColumns =
    "repeat(" +
    Math.min(4, Math.max(1, Math.floor(+$("across").value))) +
    ",minmax(0,1fr))";
  const images = [];
  for (const r of data) {
    const card = element("article"),
      img = imageOf(r);
    card.style.height = Math.min(150, Math.max(25, +$("height").value)) + "mm";
    card.append(
      img,
      element("small", "", values(r)[$("caption").value] || r.content),
    );
    area.append(card);
    images.push(img.decode());
  }
  document.body.append(area);
  try {
    await Promise.all(images);
    window.print();
  } finally {
    area.remove();
  }
});
const thai = {
  Generator: "สร้างบาร์โค้ด",
  Reader: "อ่านบาร์โค้ด",
  History: "ประวัติ",
  "Format Designer": "ออกแบบรูปแบบ",
  Workspace: "พื้นที่ทำงาน",
  "Local workspace": "ทำงานในเครื่อง",
  "Format settings": "ตั้งค่ารูปแบบ",
  "Format name": "ชื่อรูปแบบ",
  "Barcode type": "ชนิดบาร์โค้ด",
  "Saved formats": "รูปแบบที่บันทึก",
  "Save format": "บันทึกรูปแบบ",
  "+ New format": "+ รูปแบบใหม่",
  "Field definition": "กำหนดฟิลด์",
  "+ Add field": "+ เพิ่มฟิลด์",
  "Field name": "ชื่อฟิลด์",
  Length: "ความยาว",
  Type: "ชนิด",
  Alignment: "จัดแนว",
  Padding: "อักขระเติม",
  Position: "ตำแหน่ง",
  Actions: "จัดการ",
  "Test input": "ทดสอบข้อมูล",
  "Clear values": "ล้างค่า",
  "Live format preview": "ตัวอย่างรูปแบบ",
  "Data structure": "โครงสร้างข้อมูล",
  "Encoded content": "ข้อมูลที่เข้ารหัส",
  Copy: "คัดลอก",
  "Use format in Generator →": "ใช้รูปแบบนี้สร้างบาร์โค้ด →",
  "Edit format": "แก้ไขรูปแบบ",
  "Barcode input": "ข้อมูลบาร์โค้ด",
  "Import CSV / Excel": "นำเข้า CSV / Excel",
  "Validate against": "ตรวจสอบด้วย",
  "Content · one barcode per line": "ข้อมูล · หนึ่งรายการต่อบรรทัด",
  "Try WMS batch": "ลองชุดข้อมูล WMS",
  Generate: "สร้างบาร์โค้ด",
  "Barcode preview": "ตัวอย่างบาร์โค้ด",
  "Try sample scans": "ลองข้อมูลสแกน",
  "Drop images here": "วางภาพที่นี่",
  "Browse images": "เลือกภาพ",
  "Parse with": "แยกข้อมูลด้วย",
  "Start camera": "เปิดกล้อง",
  "Scan monitor": "หน้าจอสแกน",
  Backup: "สำรองข้อมูล",
  Restore: "กู้คืน",
  "Re-parse": "แยกข้อมูลอีกครั้ง",
  "Re-parse selected rows with": "แยกรายการที่เลือกด้วย",
  "Remove duplicates": "ลบรายการซ้ำ",
  "Delete selected": "ลบที่เลือก",
  "Edit in Generator": "แก้ไขในหน้าสร้าง",
  Reset: "ล้างตัวกรอง",
  Columns: "คอลัมน์",
  Export: "ส่งออก",
  "Print labels": "พิมพ์ฉลาก",
  "Label designer": "ออกแบบฉลาก",
  "Height (mm)": "ความสูง (มม.)",
  Caption: "คำบรรยาย",
  "Filtered results": "ผลลัพธ์ตามตัวกรอง",
  "Selected rows": "รายการที่เลือก",
  "All results": "ทั้งหมด",
  "‹ Prev": "‹ ก่อนหน้า",
  "Next ›": "ถัดไป ›",
  "Create one label or a batch from a spreadsheet.":
    "สร้างฉลากทีละรายการหรือทั้งชุดจากตารางข้อมูล",
  "Drop images, paste a screenshot or scan continuously.":
    "วางภาพ ภาพหน้าจอ หรือสแกนต่อเนื่อง",
  "Define the structure of your barcode data and reuse it across workflows.":
    "กำหนดโครงสร้างข้อมูลบาร์โค้ดเพื่อนำไปใช้ในหน้าต่าง ๆ",
  "Local results on this device": "ผลลัพธ์ที่บันทึกในเครื่องนี้",
};
const nodes = [],
  walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
while (walker.nextNode()) {
  const n = walker.currentNode;
  if (
    Object.hasOwn(thai, n.data.trim()) &&
    !n.parentElement.closest(
      "#fields,#testInputs,#legend,#payload,#fileType,#savedFormats,#crumb",
    )
  )
    nodes.push([n, n.data]);
}
function preference(key, fallback) {
  try {
    return localStorage.getItem("anybarcode." + key) || fallback;
  } catch {
    return fallback;
  }
}
function remember(key, v) {
  try {
    localStorage.setItem("anybarcode." + key, v);
  } catch {}
}
function language(lang) {
  const th = lang === "th";
  document.documentElement.lang = lang;
  for (const [node, original] of nodes)
    node.data = th
      ? original.replace(original.trim(), thai[original.trim()])
      : original;
  $("lang").textContent = th ? "EN" : "ไทย";
  $("query").placeholder = th ? "ค้นหาผลลัพธ์…" : "Search results…";
  remember("lang", lang);
}
$("lang").onclick = () =>
  language(document.documentElement.lang === "th" ? "en" : "th");
language(preference("lang", "en"));
document.body.classList.toggle("dark", preference("theme", "light") === "dark");
$("theme").onclick = () =>
  remember("theme", document.body.classList.toggle("dark") ? "dark" : "light");
document.addEventListener("keydown", (e) => {
  if (e.altKey && ["1", "2", "3", "4"].includes(e.key)) {
    e.preventDefault();
    go(["generator", "reader", "designer", "history"][+e.key - 1]);
  }
  if (e.ctrlKey && e.key === "Enter" && page === "generator")
    $("generate").click();
  if (
    e.key === "/" &&
    page !== "designer" &&
    !e.target.matches("input,textarea,select")
  ) {
    e.preventDefault();
    $("query").focus();
  }
});
