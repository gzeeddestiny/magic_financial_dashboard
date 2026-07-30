# MAGIC Financial Dashboard — คู่มือการใช้งาน

> ระบบติดตามการเงินสำหรับ Marketing Agency — ดูสถานะการเงินแบบ real-time จาก Google Sheets

> คู่มือฉบับละเอียดพร้อม Flowchart ผู้ใช้และ Flowchart ระบบอยู่ที่ [`SYSTEM_OPERATIONS_MANUAL_TH.md`](SYSTEM_OPERATIONS_MANUAL_TH.md)

---

## 🌐 เข้าสู่ระบบ

**URL:** https://magic-financial-dashboard-v1.vercel.app

1. กด **"เข้าสู่ระบบด้วย Google"**
2. เลือก Google account (ต้องเป็น email ที่อยู่ใน allowlist เท่านั้น)
3. ระบบ redirect ไปหน้า Executive Summary อัตโนมัติ

**การเพิ่มผู้ใช้ใหม่** — ติดต่อ admin ให้เพิ่ม email เข้า env var `ALLOWED_EMAILS` ใน Vercel

---

## 📊 หน้าจอ Dashboard (5 หน้า)

### 1. Executive Summary (`/executive`)
ภาพรวมการเงินสำหรับผู้บริหาร

**ดูอะไรได้:**
- **4 KPI cards** — Total Revenue, Total Expenses, Net Profit & Margin, Cash in Bank (พร้อมเทียบเดือนก่อนหน้า)
- **Revenue/Expense Trend** — กราฟ 12 เดือนล่าสุด (กดที่ legend เพื่อซ่อน/แสดง)
- **Top/Bottom 5 Projects** — โปรเจกต์ที่ทำกำไรสูงสุด/ต่ำสุด

### 2. Project Profitability (`/projects`)
วิเคราะห์ความสามารถทำกำไรรายโปรเจกต์

**ดูอะไรได้:**
- **กำลังดำเนินงาน** — โปรเจกต์ที่ยังเก็บเงินไม่ครบ + Margin Chart + Table
- **ปิดแล้ว** — โปรเจกต์ที่ลูกค้าจ่ายครบแล้ว
- **Filter:** ตาม Type (Retainer / Project-based) และ Project Manager

### 3. Cash Flow (`/cashflow`)
สถานะเงินสด + AR (หนี้ค้างรับ)

**ดูอะไรได้:**
- **4 KPI cards** — Cash, Runway (กี่เดือนที่อยู่ได้), Burn Rate, Outstanding A/R
- **A/R Aging Chart** — แบ่งหนี้ตาม 0-30 / 31-60 / 61-90 / >90 วัน
- **Cash Forecast** — คาดการณ์เงินสด 3 เดือนข้างหน้า
- **Net Cash Outlook** — เงินสดเข้า vs ค่าใช้จ่ายคงที่
- **AR Installment Table** — รายการงวดที่ยังไม่จ่าย + ปุ่ม **"แจ้งทีม"** (กดส่งเตือนเก็บเงิน)

### 4. Expense Deep Dive (`/expenses`)
วิเคราะห์รายจ่าย

**ดูอะไรได้:**
- **Expense by Category** — สัดส่วนรายจ่ายตามหมวดหมู่ (Donut chart)
- **Budget vs Actual** — งบประมาณ vs ที่ใช้จริง
- **Recent Anomalies** — รายจ่ายผิดปกติ (สูงกว่าค่าเฉลี่ย >2σ)

### 5. Upload Slip (`/expenses/upload`)
อัพโหลดสลิปเข้า Sheet ผ่าน AI OCR

**วิธีใช้:**
1. เลือกรูปสลิป
2. ระบุชื่อผู้ขายหรือผู้รับเงิน ระบบจะสร้าง Expense_ID ให้อัตโนมัติ
3. AI ผ่าน OpenRouter อ่านข้อมูล: วันที่, จำนวนเงิน, หมวดหมู่
4. เลือกโปรเจกต์จาก `Project_Master` หรือ `ส่วนกลาง`
5. กด Submit → บันทึกลง Sheet `Expenses` และอัปโหลดรูปแบบ private ไป Drive

### 6. Accounting Control (`/accounting`)

