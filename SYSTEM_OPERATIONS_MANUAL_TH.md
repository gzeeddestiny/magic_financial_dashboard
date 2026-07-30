# คู่มือการใช้งานและการทำงานของ MAGIC Financial Dashboard

เอกสารนี้อธิบายการทำงานของคนและระบบตั้งแต่รับข้อมูลรายจ่ายจนแสดงผลบน Dashboard โดยใช้ Google Sheet เป็นข้อมูลกลางและเป็นข้อมูล Final

## 1. สถานะระบบปัจจุบัน

| ส่วน | สถานะ | หมายเหตุ |
|---|---|---|
| Dashboard อ่านข้อมูลจาก Google Sheet | พร้อมใช้งาน | ใช้ Spreadsheet ID `1YHlqwraqAWj_ypKx0PUyLKYOBn4oQgsDJc9CK28_SyI` |
| เพิ่มรายจ่ายผ่านหน้า `/expenses/upload` | โค้ดพร้อม | ต้องตั้ง Drive Folder ID และ OpenRouter credential ก่อนใช้รูปจริง |
| แก้รายจ่ายเดิมใน Sheet | Finance เท่านั้น | แก้ A:F ตามหลักฐานจริงและห้ามแก้ Expense_ID ใน G |
| รับรายจ่ายผ่าน Google Chat | ปิดใช้งาน | รายจ่ายใหม่ต้องเข้าผ่าน Dashboard เพื่อสร้าง Accounting Control ครบ |
| แจ้งเตือนเก็บเงินจาก Cash Flow | โค้ดพร้อมรอตั้งค่า | Calendar หนึ่งรายการเชิญทุกอีเมล และ Chat DM แยกต่อผู้รับ |
| Dashboard เรียก n8n โดยตรง | ไม่มีและไม่จำเป็น | ทั้งสองระบบเชื่อมกันผ่าน Sheet เท่านั้น |

สถานะ integration ที่แสดงใน Dashboard:

- `READY` พร้อมใช้งาน
- `DEGRADED` ฟังก์ชันหลักทำงาน แต่ช่องทางเสริมบางส่วนยังปิด
- `DISABLED` ระบบปิดปุ่มและไม่เรียกบริการนั้นจนกว่าจะตั้งค่าครบ

Environment ที่ใช้บน Vercel:

