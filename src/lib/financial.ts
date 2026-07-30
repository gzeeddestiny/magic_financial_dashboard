import type {
  ArAgingBucket,
  DataHealth,
  DataQualityIssue,
  ExpenseAnomaly,
  ExpenseByCategory,
  KpiData,
  MonthlyTrend,
  NetCashOutlook,
  ProjectProfitability,
  ReceivableRow,
} from "@/types";

export interface DateRange {
  from: string;
  to: string;
}

export interface RawFinancialData {
  income: string[][];
  expenses: string[][];
  bl: string[][];
  blStatus: string[][];
  cash: string[][];
  budget: string[][];
  fixedCosts: string[][];
  projects: string[][];
  accountingDocuments?: string[][];
}

interface IncomeRecord {
  row: number;
  date: Date | null;
  invoiceNo: string;
  clientName: string;
  projectName: string;
  preVat: number;
  gross: number;
  status: string;
  blReference: string;
}

interface ExpenseRecord {
  row: number;
  date: Date | null;
  rawDate: string;
  projectName: string;
  category: string;
  rawCategory: string;
  amount: number;
  description: string;
  imageUrl: string;
  expenseId: string;
  sourceAmount: number;
  accountingVerified: boolean;
}

interface BlRecord {
  row: number;
  blNumber: string;
  date: Date | null;
  dueDate: Date | null;
  clientName: string;
  projectName: string;
  baseAmount: number;
  gross: number;
  status: string;
  salesperson: string;
}

interface BlStatusRecord {
  blNumber: string;
  status: string;
  reminderSent: boolean;
  amount: number;
}

interface CashRecord {
  date: Date;
  balance: number;
}

interface BudgetRecord {
  category: string;
  department: string;
  monthly: number;
}

interface FixedCostRecord {
  month: string;
  category: string;
  amount: number;
}

interface ProjectRecord {
  projectName: string;
  clientName: string;
  status: string;
  value: number;
}

export interface FinancialSnapshot {
  income: IncomeRecord[];
  expenses: ExpenseRecord[];
  bl: BlRecord[];
  blStatus: BlStatusRecord[];
  cash: CashRecord[];
  budget: BudgetRecord[];
  fixedCosts: FixedCostRecord[];
  projects: ProjectRecord[];
  receivables: ReceivableRow[];
  health: DataHealth;
  period: PeriodInfo;
}

export interface PeriodInfo {
  min: string;
  max: string;
  ytd: DateRange;
}

export interface BudgetVsActual {
  category: string;
  department: string;
  budget: number;
  actual: number;
  variance: number;
  overBudget: boolean;
}

export interface CashFlowKpis {
  cashInBank: number;
  cashRunway: number;
  monthlyBurnRate: number;
  outstandingAR: number;
  cashAsOf: string | null;
  cashStale: boolean;
}

const BILLED_STATUSES = new Set(["เก็บเงินแล้ว", "เปิดใบเสร็จแล้ว", "รอเก็บเงิน"]);
const COLLECTED_STATUSES = new Set(["เก็บเงินแล้ว", "เปิดใบเสร็จแล้ว"]);
const SKIP_STATUSES = new Set(["ยกเลิก", "ไม่อนุมัติ"]);
const WAITING_STATUS = "รอเก็บเงิน";
const CENTRAL_PROJECT = "ส่วนกลาง";
const MONTHS: Record<string, number> = {
  january: 1,
  february: 2,
  march: 3,
  april: 4,
  may: 5,
  june: 6,
  july: 7,
  august: 8,
  september: 9,
  october: 10,
  november: 11,
  december: 12,
};
const CATEGORY_ALIASES: Record<string, string> = {
  Media: "Media",
  "Media Buying": "Media",
  Payroll: "Payroll",
  Office: "Office",
  "Office & Admin": "Office",
  Travel: "Travel",
  Software: "Software",
  "Software Subscriptions": "Software",
  Food: "Food",
  Freelance: "Freelance",
  Other: "Other",
};

export const EXPENSE_CENTRAL_PROJECT = CENTRAL_PROJECT;

export function parseNumber(value: string | undefined): number {
  if (!value) return 0;
  return Number(value.replaceAll(",", "")) || 0;
}

function validDate(year: number, month: number, day: number): Date | null {
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
    ? date
    : null;
}