- เฉพาะอีเมลใน `FINANCE_EMAILS` และ `ACCOUNTANT_EMAILS`
- Finance ตรวจเอกสารผู้ขาย, VAT/WHT, ใบเสร็จลูกค้า, ใบหัก และหลักฐานยื่นภาษีในทะเบียนกลาง
- สำนักงานบัญชียืนยันวันกฎหมาย, WHT, VAT, รายการต่างประเทศ และเป็นผู้ปิดรายการ/อนุมัติข้อยกเว้น
- ไฟล์เปิดผ่าน authenticated route เท่านั้น ห้ามส่ง URL Drive โดยตรง
- คู่มือทีละขั้นและ Flowchart อยู่ใน `ACCOUNTING_CONTROL_MANUAL_TH.md`

---

## 🗓️ การเลือกช่วงเวลา (Period Picker)

อยู่บน header ของทุกหน้า

**Presets:**
- เดือนนี้
- ปีนี้
- ปีก่อน
- ทั้งหมด

**Custom:** เลือกเดือน-ปี เริ่ม-จบ ใน Month grid

**Prev/Next:** เลื่อนช่วงเวลาไปข้างหน้า/ย้อนหลัง

---

## 📝 การจัดการข้อมูลใน Google Sheet

ระบบใช้ **Google Sheet** เป็น database — แก้ที่ Sheet ข้อมูลใน Dashboard อัพเดตอัตโนมัติ

### Spreadsheet
**MAGIC ACCOUNTING** (ID: `1YHlqwraqAWj_ypKx0PUyLKYOBn4oQgsDJc9CK28_SyI`)

### Tabs ที่ใช้

| Tab | ใช้ทำอะไร | Column สำคัญ |
|---|---|---|
| `Income` | รายรับจาก FlowAccount (20 col) | B=วันที่, L=มูลค่า |
| `Expenses` | รายจ่าย (6 col) | A=วันที่, B=โปรเจกต์ (dropdown), C=หมวดหมู่, D=จำนวน, E=คำอธิบาย, F=URL สลิป |
| `BL_Master` | ใบวางบิล (16 col) | F=ชื่อโปรเจกต์, H=ครบกำหนด, L=ยอดสุทธิ, N=สถานะ, P=งวดในหมายเหตุ |
| `BL_Installment_Status` | Manual Paid และสถานะแจ้งเตือนต่อ BL | C=Status, D=Reminder Sent, I=ยอดที่ต้องตรง BL |
| `Cash_Balance` | ยอดเงินสดรายเดือน | A=เดือน, B=ยอด |
| `Budget` | งบประมาณตามหมวดหมู่ | A=หมวดหมู่, B=งบ |
| `Fixed_Costs` | ค่าใช้จ่ายคงที่ | — |
| `Revenue_Recognition_Rules` | override การรับรู้รายได้ always-on | A=Project_Name, B=Recognition_Type, C=Start_Month, D=End_Month |
| `QT_Master` | ใบเสนอราคา (13 col) | M=สถานะ (อนุมัติ/ไม่อนุมัติ) |
| `Project_Master` | รายการโปรเจกต์ใน Expenses col B | รองรับค่าใช้จ่ายก่อนเปิด BL |

### ⚠️ สิ่งที่ห้ามทำ
- **อย่าเปลี่ยนชื่อ tab** — code ใช้ชื่อ tab ตรงๆ
- **อย่าเปลี่ยนลำดับ column** — code อ้างอิงตาม index
- **อย่าลบหัวตาราง (row 1)** — ใช้สำหรับ skip header

---

## 🔄 Workflow ทั่วไป

### A. เพิ่มใบวางบิลใหม่ (BL)
1. เปิด Sheet → tab **`BL_Master`**
2. เพิ่มแถวใหม่ — ใส่ครบทุก column (A-P)
3. Col P (หมายเหตุ) — ถ้ามีงวดจ่าย ระบุในรูปแบบ:
   - `งวดที่ 1 1 มกราคม 2569 ยอด 26,788.67 บาท`
   - หรือ `50% ภายในวันที่ 15 มีนาคม 2569`
4. เปิดหรือ Refresh หน้า Cash Flow → Dashboard อ่านข้อมูลล่าสุดจาก Sheet

