# Google Chat → Expenses → Dashboard

> **ยังไม่เปิดใช้สำหรับบันทึกรายจ่าย:** workflow ต้องคง inactive จนกว่าจะสร้าง `Expense_ID`, `Accounting_Documents` และ Activity Log ตาม contract เดียวกับ Dashboard พร้อม rollback เมื่อเขียนบางส่วนล้มเหลว

## ภาพรวม

```text
พนักงานส่งรูปใน Google Chat
  → ระบบตอบให้เปิด Dashboard Upload
  → Dashboard สร้าง Expenses A:G + Accounting_Documents + Activity Log
```

n8n/Google Chat ยังใช้เป็นช่องทางแจ้งเตือนได้ แต่ห้ามเขียน `Expenses` โดยตรง

## สิ่งที่ต้องเตรียมก่อนสร้าง workflow ใน n8n

1. `GOOGLE_ACCOUNTING_DRIVE_FOLDER_ID` ของ restricted accounting root
2. Google service account หรือ OAuth credential ที่มีสิทธิ์แก้ Spreadsheet และ Drive root
3. Google Chat app ที่ส่ง message event และดาวน์โหลด attachment ได้
4. OpenRouter API key และโมเดลที่รองรับ image input กับ structured output
5. Public HTTPS webhook ของ n8n สำหรับใส่ใน Google Chat app และ audience ที่ตรงกับ URL/Cloud project ที่กำหนด

ห้ามใส่ key, private key หรือ webhook secret ลง Git ให้เก็บใน Credentials ของ n8n เท่านั้น

## ตั้งค่า Sheet

ใช้ Spreadsheet ID `1YHlqwraqAWj_ypKx0PUyLKYOBn4oQgsDJc9CK28_SyI`

- `Expenses` ต้องมี A:G ตามตารางใน README
- รัน `npm run bootstrap:system-tabs` หนึ่งครั้งเพื่อสร้าง tab ที่ขาดโดยไม่เขียนทับข้อมูลเดิม
- `Expense_Event_Log` ต้องมีหัวตาราง `Event_ID | Source | Status | Expense_Row | File_ID | Created_At | Error`
- จำกัดสิทธิ์สอง tab นี้เฉพาะทีมและ credential ที่ใช้งาน

`Expense_Event_Log` มีไว้กัน event ซ้ำ ไม่ใช่ข้อมูลบัญชี Final

## เหตุผลที่ workflow เดิมห้ามเปิด

workflow เดิมไม่มีการบังคับชื่อผู้ขาย, สร้าง `Expense_ID`, สร้าง AP control และบันทึก Activity Log จึงทำให้รายการหลุดจากการตรวจเอกสารบัญชี การนำ Chat intake กลับมาใช้ต้องเรียก authenticated server endpoint ที่ใช้ logic เดียวกับ Dashboard และต้องผ่านการออกแบบ/อนุมัติรอบใหม่ก่อน

## กติกาเมื่อผิดพลาด

- OpenRouter 429/5xx/timeout: retry แบบเว้นระยะไม่เกิน 3 รอบ แล้วแจ้งผู้ใช้
- ไม่มี attachment, อ่านยอดไม่ได้, project ไม่ตรง หรือ category ไม่ถูกต้อง: ไม่ append
- Drive upload ไม่ได้หรือไม่มี file ID/URL: ไม่ append
- Sheet append ไม่ได้: ลบไฟล์ที่เพิ่งอัปโหลดและไม่เขียน Event Log เพื่อให้ retry event เดิมได้
- Event ID เดิม: ตอบว่าเคยรับแล้วและไม่สร้างแถวใหม่

## Acceptance ปัจจุบัน

1. `google-chat-expense-intake.inactive.json` ต้องคง `active: false`
2. การส่งข้อความ Chat ต้องไม่เพิ่มแถว `Expenses`
3. ผู้ใช้ต้องถูกนำไปหน้า Dashboard Upload
4. รายจ่ายที่บันทึกสำเร็จต้องมี Expense_ID, AP control และ Activity Log

## ส่วนที่ยังทำแทนเจ้าของระบบไม่ได้

- สร้างและตั้งค่า Google Chat app ใน Google Cloud
- ใส่ credential ใน n8n
- ใส่ OpenRouter credential และล็อก model ID ที่ผ่าน UAT
- ระบุ Drive root และแชร์ให้ credential
- เปิด webhook จริงและรัน acceptance test กับบัญชีจริง

ไฟล์ `n8n/google-chat-expense-intake.inactive.json` เป็น fail-closed historical scaffold เท่านั้น ห้ามเปิดใช้งานกับ production contract ปัจจุบัน
