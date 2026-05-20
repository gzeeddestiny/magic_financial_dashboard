# Revenue Recognition

เอกสารนี้อธิบาย logic ของ Revenue Recognition ในหน้า Cash Flow สำหรับดูรายได้ always-on แบบกระจายตามเดือน และเทียบกับ Fixed Costs

## Purpose

Revenue Recognition ใช้ตอบคำถามว่า:

- รายได้ always-on ในแต่ละเดือนควรถูก recognize เท่าไหร่
- รายได้ที่ recognize ต่อเดือนมากกว่าหรือน้อยกว่า Fixed Costs
- รายได้ที่ recognize มาจากโปรเจกต์ไหนบ้าง

Chart นี้เป็น management view ไม่ใช่ accounting ledger ระดับ audit

## Data Sources

### QT_Master

ใช้เป็น source หลักของ project value

| Field | Sheet Column | ใช้ทำอะไร |
|---|---:|---|
| Project Name | E | ชื่อโปรเจกต์ |
| Project Value | H | มูลค่าโปรเจกต์ทั้งหมด |
| Status | M | ใช้กรองโปรเจกต์ที่นับได้ |

Status ที่ถูกนับ:

- `ดำเนินการแล้ว`
- `แบ่งจ่าย`
- `อนุมัติ`

ถ้าชื่อโปรเจกต์ซ้ำใน `QT_Master` ระบบใช้แถวแรกตามลำดับใน Sheet เท่านั้น

### Revenue_Recognition_Rules

ใช้ override เฉพาะเคสที่ชื่อโปรเจกต์ detect ไม่พอ

| Column | Field | Description |
|---|---|---|
| A | Project_Name | ต้องตรงกับชื่อใน `QT_Master` |
| B | Recognition_Type | `always_on` หรือ `one_time` |
| C | Start_Month | `YYYY-MM` |
| D | End_Month | `YYYY-MM` |
| E | Recognition_Amount | deprecated, ไม่ใช้แล้ว |
| F | Notes | optional |

Rule จะชนะการ parse จากชื่อโปรเจกต์

### Fixed_Costs

ใช้เทียบกับ recognized revenue ใน chart

| Field | Sheet Column | ใช้ทำอะไร |
|---|---:|---|
| Month | A | `YYYY-MM`; ถ้าว่างถือเป็น recurring ทุกเดือน |
| Category | B | ชื่อหมวด fixed cost |
| Amount | C | จำนวนเงิน |

## Always-On Detection

ถ้าไม่มี override rule ระบบจะ parse ช่วงเดือนจากชื่อโปรเจกต์ เช่น:

```txt
MAGIC x Chic Curtains Mar-Aug 2026
MAGIC x Chic Curtains March - August 2026
```

รองรับ English month short/full แบบ case-insensitive และ v1 รองรับช่วงในปีเดียวกันเท่านั้น

โปรเจกต์ที่ไม่มี month range และไม่มี rule `always_on` จะไม่เข้า Revenue Recognition

## Calculation

ระบบใช้ project value จาก `QT_Master` col H แล้วหารเท่ากันตามจำนวนเดือนใน service period

ตัวอย่าง:

```txt
Project: MAGIC x Chic Curtains Mar-Aug 2026
Project Value: 600,000
Period: Mar, Apr, May, Jun, Jul, Aug
Total months: 6
Monthly Recognition: 600,000 / 6 = 100,000
```

ถ้า period picker คือ `2026-03` ถึง `2026-08`:

```txt
Recognized in selected period = 100,000 x 6 = 600,000
```

ถ้าโปรเจกต์เป็น `Jan-Jun 2026` แต่ period picker คือ `Mar-Aug 2026`:

```txt
Overlap months = Mar, Apr, May, Jun
Recognized in selected period = Monthly Recognition x 4
```

## Cash Flow UI

ในหน้า `/cashflow` มี 2 ส่วน:

### Revenue Recognition Chart

แสดงภาพรวมรายเดือน:

- Bar: Recognized revenue
- Line: Fixed cost
- Avg Rev
- Avg Fixed
- Avg Net
- Covered months

เมื่อ hover ที่แท่งหรือจุดของแต่ละเดือน tooltip จะแสดงรายชื่อโปรเจกต์ที่ถูก recognize ในเดือนนั้น พร้อมยอด recognized revenue ของแต่ละโปรเจกต์

