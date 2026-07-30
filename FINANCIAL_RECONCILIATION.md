# Financial reconciliation before deploy

Audit date: 2026-07-29 (Asia/Bangkok)  
Method: Google Sheets API read-only batch snapshot; no Sheet rows were appended, updated, cleared, moved, or deleted.

## A/R before and after

| Metric | Previous logic | New logic |
|---|---:|---:|
| Derived rows | 92 installments from 41 BL | 43 receivable rows, one per BL/reference |
| Outstanding A/R | approximately ฿2.58M | ฿254,585.10 |
| Loaded BL outstanding | mixed with remark-derived installments | ฿116,603.25 |
| Waiting Income missing from BL_Master | not reliably isolated | ฿137,981.85 |

The decrease is intentional. The previous parser treated installment-like text in BL remarks as financial rows even when installment totals did not equal the BL document total. The new reconciliation uses `BL_Master` gross amount, subtracts collected Income gross only when the BL reference matches exactly, and does not match by project name or parse remarks. A manual `Paid` status overrides one BL only when its stored amount equals that BL gross amount.

## Current read-only snapshot

- Data Health: `FAIL` (85 issues including 2026 expense quality, missing BL references, and stale cash)
- Billed Revenue YTD: ฿1,888,108.55
- Collected Revenue YTD: ฿1,754,153.55
- Expenses assigned to a valid YTD month: ฿970,123.55
- Management Profit YTD: ฿917,985.00
- Cash latest date: 2026-03-31 (`stale` over 30 days)

The invalid expense date remains in the Sheet and in the issue list as “ยังจัดงวดไม่ได้”; it is not silently assigned to a reporting month. Duplicate expenses remain included until the team confirms and edits the source Sheet.

## รายการที่ฝ่ายบัญชีต้องแก้ใน Sheet

| ประเภท | จำนวน | วิธีดำเนินการ |
|---|---:|---|
| รายจ่ายไม่มีโปรเจกต์ | 76 แถว, ประมาณ ฿975,833.62 | เลือกชื่อจาก `Project_Master` หรือ `ส่วนกลาง` |
| วันที่รายจ่ายผิด | 1 แถว | แก้เป็นวันที่จริงรูปแบบ `YYYY-MM-DD` |
| จำนวนเงินผิด | 3 แถว | ตรวจหลักฐานแล้วใส่ตัวเลขมากกว่า 0 |
| รายการอาจซ้ำ | 2 กลุ่ม | เทียบวันที่ ยอด รายละเอียด และสลิป แล้วลบเฉพาะที่บัญชียืนยันว่าซ้ำ |
| Income อ้าง BL ที่ไม่มี | 2 รายการ, ฿137,981.85 | แก้เลขอ้างอิงให้ตรง `BL_Master` หรือเพิ่ม BL ที่ขาด |
| Cash Balance เก่า | ล่าสุด 2026-03-31 | เพิ่มยอดล่าสุดพร้อมวันที่อ้างอิง |

ระบบไม่แก้รายการเหล่านี้อัตโนมัติ เพราะ Google Sheet เป็นข้อมูล Final หลังแก้แล้วให้รัน `npm run audit:data -- --strict`; ต้องไม่มี critical issue ก่อน Deploy ส่วน warning ที่จำเป็นต้องคงไว้ต้องได้รับการยืนยันจากฝ่ายบัญชีและบันทึกเหตุผลไว้
