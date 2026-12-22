# AnyBarcode UI Prototype V0.2

เปิด web/index.html ใน Edge โดยเก็บโฟลเดอร์ css, js และ vendor ไว้ด้วยกัน ไม่ต้องมีเซิร์ฟเวอร์

1. เลือก Generator แล้วกด Try WMS batch และ Generate
2. เลือกหนึ่งแถว ตั้ง Selected rows และ PNG แล้วกด Export
3. เปิด Reader เลือก Current draft และนำภาพ PNG เข้ามาเพื่อตรวจ Date, Item Code, Lot No. และ Qty
4. เปิด History เพื่อเลือกข้อมูลกลับมาแก้ไขหรือแยกฟิลด์ใหม่ สำรองประวัติก่อนย้ายเครื่องหรือเปลี่ยนพาธไฟล์

CSV และ XLSX ใช้หัวคอลัมน์ Content หรือชื่อฟิลด์ตรงกับรูปแบบที่เลือก ใช้ข้อความสำหรับวันที่ YYYYMMDD และรหัสที่มีเลขศูนย์นำหน้า หนึ่งบรรทัดต่อบาร์โค้ด ระบบตัดอักขระเติมด้านที่ตั้งค่าไว้เมื่อแยกข้อมูล จึงควรเลือกอักขระที่ไม่ซ้ำกับข้อมูลจริง

เลือกขอบเขตส่งออกที่ท้ายตาราง การพิมพ์ฉลากใช้ขอบเขตเดียวกัน การลบรายการซ้ำใน Reader ไม่ลบประวัติ การสำรอง History ไม่รวมรูปแบบที่บันทึก ให้ส่งออก Format JSON แยกต่างหาก

Alt+1 ถึง Alt+4 เปลี่ยนหน้าตามเมนู กด / เพื่อค้นหา และ Ctrl+Enter เพื่อสร้างบาร์โค้ด ภาษาไทยครอบคลุมเมนูและคำสั่งหลัก บางข้อความยังเป็นอังกฤษ

## Offline libraries

Bundled browser builds in web/vendor include bwip-js 4.11.4, @undecaf/zbar-wasm 0.11.0 (inlined), ExcelJS 4.4.0 and JSZip 3.10.2. License files accompany the builds.

## Smoke test

With Microsoft Edge installed, run npm install --no-save playwright-core and node smoke.cjs from the project root.
