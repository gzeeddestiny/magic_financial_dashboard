# Release status

อัปเดต 2026-07-31 (Asia/Bangkok)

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
- เปลี่ยน OCR เป็น OpenRouter และกำหนดโมเดลผ่าน `OPENROUTER_MODEL`
- เตรียม `.env.production.local` แบบไม่เข้า Git พร้อม Drive/Calendar ID และสร้าง Production secrets ในเครื่องแล้ว
- อัปเดต Next.js เป็น 16.2.12 และ NextAuth เป็น 4.24.15 เพื่อตัดช่องโหว่ระดับ critical ที่แก้ได้โดยไม่เปลี่ยนสถาปัตยกรรม
- `npm test` รวม expense, finance, accounting, readiness และ notification tests
- `npm run audit:data -- --strict` และ `npm run audit:accounting -- --strict` เป็น release gate

## External rollout ล่าสุด

- Push Release Candidate แล้วที่ branch `release/accounting-dashboard-20260730`; ยังไม่รวมเข้า `main`
- Vercel ที่ล็อกอินอยู่เชื่อมเฉพาะ GitHub namespace `alphabcap` แต่ repository อยู่ `gzeeddestiny` จึงหยุดก่อนสร้าง clone/repository ซ้ำ
- n8n รุ่น 2.23.3 รองรับ Project เฉพาะ Enterprise ใน instance นี้ จึงนำเข้า `MAGIC - Google Chat Expense Intake (INACTIVE SCAFFOLD)` ไว้ใน Personal ตามแผนสำรอง
- Workflow n8n ยังไม่ Published และยังไม่ผูก credential หรือแตะข้อมูลจริง
- Production dependency audit ไม่มี critical แล้ว; ยังมี advisory ของ PostCSS ที่ฝังมากับ Next.js และยังไม่มี safe fix จาก npm โดยไม่ downgrade framework
- ได้รับและตรวจ ภ.พ.20 แล้ว: MAGIC จด VAT ตั้งแต่ `2025-12-19`; ยังขาดรอบปีบัญชี อีเมลสำนักงานบัญชี และการยืนยัน VAT/WHT ต่อรายการ

## Blocker ที่เจ้าของระบบ/ฝ่ายบัญชีต้องทำ

1. แก้ Data Health ตาม `FINANCIAL_RECONCILIATION.md` จนไม่มี critical issue และเพิ่ม Cash Balance ล่าสุด
2. แชร์ Drive root `1d7qnCULfRu_19kX0cEj8V2NVtNa1IJe3` ให้ `gzeed-service-acc-magic@strong-surfer-463907-k7.iam.gserviceaccount.com` เป็น Editor; การตรวจล่าสุดยังได้ 404
3. แชร์ Calendar ที่กำหนดให้ service account เดียวกันด้วยสิทธิ์ Make changes to events; การตรวจล่าสุดยังได้ 404
4. เชื่อม GitHub namespace `gzeeddestiny` กับ Vercel แล้ว Import repository เดิม ห้ามใช้คำสั่ง Clone ไปสร้าง repository ใหม่
5. ตั้ง Production Login: Google OAuth client/secret, NextAuth secret/URL, `ALLOWED_EMAILS`, `FINANCE_EMAILS` และ `ACCOUNTANT_EMAILS`
6. ใส่ OpenRouter API key และคัดอีเมลบุคคลจากสิทธิ์ Drive ลง `REMINDER_EMAILS`
7. ตั้ง `CRON_SECRET`, เปิด Chat app และลงทะเบียน space ของผู้รับทุกคน
8. คง Google Chat expense workflow เป็น inactive จน staging ผ่าน; หากเปิดต้องเขียน A:G และทะเบียนกลางด้วย contract เดียวกับ Dashboard
9. ให้ Finance ตรวจทะเบียนกลางที่ migration สร้าง และให้สำนักงานบัญชียืนยัน WHT/VAT/วันภาษีพร้อมหลักฐานจริง
10. Acceptance logic ของทะเบียนกลางผ่านแล้ว แต่ยังต้องทดสอบ Drive upload, Google Chat, Calendar, OpenRouter และ Production Login หลังใส่ credential

## Release gate

```bash
npm run release:check
```

ต้องผ่านทั้งหมด: tests, n8n scaffold validation, lint, production build, strict data/accounting audit และ production preflight