ช่วงเวลาของ chart เริ่มจาก period picker แต่ปลายช่วงจะขยายอัตโนมัติถึงเดือนสุดท้ายที่มีข้อมูล Revenue Recognition หรือ Fixed_Costs แบบระบุเดือน แล้วบวกเพิ่มอีก 1 เดือน ถ้า period picker เลือกช่วงที่ยาวกว่าอยู่แล้ว ระบบจะไม่ตัดช่วงที่ผู้ใช้เลือกไว้

### Revenue Recognition Breakdown

Table ใต้ chart แสดงสรุปรายโปรเจกต์:

| Column | Meaning |
|---|---|
| Project | ชื่อโปรเจกต์ |
| Period | ช่วง recognition |
| Project Value | มูลค่าโปรเจกต์ทั้งหมดจาก `QT_Master` col H |
| Monthly | recognized revenue ต่อเดือน |
| Recognized | recognized revenue เฉพาะช่วงที่เลือกใน period picker |
| Months | เดือนที่ถูกนับในช่วงที่เลือก / เดือนทั้งหมดของโปรเจกต์ |
| Status | status จาก `QT_Master` col M |

Table sort ตาม `Recognized` จากมากไปน้อย แล้วค่อยเรียงตามชื่อโปรเจกต์

ผลรวมใน column `Recognized` ของ table ต้องเท่ากับ recognized revenue รวมใน chart

ผู้ใช้สามารถกดปุ่ม `ย่อ` / `แสดง` ที่ header เพื่อพับหรือเปิด breakdown table ได้

## Implementation Notes

ไฟล์หลัก:

- `src/lib/revenue-recognition.ts`
  - parse month range
  - apply rules
  - build monthly chart points
  - build project breakdown rows
- `src/actions/dashboard.ts`
  - fetch `QT_Master`, `Fixed_Costs`, `Revenue_Recognition_Rules`
  - expose `getRevenueRecognitionData()`
- `src/components/charts/revenue-recognition.tsx`
  - chart view
- `src/components/charts/revenue-recognition-breakdown.tsx`
  - project-level table
- `src/app/(dashboard)/cashflow/page.tsx`
  - renders chart and table

## Tests

Run:

```bash
npx tsx test-revenue-recognition.ts
npx tsc --noEmit
npx eslint src/lib/revenue-recognition.ts src/components/charts/revenue-recognition.tsx src/components/charts/revenue-recognition-breakdown.tsx src/types/index.ts src/actions/dashboard.ts 'src/app/(dashboard)/cashflow/page.tsx' test-revenue-recognition.ts
npm run build
```

Current unit coverage includes:

- month range parser
- duplicate project handling
- QT status filtering
- one-time override exclusion
- rule-provided period
- fixed cost recurring/month-specific behavior
- breakdown monthly recognition
- partial overlap
- breakdown total matching chart total

## Troubleshooting

### Fixed cost เป็น 0 ในบางเดือน

เช็ค tab `Fixed_Costs`

- ถ้า col A มี `YYYY-MM` ระบบลง fixed cost เฉพาะเดือนนั้น
- ถ้า col A ว่าง ระบบถือเป็น recurring ทุกเดือน

ตัวอย่าง ถ้ามีแค่ `2026-06`, `2026-07`, `2026-08` เดือน `2026-03` ถึง `2026-05` จะเป็น 0

### โปรเจกต์ไม่เข้า chart/table

เช็คตามลำดับ:

1. อยู่ใน `QT_Master` หรือไม่
2. Status ใน col M เป็น `ดำเนินการแล้ว`, `แบ่งจ่าย`, หรือ `อนุมัติ` หรือไม่
3. ชื่อมี month range เช่น `Mar-Aug 2026` หรือมี rule `always_on` หรือไม่
4. ถ้ามี rule `one_time` โปรเจกต์จะถูก exclude
5. ถ้าโปรเจกต์ซ้ำ ระบบใช้แถวแรกที่ status ถูกนับได้

### ยอดใน table ไม่ตรงกับ expectation

จำไว้ว่า:

- `Project Value` มาจาก `QT_Master` col H
- `Monthly` = `Project Value / total recognition months`
- `Recognized` = `Monthly x overlap months in selected period`
- Table ไม่เอา Fixed Costs มาแยกตามโปรเจกต์ เพราะ Fixed Costs เป็น overhead