### B. Mark งวดเป็น Paid (กรณีลูกค้าจ่ายแล้ว)

**วิธี 1: การจับคู่จากข้อมูล Income**
- เพิ่มรายการรับเงินในtab `Income` (col B=วันที่, E=ชื่อโปรเจกต์, L=มูลค่า)
- Dashboard ใช้เลขอ้างอิง BL และยอดจากข้อมูลล่าสุดเพื่อคำนวณสถานะ
- ถ้าเลขอ้างอิงไม่ตรง ให้ฝ่ายบัญชีแก้ Sheet; ระบบไม่เดาและไม่แก้ข้อมูลจริงให้เอง

**วิธี 2: Manual override**
- เปิด Sheet → tab **`BL_Installment_Status`**
- หา row ของ BL + งวด → col C เปลี่ยนจาก `Pending` → `Paid`
- (Manual ทับ Auto-match — ใช้กรณีที่ Income ยังไม่มาแต่รู้ว่าจ่ายแล้ว)

### C. ส่งแจ้งเตือนเก็บเงิน
1. เข้า **Cash Flow** page → AR Installment Table
2. หา row ที่ต้องการแจ้ง → กดปุ่ม **🔔 แจ้งทีม**
3. ระบบสร้าง Calendar event หนึ่งรายการบนวันครบกำหนด เวลา 09:00 น. และเชิญทุกอีเมลใน `REMINDER_EMAILS`
4. ระบบส่ง Google Chat DM แยกให้ผู้รับแต่ละอีเมล
5. ระบบบันทึกผลรายช่องทางใน `Notification_Log`; หากบางรายล้มเหลว การกดซ้ำจะ retry เฉพาะรายการที่ยังไม่สำเร็จ
6. ระบบจะแสดงว่าแจ้งแล้วต่อเมื่อ Calendar และ Chat DM ของผู้รับทุกคนสำเร็จ

ก่อนรับ Chat DM ผู้รับต้องเริ่ม DM กับ Chat app อย่างน้อยหนึ่งครั้ง และผู้ดูแลต้องบันทึก `Email`, `Chat_Space`, `Active=TRUE` ใน `Notification_Recipients`

### D. บันทึกรายจ่าย (วิธีเร็ว — AI OCR)
1. ไปหน้า **Upload Slip** (`/expenses/upload`)
2. เลือกรูปสลิป (JPG/PNG/WEBP ขนาดไม่เกิน 4 MB)
3. AI อ่านอัตโนมัติ — ตรวจสอบ/แก้ไขถ้าผิด
4. กรอกชื่อผู้ขายและเลือก **โปรเจกต์ที่เกี่ยวข้อง** จาก dropdown
5. กด **Submit** → บันทึก Expenses A:G, AP control และ Activity Log

> รายจ่ายใหม่ต้องบันทึกผ่านหน้า Upload เท่านั้น Google Chat expense intake ถูกปิดไว้ ส่วน Chat DM สำหรับแจ้งเตือนเก็บเงินยังเป็นฟีเจอร์คนละส่วน

### E. แก้รายจ่ายเดิม (Finance เท่านั้น)
1. เปิด Sheet → tab **`Expenses`** แล้วหาแถวจาก Expense_ID
2. แก้เฉพาะข้อมูลผิดใน A:F โดยรักษายอดและหลักฐานตามเอกสารจริง
3. ห้ามเปลี่ยน ลบ หรือใช้ Expense_ID ใน G ซ้ำ
4. ใช้หน้า Accounting Control เพื่อตรวจเอกสารและบันทึกสถานะต่อ ห้ามเพิ่มรายจ่ายใหม่ใน Sheet โดยตรง

3. ข้อมูล A:E ที่แก้ด้วยมือใน Sheet ถือเป็นข้อมูล Final; Dashboard จะอ่านค่าล่าสุดเมื่อเปิดหน้าใหม่หรือ refresh

### F. แก้ไขงบประมาณ
- เปิด Sheet → tab **`Budget`**
- A=หมวดหมู่, B=งบประมาณรายเดือน
- **สำคัญ:** ชื่อหมวดหมู่ต้องตรงกับใน Expenses (เช่น "Media" ไม่ใช่ "Media Buying")

