# n8n: Google Chat expense intake

`google-chat-expense-intake.inactive.json` เป็น workflow scaffold สำหรับ import เข้า project ทดสอบบน n8n เท่านั้น โดยตั้ง `active: false` และมี fail-closed gate หลังตอบรับ Google Chat จึงยังไม่แตะ Drive, Sheet หรือ OpenRouter แม้มีคนเปิด webhook โดยไม่ตั้งใจ

MAGIC ACCOUNTING รุ่นปัจจุบันกำหนดให้รายจ่ายเข้าผ่าน Dashboard เท่านั้น workflow นี้จึงเป็น historical scaffold และห้ามนำไปต่อ node เพื่อเขียน `Expenses` จนกว่าจะสร้าง `Expense_ID`, `Accounting_Documents` และ `Accounting_Activity_Log` ตาม contract เดียวกันแบบ atomic/rollback ได้

## ก่อน import

1. ตั้งค่า Chat app ให้ Authentication Audience เป็น HTTP endpoint URL ของ webhook
2. ตั้ง env `GOOGLE_CHAT_AUDIENCE` ใน n8n ให้ตรง URL นั้นทุกตัวอักษร
3. อนุญาต package `google-auth-library` ให้ Code node ตามวิธีติดตั้งของ n8n รุ่นที่ใช้อยู่
4. เก็บ Google, OpenRouter และ Chat credentials ใน n8n Credentials ห้ามใส่ใน workflow JSON
5. รัน `npm run bootstrap:system-tabs` จาก Dashboard repo เพื่อสร้าง tab ระบบที่ขาด

## ข้อกำหนดการเก็บ scaffold

1. คง `active: false`
2. คง fail-closed gate ก่อนทุก external request
3. ห้ามเพิ่ม credential หรือ secret ลง JSON
4. ห้ามเปิด workflow นี้ใน production

หากต้องการนำ Chat intake กลับมาใช้ ต้องออกแบบให้เรียก logic ฝั่ง server เดียวกับ Dashboard และผ่านการอนุมัติแผนใหม่ก่อน