- Core/Auth: `GOOGLE_SPREADSHEET_ID`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `ALLOWED_EMAILS`
- Expense image/OCR: `GOOGLE_ACCOUNTING_DRIVE_FOLDER_ID`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`
- Accounting roles: `FINANCE_EMAILS`, `ACCOUNTANT_EMAILS`
- Reminder: `GOOGLE_CALENDAR_ID`, `REMINDER_EMAILS`, `CRON_SECRET`, `GOOGLE_CHAT_DM_ENABLED=true`

## 2. คนที่อยู่ในวงจรการทำงาน

### 2.1 ผู้ส่งรายจ่าย

ผู้ที่มีสลิปหรือหลักฐานค่าใช้จ่าย มีหน้าที่:

- ส่งรูปที่อ่านได้ชัดเจน
- เลือกโปรเจกต์ให้ถูกต้อง
- ตรวจวันที่ จำนวนเงิน หมวดหมู่ และรายละเอียดก่อนยืนยัน
- ส่งข้อความใหม่ให้ครบตามรูปแบบเมื่อระบบอ่านเอกสารไม่ครบ

### 2.2 ผู้ตรวจข้อมูลหรือฝ่ายบัญชี

มีหน้าที่:

- ตรวจรายการใน tab `Expenses`
- แก้ A:E เมื่อข้อมูลจาก AI หรือผู้ส่งไม่ถูกต้อง
- ตรวจ URL รูปใน F ว่าเปิดหลักฐานได้
- ไม่เปลี่ยนชื่อ tab, ไม่สลับคอลัมน์ และไม่ลบหัวตาราง

เมื่อฝ่ายบัญชีแก้ A:E ใน Sheet แล้ว ค่าที่แก้ถือเป็นข้อมูล Final ระบบอัตโนมัติไม่ควรเขียนทับ

### 2.3 ผู้บริหารหรือผู้ดู Dashboard

มีหน้าที่:

- เลือกช่วงเวลาที่ต้องการดู
- ตรวจยอดรวม รายจ่าย กำไร กระแสเงินสด และต้นทุนรายโปรเจกต์
- แจ้งฝ่ายบัญชีเมื่อพบยอดผิดปกติ
- Refresh หรือเปิดหน้าใหม่หลังมีการแก้ Sheet

### 2.4 ผู้ดูแลระบบ

มีหน้าที่:

- ดูแลสิทธิ์ Google Sheet และ Drive
- ดูแลบัญชีที่เข้า Dashboard ได้
- ตั้งค่า credential โดยไม่เก็บ secret ลง Git
- รักษา Google Chat expense workflow ให้ inactive; Chat DM ใช้เฉพาะ reminder
- ทดสอบหลังเปลี่ยนโครงสร้าง Sheet หรือค่าเชื่อมต่อ

## 3. รูปแบบข้อมูลรายจ่ายที่ Dashboard ใช้

Tab `Expenses` ใช้คอลัมน์ A:G ดังนี้ โดย Dashboard KPI ยังคงอ่าน A:F:

| คอลัมน์ | ข้อมูล | ตัวอย่าง | กติกา |
|---|---|---|---|
| A | วันที่ | `2026-07-29` | ใช้ `YYYY-MM-DD` |
| B | โปรเจกต์ | `MAGIC x Example` | ต้องตรงกับ `Project_Master` หรือเป็น `ส่วนกลาง` |
| C | หมวดหมู่ | `Media` | ต้องเป็นหนึ่งใน 8 หมวดที่อนุญาต |
| D | จำนวนเงิน | `1250.50` | ต้องเป็นตัวเลขมากกว่า 0 |
| E | รายละเอียด | `ค่าโฆษณาเดือนกรกฎาคม` | ไม่เกิน 500 ตัวอักษรเมื่อส่งผ่าน Dashboard |
| F | รูปสลิป | Google Drive URL | เว้นว่างได้เมื่อกรอกด้วยมือและไม่มีรูป |
| G | Expense_ID | `EXP-20260729-...` | รหัสถาวรสำหรับผูก Accounting Control ห้ามแก้หรือใช้ซ้ำ |

หมวดหมู่ที่ใช้ได้:

- `Media`
- `Payroll`
- `Office`
- `Travel`
- `Software`
- `Food`
- `Freelance`
- `Other`

## 4. คู่มือการใช้งาน

### 4.1 เข้าสู่ Dashboard

1. เปิด URL ของ Dashboard
2. กดเข้าสู่ระบบด้วย Google
3. เลือกอีเมลที่ได้รับอนุญาต
4. ระบบเปิดหน้า Executive Summary
5. หากเข้าไม่ได้ ให้ผู้ดูแลตรวจว่าอีเมลอยู่ในรายการผู้ใช้ที่อนุญาต

### 4.2 เพิ่มรายจ่ายผ่าน Dashboard

1. เปิดเมนู **Upload Slip** หรือ `/expenses/upload`
2. เลือกรูป JPG, PNG หรือ WEBP ขนาดไม่เกิน 4 MB
3. รอให้ AI อ่านวันที่ จำนวนเงิน หมวดหมู่ และรายละเอียด
4. ตรวจทุกค่าที่ AI อ่าน ห้ามกดยืนยันโดยไม่ตรวจ
5. เลือกโปรเจกต์จากรายการ `Project_Master` หรือเลือก `ส่วนกลาง`
6. แก้วันที่ หมวดหมู่ จำนวนเงิน หรือรายละเอียดได้ก่อนส่ง
7. กด **บันทึกรายจ่าย**
8. เมื่อสำเร็จ ระบบเพิ่มหนึ่งแถวใน `Expenses` และเก็บรูปใน Drive
9. เปิดหน้า Expense หรือ Executive ใหม่เพื่อตรวจผล

ถ้าระบบแจ้งว่าโปรเจกต์ไม่ถูกต้อง ให้ตรวจว่าโปรเจกต์อยู่ใน `Project_Master`

### 4.3 แก้รายจ่ายเดิมใน Google Sheet

1. เปิด Spreadsheet หลัก
2. เปิด tab `Expenses`
3. หาแถวด้วย Expense_ID ใน G
4. แก้เฉพาะค่าผิดใน A:F ตามหลักฐานจริง
5. ห้ามแก้ ลบ หรือใช้ Expense_ID ซ้ำ
6. เปิด Accounting Control และ Dashboard ใหม่เพื่อตรวจผล

ห้ามเพิ่มรายจ่ายใหม่ใน Sheet โดยตรง เพราะจะไม่มี AP control และ Activity Log

### 4.4 แก้รายจ่ายที่บันทึกผิด

1. เปิด tab `Expenses`
2. หาแถวจากวันที่ โปรเจกต์ ยอดเงิน หรือ URL รูป
3. แก้เฉพาะค่าที่ผิดใน A:E
4. ตรวจว่า D ยังเป็นตัวเลขและ A ยังเป็นวันที่ที่อ่านได้
5. อย่าลบ URL ใน F หากยังต้องใช้หลักฐานเดิม
6. Refresh Dashboard และตรวจยอดรวมอีกครั้ง

หากต้องลบรายการ ให้ฝ่ายบัญชีเป็นผู้ตัดสินใจก่อน เพราะการลบแถวจะกระทบกราฟและยอดย้อนหลังทันที

### 4.5 Google Chat สำหรับรายจ่าย

ช่องทางนี้ปิดใช้งานและต้องคง n8n scaffold เป็น `active: false` ผู้ใช้ต้องเปิดหน้า Upload เพื่อบันทึกรายจ่ายใหม่ ส่วน Google Chat DM สำหรับแจ้งเตือนเก็บเงินในหัวข้อ 4.7 ยังใช้งานได้เมื่อ readiness พร้อม

### 4.6 ดูข้อมูลบน Dashboard

- **Executive Summary** — ดูรายรับ รายจ่าย กำไร เงินสด และแนวโน้ม
- **Projects** — ดูรายรับ ต้นทุน และกำไรแยกตามโปรเจกต์
- **Cash Flow** — ดูเงินสด หนี้ค้างรับ กำหนดรับเงิน และประมาณการ
- **Expenses** — ดูสัดส่วนรายจ่าย งบเทียบยอดจริง และรายการผิดปกติ
- **Upload Slip** — เพิ่มรายจ่ายพร้อมรูป

ตัวเลือกช่วงเวลาอยู่ด้านบนของ Dashboard เมื่อเปลี่ยนช่วงเวลา กราฟและยอดจะคำนวณใหม่จากข้อมูลใน Sheet

### 4.7 การแจ้งเตือนเก็บเงิน

การแจ้งเตือนเก็บเงินเป็นคนละ flow กับการรับรูปค่าใช้จ่าย:

1. เปิดหน้า Cash Flow
2. หาใบวางบิลหรืองวดที่ต้องติดตาม
3. กด **แจ้งทีม**
4. ระบบสร้าง Calendar หนึ่งรายการบนวันครบกำหนดเวลา 09:00 น. และเชิญทุกอีเมลใน `REMINDER_EMAILS`
5. ระบบส่ง Chat DM แยกผู้รับแต่ละคนผ่าน space ที่ลงทะเบียนใน `Notification_Recipients`
6. ทุกความพยายามถูกบันทึกใน `Notification_Log` ด้วย key ต่อ BL/ผู้รับ/ช่องทาง
7. หากส่งบางส่วนไม่สำเร็จ ระบบรายงานล้มเหลว และครั้งถัดไป retry เฉพาะช่องทางที่ยังไม่สำเร็จ
8. ระบบตั้ง `Reminder_Sent` เมื่อ Calendar และ Chat DM ของทุกผู้รับสำเร็จเท่านั้น
9. Cron รับเฉพาะ `Authorization: Bearer CRON_SECRET` และตรวจรายการครบกำหนดไม่เกินวันพรุ่งนี้ รวมรายการค้างที่เคยส่งไม่ครบ

ผู้รับต้องเริ่ม DM หรือเพิ่ม Chat app อย่างน้อยหนึ่งครั้งก่อน ผู้ดูแลจึงบันทึก Chat space ของอีเมลนั้นใน `Notification_Recipients` ได้

### 4.8 ควบคุมเอกสารบัญชี

หน้า **Accounting Control** เป็นศูนย์ตรวจความครบของเอกสาร ไม่ใช่สมุดบัญชีแทนสำนักงานบัญชี:

1. ผู้ส่งบันทึกรายจ่ายพร้อมชื่อผู้ขาย ระบบสร้าง `Expense_ID` และทะเบียน `OUT-<Expense_ID>` สถานะ `NEEDS_REVIEW`
2. Finance แยก Base/VAT/WHT/Gross/Net และตรวจเอกสารรับ–จ่ายใน `Accounting_Documents`
3. ระบบไม่แนะนำหรืออนุมานอัตรา WHT; Finance/สำนักงานบัญชีต้องยืนยันต่อรายการ
4. ผู้ขายต่างประเทศคง `Foreign_Tax_Review` จนบัญชียืนยัน ภ.พ.36/ภ.ง.ด.54 หรือเหตุที่ไม่ต้องยื่น
5. Finance ทำ `READY_TO_SUBMIT` และ `SUBMITTED`; สำนักงานบัญชีเท่านั้นที่ทำ `CLOSED` หรือ `ACCEPTED_EXCEPTION`
6. เมื่อรับเงินลูกค้า ให้ออกและส่งใบเสร็จตามวันภาษีจริง พร้อมติดตามใบ WHT แบบคู่ขนาน
7. รายการปิดไม่ได้หาก Gross ≠ Base + VAT หรือ Net ≠ Gross − WHT เกิน 0.01 บาท
8. `Accounting_Compliance` แยกวันภายในวันที่ 3 ทำการออกจากวันกฎหมายซึ่งบัญชีต้องยืนยันรายเดือน
9. ทุกการเปลี่ยนสถานะสำคัญถูกเพิ่มใน `Accounting_Activity_Log`; ห้ามแก้ย้อนหลัง

ไฟล์บัญชีเปิดผ่าน route ที่ตรวจ session และ role เท่านั้น ห้ามเปลี่ยน Drive root เป็น “Anyone with the link” ผู้บริหารเห็นเฉพาะจำนวนปัญหาบน Executive Summary ส่วนรายละเอียดจำกัดเฉพาะ `FINANCE_EMAILS` และ `ACCOUNTANT_EMAILS`

## 5. Flowchart การใช้งานของคน

```mermaid
flowchart TD
    A["มีรายจ่ายหรือสลิปใหม่"] --> C["เปิด Dashboard Upload"]
    C --> D["ตรวจข้อมูลที่ AI อ่าน"]
    D --> E["กรอกผู้ขาย เลือกโปรเจกต์ และกดบันทึก"]
    E --> K["ฝ่ายบัญชีตรวจแถวใน Expenses"]
    K --> L{"ข้อมูลถูกต้องหรือไม่"}
    L -->|ไม่| M["Finance แก้ A:F โดยรักษา Expense_ID"]
    L -->|ใช่| N["ตรวจเอกสารใน Accounting Control"]
    M --> N
    N --> O["ผู้บริหารเปิดหรือ Refresh Dashboard"]
    O --> P["ตรวจยอด กราฟ และรายจ่ายรายโปรเจกต์"]