### G. ตั้งค่า Revenue Recognition
- ระบบ auto-detect งาน always-on จากชื่อโปรเจกต์ใน `QT_Master` col E เช่น `MAGIC x Chic Curtains Mar-Aug 2026`
- ยอดที่ใช้กระจายรายเดือนมาจาก `QT_Master` col H เฉพาะสถานะ `ดำเนินการแล้ว`, `แบ่งจ่าย`, `อนุมัติ`
- Chart เทียบกับ `Fixed_Costs`: A ว่าง = recurring ทุกเดือน, A เป็น `YYYY-MM` = ลงเฉพาะเดือนนั้น, C = Amount
- Table ใต้ chart แจกแจงรายโปรเจกต์: project value, monthly recognition, recognized amount ใน period picker, และจำนวนเดือนที่ overlap
- ถ้าโปรเจกต์ชื่อซ้ำ ระบบใช้แถวแรกที่สถานะนับได้ตามลำดับใน Sheet เท่านั้น
- ถ้าต้อง override ให้เพิ่มแถวใน `Revenue_Recognition_Rules`:
  - A: Project_Name
  - B: `always_on` หรือ `one_time`
  - C-D: Start_Month / End_Month แบบ `YYYY-MM`
  - E: ไม่ใช้แล้ว (ยอดหลักต้องมาจาก `QT_Master` col H)

---

## 🤖 ระบบอัตโนมัติ

| ระบบ | ตารางเวลา | ทำอะไร |
|---|---|---|
| **Daily Reminder** | ประมาณ 08:00 ไทยทุกวัน (Vercel Cron) | แจ้งรายการ Pending ที่ครบกำหนดไม่เกินวันพรุ่งนี้ รวมรายการค้างที่ส่งไม่ครบ |
| **Period Detection** | Real-time | auto-detect ช่วงข้อมูลที่มี (min/max date) |
| **Project Type Detection** | Real-time | ≥3 BLs/project = Retainer, อื่นๆ = Project-based |

---

## ❓ Troubleshooting

### Dashboard แสดง ฿0 ทั้งหมด
- ตรวจ env vars ใน Vercel: `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY`, `GOOGLE_SPREADSHEET_ID`
- เช็คว่า Service Account email มีสิทธิ์เข้าถึง Sheet (Share → Editor)

### Login ไม่ได้ "Access blocked"
- email ไม่อยู่ใน `ALLOWED_EMAILS` → ติดต่อ admin
- หรือ OAuth Consent Screen เป็น Testing mode → ต้องเพิ่ม email เป็น Test user

### กดแจ้งทีมแล้วระบบบอกว่ายังไม่พร้อม
- ตรวจ `GOOGLE_CALENDAR_ID`, `REMINDER_EMAILS` และ `GOOGLE_CHAT_DM_ENABLED=true`
- ตรวจว่าผู้รับทุกคนมี Chat space ที่ active ใน `Notification_Recipients`

### ข้อมูลใน Sheet เปลี่ยนแล้วแต่ Dashboard ไม่อัพเดต
- กด **Cmd+Shift+R** (hard refresh) — client cache อาจค้าง
- Dashboard อ่าน snapshot ล่าสุดจาก Sheet เมื่อเปิดหน้าใหม่

### A/R ไม่ตรง
- ตรวจเลข BL อ้างอิงใน Income ว่าตรงกับ BL_Master เป๊ะ ๆ
- Manual Paid ใช้ได้เฉพาะ BL เดียวกันและยอดตรงกับยอดรวม VAT ของ BL

---

## 📞 ผู้รับแจ้งเตือน
- ตั้งผ่าน env `REMINDER_EMAILS` แบบคั่นด้วย comma

---

## 🔗 ลิงก์สำคัญ

- **Dashboard:** https://magic-financial-dashboard-v1.vercel.app
- **Spreadsheet:** https://docs.google.com/spreadsheets/d/1YHlqwraqAWj_ypKx0PUyLKYOBn4oQgsDJc9CK28_SyI
- **GitHub:** https://github.com/gzeeddestiny/magic_financial_dashboard
- **Vercel Project:** Vercel Dashboard → magic-financial-dashboard-v1
- **Reminder Cron:** `/api/cron/reminders` ต้องส่ง `Authorization: Bearer CRON_SECRET`
