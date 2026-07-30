# Release status

อัปเดต 2026-07-29 (Asia/Bangkok)

## คำตัดสิน

**ยังห้าม Deploy production** แม้ code gate ผ่านบางส่วน เพราะข้อมูลจริงและ credential ภายนอกยังไม่พร้อม ระบบถูกออกแบบให้ปิดฟังก์ชันที่ยังตั้งค่าไม่ครบและให้ preflight รายงาน blocker ชัดเจน

Staging migration วันที่ 29 กรกฎาคม 2026 ผ่านแล้วบนสำเนา `MAGIC ACCOUNTING — STAGING Registry 2026-07-29`: เพิ่ม `Expense_ID` 8 แถว, สร้างทะเบียนกลาง 126 รายการ และ Compliance 6 รายการ การรันซ้ำรายงานการเปลี่ยนแปลงเป็นศูนย์ และ SHA-256 ของ `Expenses!A:F` ทั้ง 86 แถวตรงกับ Sheet หลักทุกช่อง Sheet หลักยังไม่ได้รับ migration ปัจจุบัน Staging accounting audit พบ 634 critical checks และ 131 warnings ซึ่งเป็นรายการเอกสาร/คู่ค้า/Project/WHT/วันภาษีที่ต้องให้ Finance ตรวจ ไม่ใช่ข้อมูลที่ระบบควรเดาแก้อัตโนมัติ

Acceptance test ของทะเบียนกลางบน Staging ผ่านแล้วทั้งรายการรับเงินและจ่ายเงิน: ตรวจสมการ `10,000 + VAT 700 - WHT 300 = Net Cash 10,400`, การบล็อกเมื่อ WHT ขาด, VAT gate ฝั่งซื้อ, สิทธิ์ Finance/Accountant และการเขียน-อ่านสถานะกลับจาก Sheet ข้อมูล UAT สองแถวถูกลบหลังทดสอบ และ audit กลับมาเท่าก่อนทดสอบที่ 126 รายการ / 6 compliance / 634 critical / 131 warnings คำสั่งมี safety guard ที่ปฏิเสธ Spreadsheet หลัก

## สิ่งที่ทำใน Release Candidate

- ใช้ `Project_Master` + `ส่วนกลาง` เป็น Project contract ของรายจ่าย
- Dashboard upload เก็บรูป private และลบไฟล์ใหม่หาก Sheet append ล้มเหลว
- Dashboard upload สร้าง Expense_ID, ทะเบียน `Accounting_Documents` และ Activity Log
- เพิ่มทะเบียนกลาง IN/OUT, `Accounting_Compliance`, วันตัดรอบ 3 ทำการ, WHT สองฝั่ง, VAT gate, foreign-tax review และ append-only activity log
- จำกัดรายละเอียดบัญชีและไฟล์ให้ Finance/สำนักงานบัญชีผ่าน authenticated route
- Production auth ตรวจ Google OAuth, NextAuth secret และ `ALLOWED_EMAILS`; local bypass ใช้กติกาเดียวกันทั้งหน้า, OCR และ Server Action
- Reminder ใช้ Calendar หนึ่ง event + Chat DM แยกผู้รับ มี idempotency และ retry ต่อช่องทาง
- Cron ตรวจ `Authorization: Bearer CRON_SECRET`
- มี `Notification_Log`, `Notification_Recipients`, `Expense_Event_Log` contract และคำสั่ง bootstrap แบบไม่เขียนทับข้อมูลเดิม
- มี n8n inactive scaffold ที่ตรวจ Google Chat OIDC และ fail closed
- `npm test` รวม expense, finance, accounting, readiness และ notification tests
- `npm run audit:data -- --strict` และ `npm run audit:accounting -- --strict` เป็น release gate

## Blocker ที่เจ้าของระบบ/ฝ่ายบัญชีต้องทำ

1. แก้ Data Health ตาม `FINANCIAL_RECONCILIATION.md` จนไม่มี critical issue และเพิ่ม Cash Balance ล่าสุด
2. ใส่ `GOOGLE_ACCOUNTING_DRIVE_FOLDER_ID` แล้วแชร์ root แบบ restricted เฉพาะทีมบัญชีและ service account
3. ตั้ง Production Login: Google OAuth client/secret, NextAuth secret/URL, `ALLOWED_EMAILS`, `FINANCE_EMAILS` และ `ACCOUNTANT_EMAILS`
4. ตั้ง Calendar ID, `REMINDER_EMAILS`, `CRON_SECRET`, เปิด Chat app และลงทะเบียน space ของผู้รับทุกคน
5. คง Google Chat expense workflow เป็น inactive จน staging ผ่าน; หากเปิดต้องเขียน A:G และทะเบียนกลางด้วย contract เดียวกับ Dashboard
6. ให้ Finance ตรวจทะเบียนกลางที่ migration สร้าง และให้สำนักงานบัญชียืนยัน WHT/VAT/วันภาษีพร้อมหลักฐานจริง
7. Acceptance logic ของทะเบียนกลางผ่านแล้ว แต่ยังต้องทดสอบ Drive upload, Google Chat, Calendar และ Production Login หลังใส่ credential

## Release gate

```bash
npm run release:check
```

ต้องผ่านทั้งหมด: tests, n8n scaffold validation, lint, production build, strict data/accounting audit และ production preflight
