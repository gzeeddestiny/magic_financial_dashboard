# MAGIC Financial Dashboard

Dashboard อ่านข้อมูลการเงินจาก Google Sheet โดยตรง ไม่มีฐานข้อมูลหรือ API กลางสำหรับรายจ่าย

```text
Dashboard Upload ─→ Google Sheet: Expenses A:G ─→ Dashboard KPIs
                 └→ Accounting_Documents ───────→ Finance / สำนักงานบัญชี
```

Spreadsheet หลัก: `1YHlqwraqAWj_ypKx0PUyLKYOBn4oQgsDJc9CK28_SyI`

## เปิดในเครื่อง

ตั้งค่า `.env.local` ตาม `.env.production.example` ก่อนใช้งาน โดยเฉพาะ Google service account, Spreadsheet ID และ restricted accounting Drive root

```bash
npm install
npm run dev
```

เปิด <http://localhost:3000>

## Expense contract

รายจ่ายใหม่ต้องเข้าผ่าน `/expenses/upload` เพื่อให้สร้างข้อมูลทั้งสองส่วนพร้อมกัน:

| Column | ค่า |
|---|---|
| A | วันที่ `YYYY-MM-DD` |
| B | ชื่อโปรเจกต์ที่ตรงกับ `Project_Master` หรือ `ส่วนกลาง` |
| C | `Media`, `Payroll`, `Office`, `Travel`, `Software`, `Food`, `Freelance`, `Other` |
| D | จำนวนเงิน มากกว่า 0 |
| E | รายละเอียด |
| F | Google Drive URL |
| G | Expense_ID สำหรับ Accounting Control |

Finance แก้ข้อมูล Final ใน A:F ได้ แต่ห้ามเปลี่ยนหรือนำ Expense_ID ใน G มาใช้ซ้ำ รายละเอียดบัญชี, VAT, WHT และเอกสารอยู่ใน `Accounting_Documents` โดยระบบไม่เดาอัตราภาษี

เอกสารระบบ: [`SYSTEM_OPERATIONS_MANUAL_TH.md`](SYSTEM_OPERATIONS_MANUAL_TH.md) · คู่มือทะเบียนบัญชีไทย: [`ACCOUNTING_CONTROL_MANUAL_TH.md`](ACCOUNTING_CONTROL_MANUAL_TH.md)

## ตรวจสอบ

```bash
npm test
npm run lint
npm run build
npm run audit:data -- --strict
npm run audit:accounting -- --strict
npm run preflight
npm run preflight:prod
npm run test:accounting
npm run migrate:accounting        # dry-run เท่านั้น
npm run migrate:accounting:apply  # เพิ่ม Expense_ID และ Control tabs แบบ idempotent
```

`audit:data -- --strict`, `audit:accounting -- --strict`, `preflight`, `preflight:prod` และ `migrate:accounting` อ่านเพื่อตรวจค่าและโครงสร้างเท่านั้น ส่วน `migrate:accounting:apply` เป็นคำสั่งเขียนแบบ idempotent ที่ไม่แก้ Expenses A:F

รัน `npm run release:check` เป็น release gate รวมทั้งหมด ระบบต้องไม่ Deploy จนคำสั่งนี้ผ่าน