```

## 6. คำอธิบายการทำงานของระบบ

### 6.1 หลักการสำคัญ

Google Sheet เป็นจุดเชื่อมกลางและเป็นแหล่งข้อมูล Final ไม่มีฐานข้อมูลรายจ่ายอีกชุดให้ต้อง sync ผู้มีสิทธิ์แก้ A:F ด้วยมือได้ โดยห้ามแก้ Expense_ID ใน G

Dashboard เขียน `Expenses!A:G` ส่วน G ผูกกับ `Accounting_Documents`; เงินรับจาก BL ใช้ทะเบียนเดียวกัน การยื่นภาษีอยู่ใน `Accounting_Compliance` โดยไม่ทำสมุดบัญชีซ้ำกับ FlowAccount/สำนักงานบัญชี

### 6.2 เมื่อส่งจากหน้า Dashboard

1. Browser ตรวจชนิดและขนาดรูป
2. OpenRouter ใช้โมเดลที่กำหนดเพื่ออ่านข้อมูลเบื้องต้นและช่วยกรอกแบบฟอร์ม
3. ผู้ใช้ตรวจและยืนยันข้อมูล
4. Server ตรวจวันที่ ยอด หมวดหมู่ และโปรเจกต์อีกครั้ง
5. ระบบเก็บรูปใน restricted Drive ภายใต้ `Accounting/YYYY/MM/OUT/<Accounting_Key>/`
6. ระบบ Append A:G ไปยัง Sheet และสร้างแถว `Accounting_Documents` โดยไม่เขียนทับแถวอื่น
7. ระบบเพิ่ม Activity Log แล้วล้าง cache ของหน้าที่เกี่ยวข้อง
8. Dashboard อ่านค่าล่าสุดในการเปิดหน้าใหม่

### 6.3 เมื่อเพิ่มหรือแก้ใน Sheet

Sheet รับค่าที่ผู้ใช้กรอกโดยตรง ไม่มี AI หรือ Server validation คั่นกลาง จึงต้องให้ผู้มีสิทธิ์แก้ Sheet ตรวจรูปแบบเอง ข้อดีคือฝ่ายบัญชีแก้ข้อมูล Final ได้ทันทีและไม่มีระบบอื่นย้อนมาเขียนทับ A:E

### 6.4 เมื่อมีข้อความรายจ่ายใน Google Chat

ระบบไม่เขียน Sheet และให้ผู้ใช้กลับไปบันทึกผ่าน Dashboard Upload เพื่อไม่ให้ข้าม Expense_ID, AP control และ Activity Log

### 6.5 เมื่อ Dashboard แสดงผล

Dashboard อ่านข้อมูลหลาย tab ตามหน้าที่ เช่น:

- `Expenses` สำหรับยอดและหมวดรายจ่าย
- `Income` สำหรับรายรับ
- `Project_Master` สำหรับรายการเลือกโปรเจกต์
- `BL_Master` และ `BL_Installment_Status` สำหรับลูกหนี้และสถานะแจ้งเตือน
- `Cash_Balance` สำหรับเงินสด
- `Budget` สำหรับงบเทียบยอดจริง
- `Fixed_Costs` สำหรับประมาณการค่าใช้จ่ายประจำ

ระบบนำข้อมูลเหล่านี้มาคำนวณ KPI, แนวโน้มรายเดือน, กำไรรายโปรเจกต์, กระแสเงินสด และรายการผิดปกติ โดยไม่มีการแก้ข้อมูลต้นทางจากหน้ากราฟ

### 6.6 หลักป้องกันข้อมูลผิดและข้อมูลซ้ำ

- Dashboard ตรวจข้อมูลที่ Server ก่อน Append
- Project ต้องมีอยู่ใน `Project_Master` หรือเป็น `ส่วนกลาง`
- Category ต้องตรงรายการมาตรฐาน
- รายการใหม่ใช้ Append จาก Dashboard และสร้าง Accounting Control ต่อเนื่อง
- Google Chat expense workflow คง `active: false`
- การแก้ A:F ด้วยมือกระทบข้อมูลรายจ่าย ส่วน G เป็นรหัสถาวร ห้ามแก้หรือใช้ซ้ำ

## 7. Flowchart การทำงานของระบบ

```mermaid
flowchart TD
    A["Dashboard Upload"] --> B["ตรวจไฟล์และให้ AI ช่วยอ่าน"]
    B --> C["ผู้ใช้ตรวจและส่งแบบฟอร์ม"]
    C --> D["Server ตรวจวันที่ โปรเจกต์ หมวด และยอด"]
    D -->|ไม่ผ่าน| E["แจ้งข้อผิดพลาดและไม่บันทึก"]
    D -->|ผ่าน| F["อัปโหลดรูปเข้า restricted Drive AP/YYYY/MM/DD"]
    F --> O["Append Expenses A:G"]
    O --> P["สร้าง AP Control และ Activity Log"]
    P --> Q["Google Sheet เป็นข้อมูล Final"]
    Q --> R["Dashboard อ่านข้อมูลล่าสุด"]
    R --> S["คำนวณ KPI กราฟ กระแสเงินสด และต้นทุนโปรเจกต์"]
    S --> T["แสดงผลให้ผู้ใช้"]