export function parseDateStrict(value: string | undefined): Date | null {
  const input = value?.trim();
  if (!input) return null;

  let match = input.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (match) return validDate(Number(match[1]), Number(match[2]), Number(match[3]));

  match = input.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (match) {
    let year = Number(match[3]);
    if (year > 2400) year -= 543;
    if (year < 100) year += 2000;
    const first = Number(match[1]);
    const second = Number(match[2]);
    return second > 12
      ? validDate(year, first, second)
      : validDate(year, second, first);
  }

  match = input.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{2,4})$/);
  if (!match) return null;
  let year = Number(match[3]);
  if (year < 100) year += 2000;
  const month = MONTHS[match[2].toLowerCase()];
  return month ? validDate(year, month, Number(match[1])) : null;
}

export function toIsoDate(date: Date | null): string | null {
  if (!date) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function thaiMonth(monthKey: string): string {
  const labels: Record<string, string> = {
    "01": "ม.ค.", "02": "ก.พ.", "03": "มี.ค.", "04": "เม.ย.",
    "05": "พ.ค.", "06": "มิ.ย.", "07": "ก.ค.", "08": "ส.ค.",
    "09": "ก.ย.", "10": "ต.ค.", "11": "พ.ย.", "12": "ธ.ค.",
  };
  const [year, month] = monthKey.split("-");
  return `${labels[month]} ${year.slice(2)}`;
}

export function normalizeExpenseCategory(value: string): string | null {
  return CATEGORY_ALIASES[value.trim()] ?? null;
}

function inRange(date: Date | null, range: DateRange): boolean {
  if (!date) return false;
  const key = getMonthKey(date);
  return key >= range.from && key <= range.to;
}

function monthCount(range: DateRange): number {
  const [fy, fm] = range.from.split("-").map(Number);
  const [ty, tm] = range.to.split("-").map(Number);
  return (ty - fy) * 12 + tm - fm + 1;
}

function shiftMonth(month: string, delta: number): string {
  const [year, value] = month.split("-").map(Number);
  return getMonthKey(new Date(year, value - 1 + delta, 1));
}

function latestDate(dates: Array<Date | null>): string | null {
  const valid = dates.filter((date): date is Date => Boolean(date));
  return valid.length ? toIsoDate(new Date(Math.max(...valid.map(Number)))) : null;
}

function differenceInDays(later: Date, earlier: Date): number {
  const day = 86_400_000;
  const utcLater = Date.UTC(later.getFullYear(), later.getMonth(), later.getDate());
  const utcEarlier = Date.UTC(earlier.getFullYear(), earlier.getMonth(), earlier.getDate());
  return Math.floor((utcLater - utcEarlier) / day);
}

function normalize(raw: RawFinancialData) {
  const confirmedCosts = new Map<string, number>();
  for (const row of raw.accountingDocuments || []) {
    if ((row[1] || "").trim() !== "OUT" || (row[2] || "").trim() !== "EXPENSE" || (row[40] || "").trim() !== "CLOSED") continue;
    const expenseId = (row[3] || "").trim();
    const taxBase = parseNumber(row[15]);
    const vat = parseNumber(row[16]);
    const vatEligible = (row[34] || "").trim() === "YES";
    if (expenseId) confirmedCosts.set(expenseId, taxBase + (vatEligible ? 0 : vat));
  }
  const income: IncomeRecord[] = raw.income.map((row, index) => ({
    row: index + 2,
    date: parseDateStrict(row[1]),
    invoiceNo: (row[2] || "").trim(),
    clientName: (row[3] || "").trim(),
    projectName: (row[4] || "").trim(),
    preVat: parseNumber(row[11]),
    gross: parseNumber(row[13]),
    status: (row[17] || "").trim(),
    blReference: ((row[14] || row[15]) || "").trim(),
  }));

  const expenses: ExpenseRecord[] = raw.expenses.map((row, index) => {
    const sourceAmount = parseNumber(row[3]);
    const expenseId = (row[6] || "").trim();
    const confirmed = expenseId ? confirmedCosts.get(expenseId) : undefined;
    return {
      row: index + 2, date: parseDateStrict(row[0]), rawDate: (row[0] || "").trim(),
      projectName: (row[1] || "").trim(), rawCategory: (row[2] || "").trim(),
      category: normalizeExpenseCategory(row[2] || "") || "Other", amount: confirmed ?? sourceAmount,
      sourceAmount, accountingVerified: confirmed !== undefined, expenseId,
      description: (row[4] || "").trim(), imageUrl: (row[5] || "").trim(),
    };
  });

  const bl: BlRecord[] = raw.bl
    .map((row, index) => ({
      row: index + 2,
      blNumber: (row[1] || "").trim(),
      date: parseDateStrict(row[3]),
      dueDate: parseDateStrict(row[7]),
      clientName: (row[4] || "").trim(),
      projectName: (row[5] || "").trim(),
      baseAmount: parseNumber(row[9]),
      gross: parseNumber(row[11]),
      status: (row[13] || "").trim(),
      salesperson: (row[14] || "").trim(),
    }))
    .filter((row) => row.blNumber && row.projectName && !SKIP_STATUSES.has(row.status));

  const blStatus: BlStatusRecord[] = raw.blStatus.map((row) => ({
    blNumber: (row[0] || "").trim(),
    status: (row[2] || "Pending").trim(),
    reminderSent: (row[3] || "").trim().toUpperCase() === "TRUE",
    amount: parseNumber(row[8]),
  }));

  const cash: CashRecord[] = raw.cash
    .map((row) => ({ date: parseDateStrict(row[0]), balance: parseNumber(row[1]) }))
    .filter((row): row is CashRecord => Boolean(row.date))
    .sort((a, b) => Number(a.date) - Number(b.date));

  const budget: BudgetRecord[] = raw.budget
    .map((row) => ({
      category: normalizeExpenseCategory(row[0] || "") || (row[0] || "Other").trim(),
      department: (row[1] || "").trim(),
      monthly: parseNumber(row[2]),
    }))
    .filter((row) => row.category);

  const fixedCosts: FixedCostRecord[] = raw.fixedCosts.map((row) => ({
    month: (row[0] || "").trim(),
    category: (row[1] || "Fixed Cost").trim(),
    amount: parseNumber(row[2]),
  }));

  const projects: ProjectRecord[] = raw.projects
    .map((row) => ({
      projectName: (row[0] || "").trim(),
      clientName: (row[1] || "").trim(),
      status: (row[2] || "").trim(),
      value: parseNumber(row[3]),
    }))
    .filter((row) => row.projectName);

  return { income, expenses, bl, blStatus, cash, budget, fixedCosts, projects };
}

export function buildReceivables(
  data: Pick<FinancialSnapshot, "income" | "bl" | "blStatus">,
  asOf: Date,
): ReceivableRow[] {
  const collectedByBl = new Map<string, number>();
  for (const row of data.income) {
    if (!COLLECTED_STATUSES.has(row.status) || !row.blReference) continue;
    collectedByBl.set(row.blReference, (collectedByBl.get(row.blReference) || 0) + row.gross);
  }

  const blNumbers = new Set(data.bl.map((row) => row.blNumber));
  const result: ReceivableRow[] = data.bl.map((row) => {
    const collected = Math.max(0, collectedByBl.get(row.blNumber) || 0);
    const matchingStatuses = data.blStatus.filter((status) => status.blNumber === row.blNumber);
    const manualPaid = matchingStatuses.some(
      (status) => status.status === "Paid" && Math.abs(status.amount - row.gross) <= 0.01,
    );
    const outstandingAmount = manualPaid ? 0 : Math.max(0, row.gross - collected);
    const daysOverdue = row.dueDate ? differenceInDays(asOf, row.dueDate) : null;
    const status = outstandingAmount <= 0.01
      ? "Paid"
      : daysOverdue !== null && daysOverdue > 0
        ? "Overdue"
        : "Pending";

    return {
      blNumber: row.blNumber,
      projectName: row.projectName,
      clientName: row.clientName,
      amountDue: row.gross,
      paidAmount: Math.min(collected, row.gross),
      outstandingAmount,
      dueDateISO: toIsoDate(row.dueDate),
      status,
      daysOverdue,
      manualPaid,
      reminderSent: matchingStatuses.some((item) => item.reminderSent),
      source: "bl",
    };
  });

  const missing = new Map<string, IncomeRecord[]>();
  for (const row of data.income) {
    if (row.status !== WAITING_STATUS || !row.blReference || blNumbers.has(row.blReference)) continue;
    const rows = missing.get(row.blReference) || [];
    rows.push(row);
    missing.set(row.blReference, rows);
  }

  for (const [blNumber, rows] of missing) {
    result.push({
      blNumber,
      projectName: rows[0].projectName,
      clientName: rows[0].clientName,
      amountDue: rows.reduce((sum, row) => sum + Math.max(0, row.gross), 0),
      paidAmount: 0,
      outstandingAmount: rows.reduce((sum, row) => sum + Math.max(0, row.gross), 0),
      dueDateISO: null,
      status: "Pending",
      daysOverdue: null,
      manualPaid: false,
      reminderSent: false,
      source: "missing_bl",
    });
  }

  return result.sort((a, b) => {
    if (a.status === "Paid" && b.status !== "Paid") return 1;
    if (a.status !== "Paid" && b.status === "Paid") return -1;
    return (b.daysOverdue ?? -Infinity) - (a.daysOverdue ?? -Infinity);
  });
}

function buildPeriod(income: IncomeRecord[], expenses: ExpenseRecord[], today: Date): PeriodInfo {
  const keys = [...income.map((row) => row.date), ...expenses.map((row) => row.date)]
    .filter((date): date is Date => Boolean(date))
    .map(getMonthKey)
    .sort();
  const fallback = getMonthKey(today);
  const min = keys[0] || fallback;
  const max = keys.at(-1) || fallback;
  const year = max.slice(0, 4);
  return { min, max, ytd: { from: `${year}-01`, to: max } };
}

function isExpenseYear2026(row: ExpenseRecord): boolean {
  return row.date?.getFullYear() === 2026 || /(?:2026|\b26)$/.test(row.rawDate);
}

function buildHealth(
  data: ReturnType<typeof normalize>,
  fetchedAt: Date,
): DataHealth {
  const issues: DataQualityIssue[] = [];
  const auditedExpenses = data.expenses.filter(isExpenseYear2026);

  for (const row of auditedExpenses) {
    if (!row.date) {
      issues.push({ code: "invalid_date", severity: "critical", sheet: "Expenses", row: row.row, message: `วันที่ “${row.rawDate}” จัดเข้าช่วงเวลาไม่ได้`, amount: row.amount });
    }
    if (!row.projectName) {
      issues.push({ code: "missing_project", severity: "warning", sheet: "Expenses", row: row.row, message: "ยังไม่ได้ระบุโปรเจกต์หรือส่วนกลาง", amount: row.amount });
    }
    if (row.amount <= 0) {
      issues.push({ code: "invalid_amount", severity: "critical", sheet: "Expenses", row: row.row, message: "จำนวนเงินต้องมากกว่า 0", amount: row.amount });
    }
    if (!normalizeExpenseCategory(row.rawCategory)) {
      issues.push({ code: "unknown_category", severity: "warning", sheet: "Expenses", row: row.row, message: `หมวด “${row.rawCategory || "ว่าง"}” ไม่อยู่ในชุดมาตรฐาน`, amount: row.amount });
    }
    if (!row.accountingVerified) {
      issues.push({ code: "unverified_accounting_cost", severity: "warning", sheet: "Accounting_Documents", row: row.row, message: `ต้นทุนแถว Expenses ${row.row} ยังไม่ได้ปิดตรวจ จึงใช้ยอดเดิม ${row.sourceAmount.toLocaleString()} บาท`, amount: row.sourceAmount });
    }
  }

  const duplicates = new Map<string, ExpenseRecord[]>();
  for (const row of auditedExpenses) {
    const key = [row.rawDate, row.projectName, row.rawCategory, row.amount, row.description, row.imageUrl].join("|");
    const rows = duplicates.get(key) || [];
    rows.push(row);
    duplicates.set(key, rows);
  }
  for (const rows of duplicates.values()) {
    if (rows.length < 2) continue;
    issues.push({
      code: "duplicate_expense",
      severity: "warning",
      sheet: "Expenses",
      row: rows[0].row,
      message: `รายการเหมือนกันที่แถว ${rows.map((row) => row.row).join(", ")}; ยังรวมยอดไว้จนกว่าจะยืนยัน`,
      amount: rows[0].amount,
    });
  }

  const blNumbers = new Set(data.bl.map((row) => row.blNumber));
  for (const row of data.income) {
    if (row.status === WAITING_STATUS && row.blReference && !blNumbers.has(row.blReference)) {
      issues.push({ code: "missing_bl", severity: "warning", sheet: "Income", row: row.row, message: `${row.blReference} ยังไม่มีใน BL_Master จึงจัดอายุหนี้ไม่ได้`, amount: row.gross });
    }
  }

  const latestCash = data.cash.at(-1);
  if (latestCash && differenceInDays(fetchedAt, latestCash.date) > 30) {
    issues.push({ code: "stale_cash", severity: "warning", sheet: "Cash_Balance", row: null, message: `ยอดเงินสดล่าสุด ${toIsoDate(latestCash.date)} เก่าเกิน 30 วัน` });
  }

  const status = issues.some((issue) => issue.severity === "critical")
    ? "FAIL"
    : issues.length
      ? "WARN"
      : "PASS";
  return {
    status,
    issues,
    sourceAsOf: {
      income: latestDate(data.income.map((row) => row.date)),
      expenses: latestDate(data.expenses.map((row) => row.date)),
      bl: latestDate(data.bl.map((row) => row.date)),
      cash: toIsoDate(latestCash?.date || null),
    },
    fetchedAt: fetchedAt.toISOString(),
  };
}

export function buildFinancialSnapshot(
  raw: RawFinancialData,
  fetchedAt = new Date(),
): FinancialSnapshot {
  const data = normalize(raw);
  const receivables = buildReceivables(
    { income: data.income, bl: data.bl, blStatus: data.blStatus },
    fetchedAt,
  );
  return {
    ...data,
    receivables,
    health: buildHealth(data, fetchedAt),
    period: buildPeriod(data.income, data.expenses, fetchedAt),
  };
}

export function resolveRange(snapshot: FinancialSnapshot, range?: DateRange): DateRange {
  if (!range || !/^\d{4}-\d{2}$/.test(range.from) || !/^\d{4}-\d{2}$/.test(range.to) || range.from > range.to) {
    return snapshot.period.ytd;
  }
  return range;
}

export function comparisonRange(range: DateRange): DateRange {
  return monthCount(range) === 1
    ? { from: shiftMonth(range.from, -1), to: shiftMonth(range.to, -1) }
    : { from: shiftMonth(range.from, -12), to: shiftMonth(range.to, -12) };
}

function totals(snapshot: FinancialSnapshot, range: DateRange) {
  const billed = snapshot.income.reduce((sum, row) => sum + (BILLED_STATUSES.has(row.status) && inRange(row.date, range) ? row.preVat : 0), 0);
  const collected = snapshot.income.reduce((sum, row) => sum + (COLLECTED_STATUSES.has(row.status) && inRange(row.date, range) ? row.preVat : 0), 0);
  const expenses = snapshot.expenses.reduce((sum, row) => sum + (inRange(row.date, range) ? row.amount : 0), 0);
  return { billed, collected, expenses, profit: billed - expenses };
}

export function computeKpis(snapshot: FinancialSnapshot, selected?: DateRange): KpiData {
  const range = resolveRange(snapshot, selected);
  const current = totals(snapshot, range);
  const previous = totals(snapshot, comparisonRange(range));
  const latestCash = snapshot.cash.at(-1);
  return {
    billedRevenue: current.billed,
    collectedRevenue: current.collected,
    totalExpenses: current.expenses,
    managementProfit: current.profit,
    profitMargin: current.billed ? (current.profit / current.billed) * 100 : 0,
    cashInBank: latestCash?.balance || 0,
    outstandingAR: snapshot.receivables.reduce((sum, row) => sum + row.outstandingAmount, 0),
    comparisonRevenue: previous.billed,
    comparisonExpenses: previous.expenses,
    comparisonProfit: previous.profit,
    cashAsOf: toIsoDate(latestCash?.date || null),
    cashStale: snapshot.health.issues.some((issue) => issue.code === "stale_cash"),
  };
}

export function computeMonthlyTrends(snapshot: FinancialSnapshot, selected?: DateRange): MonthlyTrend[] {
  const range = resolveRange(snapshot, selected);
  const months = Array.from({ length: monthCount(range) }, (_, index) => shiftMonth(range.from, index));
  return months.map((month) => {
    const data = totals(snapshot, { from: month, to: month });
    return { month: thaiMonth(month), billed: data.billed, collected: data.collected, expenses: data.expenses, managementProfit: data.profit };
  });
}

export function computeProjects(snapshot: FinancialSnapshot, selected?: DateRange): ProjectProfitability[] {
  const range = resolveRange(snapshot, selected);
  const names = new Set([
    ...snapshot.projects.map((row) => row.projectName),
    ...snapshot.bl.map((row) => row.projectName),
    ...snapshot.income.map((row) => row.projectName),
    ...snapshot.expenses.map((row) => row.projectName).filter((name) => name && name !== CENTRAL_PROJECT),
  ]);

  return [...names].map((projectName) => {
    const projectIncome = snapshot.income.filter((row) => row.projectName === projectName && BILLED_STATUSES.has(row.status) && inRange(row.date, range));
    const projectExpenses = snapshot.expenses.filter((row) => row.projectName === projectName && inRange(row.date, range));
    const projectBl = snapshot.bl.filter((row) => row.projectName === projectName);
    const projectReceivables = snapshot.receivables.filter((row) => row.projectName === projectName);
    const master = snapshot.projects.find((row) => row.projectName === projectName);
    const billedAmount = projectIncome.reduce((sum, row) => sum + row.preVat, 0);
    const directCosts = projectExpenses.reduce((sum, row) => sum + row.amount, 0);
    const hasCostData = projectExpenses.length > 0;
    const margin = hasCostData ? billedAmount - directCosts : null;
    const marginPercent = hasCostData && billedAmount > 0 ? ((margin || 0) / billedAmount) * 100 : null;
    const status = marginPercent === null ? "unverified" : marginPercent < 0 ? "danger" : marginPercent < 20 ? "warning" : "healthy";
    return {
      projectName,
      clientName: projectIncome[0]?.clientName || projectBl[0]?.clientName || master?.clientName || "",
      projectType: projectBl.length >= 3 ? "Retainer" : "Project-based",
      projectManager: projectBl[0]?.salesperson || "",
      contractValue: projectBl.reduce((sum, row) => sum + row.baseAmount, 0) || master?.value || billedAmount,
      blContractValue: projectBl.reduce((sum, row) => sum + row.baseAmount, 0),
      billedAmount,
      directCosts,
      margin,
      marginPercent,
      status,
      projectStatus: projectReceivables.length > 0 && projectReceivables.every((row) => row.status === "Paid") ? "closed" : "running",
      hasCostData,
    } satisfies ProjectProfitability;
  }).sort((a, b) => (b.margin ?? -Infinity) - (a.margin ?? -Infinity));
}

export function computeArAging(snapshot: FinancialSnapshot): ArAgingBucket[] {
  const buckets: Record<string, { amount: number; count: number }> = {
    "0-30 วัน": { amount: 0, count: 0 },
    "31-60 วัน": { amount: 0, count: 0 },
    "61-90 วัน": { amount: 0, count: 0 },
    ">90 วัน": { amount: 0, count: 0 },
    "ไม่ทราบกำหนด": { amount: 0, count: 0 },
  };
  for (const row of snapshot.receivables) {
    if (row.status === "Paid") continue;
    const bucket = row.daysOverdue === null
      ? "ไม่ทราบกำหนด"
      : row.daysOverdue <= 30
        ? "0-30 วัน"
        : row.daysOverdue <= 60
          ? "31-60 วัน"
          : row.daysOverdue <= 90
            ? "61-90 วัน"
            : ">90 วัน";
    buckets[bucket].amount += row.outstandingAmount;
    buckets[bucket].count += 1;
  }
  return Object.entries(buckets).map(([bucket, value]) => ({ bucket, ...value }));
}

export function computeCashFlowKpis(snapshot: FinancialSnapshot): CashFlowKpis {
  const latestCash = snapshot.cash.at(-1);
  const byMonth = new Map<string, number>();
  for (const row of snapshot.expenses) {
    if (!row.date) continue;
    const key = getMonthKey(row.date);
    byMonth.set(key, (byMonth.get(key) || 0) + row.amount);
  }
  const latestThree = [...byMonth.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-3);
  const monthlyBurnRate = latestThree.length ? latestThree.reduce((sum, [, amount]) => sum + amount, 0) / latestThree.length : 0;
  const cashInBank = latestCash?.balance || 0;
  return {
    cashInBank,
    cashRunway: monthlyBurnRate > 0 ? cashInBank / monthlyBurnRate : 0,
    monthlyBurnRate,
    outstandingAR: snapshot.receivables.reduce((sum, row) => sum + row.outstandingAmount, 0),
    cashAsOf: toIsoDate(latestCash?.date || null),
    cashStale: snapshot.health.issues.some((issue) => issue.code === "stale_cash"),
  };
}

export function computeExpenseByCategory(snapshot: FinancialSnapshot, selected?: DateRange): ExpenseByCategory[] {
  const range = resolveRange(snapshot, selected);
  const values = new Map<string, number>();
  for (const row of snapshot.expenses) {
    if (!inRange(row.date, range)) continue;
    values.set(row.category, (values.get(row.category) || 0) + row.amount);
  }
  const total = [...values.values()].reduce((sum, amount) => sum + amount, 0);
  return [...values].map(([category, amount]) => ({ category, amount, percentage: total ? (amount / total) * 100 : 0 })).sort((a, b) => b.amount - a.amount);
}

export function computeBudgetVsActual(snapshot: FinancialSnapshot, selected?: DateRange): BudgetVsActual[] {
  const range = resolveRange(snapshot, selected);
  const months = monthCount(range);
  const actual = new Map<string, number>();
  for (const row of snapshot.expenses) {
    if (!inRange(row.date, range)) continue;
    actual.set(row.category, (actual.get(row.category) || 0) + row.amount);
  }
  return snapshot.budget.map((row) => {
    const budget = row.monthly * months;
    const amount = actual.get(row.category) || 0;
    return { category: row.category, department: row.department, budget, actual: amount, variance: budget - amount, overBudget: amount > budget };
  });
}

export function computeAnomalies(snapshot: FinancialSnapshot, selected?: DateRange): ExpenseAnomaly[] {
  const range = resolveRange(snapshot, selected);
  const groups = new Map<string, number[]>();
  for (const row of snapshot.expenses) {
    const values = groups.get(row.category) || [];
    values.push(row.amount);
    groups.set(row.category, values);
  }
  const stats = new Map<string, { avg: number; std: number }>();
  for (const [category, values] of groups) {
    const avg = values.reduce((sum, value) => sum + value, 0) / values.length;
    const std = Math.sqrt(values.reduce((sum, value) => sum + (value - avg) ** 2, 0) / values.length);
    stats.set(category, { avg, std });
  }
  return snapshot.expenses.flatMap((row) => {
    const value = stats.get(row.category);
    if (!inRange(row.date, range) || !value || value.std === 0 || row.amount <= value.avg + 2 * value.std) return [];
    return [{ date: row.rawDate, projectName: row.projectName, category: row.category, amount: row.amount, description: row.description, imageUrl: row.imageUrl, deviation: Math.round(((row.amount - value.avg) / value.avg) * 100) }];
  }).sort((a, b) => b.deviation - a.deviation).slice(0, 10);
}

export function computeNetCashOutlook(snapshot: FinancialSnapshot, today = new Date()): NetCashOutlook[] {
  const months = Array.from({ length: 6 }, (_, index) => getMonthKey(new Date(today.getFullYear(), today.getMonth() + index, 1)));
  return months.map((month) => {
    const inflowItems = snapshot.receivables
      .filter((row) => row.status !== "Paid" && row.dueDateISO?.startsWith(month))
      .map((row) => ({
        projectName: row.projectName,
        clientName: row.clientName,
        blNumber: row.blNumber,
        amount: row.outstandingAmount,
        dueDateISO: row.dueDateISO!,
      }))
      .sort((a, b) => b.amount - a.amount || a.projectName.localeCompare(b.projectName));
    const fixedCostItems = snapshot.fixedCosts
      .filter((row) => !row.month || row.month === month)
      .map((row) => ({ category: row.category, amount: row.amount, recurring: !row.month }))
      .sort((a, b) => b.amount - a.amount || a.category.localeCompare(b.category));
    const inflow = inflowItems.reduce((sum, row) => sum + row.amount, 0);
    const fixedCost = fixedCostItems.reduce((sum, row) => sum + row.amount, 0);
    return { month: thaiMonth(month), monthKey: month, inflow, fixedCost, net: inflow - fixedCost, inflowItems, fixedCostItems };
  });
}