```

## 8. กรณีผิดพลาดและวิธีแก้

| อาการ | สาเหตุที่พบบ่อย | วิธีแก้ |
|---|---|---|
| อัปโหลดรูปไม่ได้ | รูปเกิน 4 MB หรือชนิดไม่รองรับ | ลดขนาดหรือใช้ JPG/PNG/WEBP |
| โปรเจกต์ไม่อยู่ในรายการ | ชื่อไม่ตรงหรือ Project_Master ไม่มีข้อมูล | ตรวจ `Project_Master` คอลัมน์ A |
| รูปขึ้นแต่บันทึกไม่สำเร็จ | Drive Folder ID หรือสิทธิ์ไม่พร้อม | ให้ผู้ดูแลตรวจ Drive root และ service account |
| Dashboard ยังเห็นค่าเดิม | หน้าเดิมยัง cache อยู่ | Refresh หรือเปิดหน้าใหม่ |
| ยอดรายจ่ายผิด | วันที่, โปรเจกต์ หรือจำนวนใน A:D ผิด | ฝ่ายบัญชีแก้แถวใน `Expenses` แล้วตรวจใหม่ |
| ส่งรายจ่ายทาง Chat แล้วไม่มีแถวใหม่ | ช่องทางนี้ปิดตาม policy | เปิด Dashboard Upload แล้วบันทึกที่นั่น |
| กราฟเป็นศูนย์ | Sheet/credential ผิดหรือวันที่อยู่นอกช่วง | ตรวจ preflight และช่วงเวลาบน Dashboard |

## 9. Checklist ก่อนเปิดใช้งานจริง

### Dashboard และ Sheet

- [ ] Spreadsheet ID เป็น `1YHlqwraqAWj_ypKx0PUyLKYOBn4oQgsDJc9CK28_SyI`
- [ ] หัวตาราง `Expenses` A:G ไม่ถูกเปลี่ยน และ G เป็น `Expense_ID`
- [ ] Control tabs ทั้ง 4 tab มี header ตรงกับระบบ
- [ ] Service account อ่านและเขียน Sheet ได้
- [ ] ตั้ง `GOOGLE_ACCOUNTING_DRIVE_FOLDER_ID` เป็นโฟลเดอร์ restricted
- [ ] ตั้ง `FINANCE_EMAILS` และ `ACCOUNTANT_EMAILS`
- [ ] แชร์ Drive root ให้ credential ที่ใช้จริง
- [ ] ทดสอบ `npm run preflight`
- [ ] ทดสอบ `npm run preflight:prod` และแก้ production blockers
- [ ] รัน `npm test`, `npm run lint` และ `npm run build`
- [ ] รัน `npm run audit:data -- --strict` จนไม่มี critical issue
- [ ] รัน `npm run release:check` ผ่านก่อน Deploy

### Google Chat reminder และ n8n scaffold

- [ ] คง expense intake scaffold เป็น `active: false`
- [ ] รัน `npm run bootstrap:system-tabs` เพื่อสร้าง `Expense_Event_Log`, `Notification_Log` และ `Notification_Recipients`
- [ ] ทดสอบว่า Chat expense ไม่เขียน Sheet
- [ ] ทดสอบ Chat DM reminder แยกจาก expense intake

## 10. กฎที่ห้ามเปลี่ยนโดยไม่แก้ระบบตาม

- ห้ามเปลี่ยนชื่อ tab ที่ Dashboard ใช้
- ห้ามสลับลำดับ `Expenses` A:G หรือเปลี่ยน Expense_ID
- ห้ามใช้ชื่อ Category นอก 8 รายการโดยไม่แก้ contract และกราฟ
- ห้ามใช้ Project ที่ไม่ตรง `Project_Master` และไม่ใช่ `ส่วนกลาง`
- ห้ามให้ n8n เขียนรายจ่ายใหม่
- ห้ามเก็บ API key, private key หรือ webhook secret ใน repository
- ห้ามเปิดสิทธิ์ Drive root หรือรูปสลิปเป็น `anyone with the link`
- ห้ามเปิด Google Chat expense flow จริง
