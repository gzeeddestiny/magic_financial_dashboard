import type { RevenueRecognitionData, RevenueRecognitionPoint } from "@/types";

export interface RevenueRecognitionRule {
  projectName: string;
  recognitionType: "always_on" | "one_time";
  startMonth?: string;
  endMonth?: string;
}

interface ParsedMonthRange {
  startMonth: string;
  endMonth: string;
}

interface RecognitionProject {
  projectName: string;
  status: string;
  sourceAmount: number;
  startMonth: string;
  endMonth: string;
  recognitionMonths: string[];
}

const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const MONTH_PATTERN = Object.keys(MONTHS)
  .sort((a, b) => b.length - a.length)
  .join("|");

const MONTH_RANGE_REGEX = new RegExp(
  `\\b(${MONTH_PATTERN})\\.?\\s*(?:-|–|—|to|until|through)\\s*(${MONTH_PATTERN})\\.?\\s+(\\d{4})\\b`,
  "i"
);

const THAI_MONTHS_SHORT: Record<string, string> = {
  "01": "ม.ค.",
  "02": "ก.พ.",
  "03": "มี.ค.",
  "04": "เม.ย.",
  "05": "พ.ค.",
  "06": "มิ.ย.",
  "07": "ก.ค.",
  "08": "ส.ค.",
  "09": "ก.ย.",
  "10": "ต.ค.",
  "11": "พ.ย.",
  "12": "ธ.ค.",
};

const COUNTED_QT_STATUSES = new Set(["ดำเนินการแล้ว", "แบ่งจ่าย", "อนุมัติ"]);

function parseNumber(val: string | undefined): number {
  if (!val) return 0;
  return parseFloat(val.replace(/,/g, "")) || 0;
}

function normalizeMonthName(value: string): number | undefined {
  return MONTHS[value.toLowerCase().replace(/\.$/, "")];
}

function toMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

function isValidMonthKey(value: string | undefined): value is string {
  if (!value) return false;
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value.trim());
}

function formatThaiMonth(monthKey: string): string {
  const [year, month] = monthKey.split("-");
  return `${THAI_MONTHS_SHORT[month]} ${year.slice(2)}`;
}

function formatRecognitionPeriod(startMonth: string, endMonth: string): string {
  if (startMonth === endMonth) return formatThaiMonth(startMonth);
  return `${formatThaiMonth(startMonth)} - ${formatThaiMonth(endMonth)}`;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function addMonthsToMonthKey(monthKey: string, monthsToAdd: number): string {
  const [year, month] = monthKey.split("-").map(Number);
  const d = new Date(year, month - 1 + monthsToAdd, 1);
  return toMonthKey(d.getFullYear(), d.getMonth() + 1);
}

export function getMonthKeysBetween(from: string, to: string): string[] {
  if (!isValidMonthKey(from) || !isValidMonthKey(to) || from > to) return [];

  const [fromYear, fromMonth] = from.split("-").map(Number);
  const [toYear, toMonth] = to.split("-").map(Number);
  const totalMonths = (toYear - fromYear) * 12 + (toMonth - fromMonth) + 1;

  return Array.from({ length: totalMonths }, (_, i) => {
    const d = new Date(fromYear, fromMonth - 1 + i, 1);
    return toMonthKey(d.getFullYear(), d.getMonth() + 1);
  });
}

export function parseProjectMonthRange(projectName: string): ParsedMonthRange | null {
  const match = projectName.match(MONTH_RANGE_REGEX);
  if (!match) return null;

  const startMonth = normalizeMonthName(match[1]);
  const endMonth = normalizeMonthName(match[2]);
  const year = Number(match[3]);

  if (!startMonth || !endMonth || !year || endMonth < startMonth) return null;

  return {
    startMonth: toMonthKey(year, startMonth),
    endMonth: toMonthKey(year, endMonth),
  };
}

function normalizeRecognitionType(
  value: string | undefined
): RevenueRecognitionRule["recognitionType"] | null {
  const normalized = (value || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (normalized === "always_on" || normalized === "one_time") return normalized;
  return null;
}

export function parseRevenueRecognitionRules(raw: string[][]): Map<string, RevenueRecognitionRule> {
  const rules = new Map<string, RevenueRecognitionRule>();

  for (const row of raw) {
    const projectName = (row[0] || "").trim();
    const recognitionType = normalizeRecognitionType(row[1]);
    if (!projectName || !recognitionType || rules.has(projectName)) continue;

    const startMonth = (row[2] || "").trim();
    const endMonth = (row[3] || "").trim();

    rules.set(projectName, {
      projectName,
      recognitionType,
      startMonth: isValidMonthKey(startMonth) ? startMonth : undefined,
      endMonth: isValidMonthKey(endMonth) ? endMonth : undefined,
    });
  }

  return rules;
}

function collectRecognitionProjects(
  qtRaw: string[][],
  rules: Map<string, RevenueRecognitionRule>
): RecognitionProject[] {
  const seenProjects = new Set<string>();
  const projects: RecognitionProject[] = [];

  for (const row of qtRaw) {
    const status = (row[12] || "").trim();
    if (!COUNTED_QT_STATUSES.has(status)) continue;

    const projectName = (row[4] || "").trim();
    if (!projectName || seenProjects.has(projectName)) continue;
    seenProjects.add(projectName);

    const sourceAmount = parseNumber(row[7]);
    if (sourceAmount <= 0) continue;

    const rule = rules.get(projectName);
    if (rule?.recognitionType === "one_time") continue;

    const parsedRange = parseProjectMonthRange(projectName);
    const startMonth = rule?.startMonth || parsedRange?.startMonth;
    const endMonth = rule?.endMonth || parsedRange?.endMonth;
    if (!startMonth || !endMonth) continue;

    const recognitionMonths = getMonthKeysBetween(startMonth, endMonth);
    if (recognitionMonths.length === 0) continue;

    projects.push({
      projectName,
      status,
      sourceAmount,
      startMonth,
      endMonth,
      recognitionMonths,
    });
  }

  return projects;
}

export function extendRevenueRecognitionRangeToData(
  qtRaw: string[][],
  rulesRaw: string[][],
  range: { from: string; to: string },
  fixedCostsRaw: string[][] = []
): { from: string; to: string } {
  const rules = parseRevenueRecognitionRules(rulesRaw);
  const latestMonths: string[] = collectRecognitionProjects(qtRaw, rules).map(
    (project) => project.endMonth
  );

  for (const row of fixedCostsRaw) {
    const monthKey = (row[0] || "").trim();
    const amount = parseNumber(row[2]);
    if (amount > 0 && isValidMonthKey(monthKey)) latestMonths.push(monthKey);
  }

  if (latestMonths.length === 0) return range;

  const latestDataMonth = latestMonths.sort().at(-1);
  if (!latestDataMonth) return range;

  const bufferedTo = addMonthsToMonthKey(latestDataMonth, 1);
  return {
    from: range.from,
    to: bufferedTo > range.to ? bufferedTo : range.to,
  };
}

export function buildRevenueRecognitionPoints(
  qtRaw: string[][],
  rulesRaw: string[][],
  range: { from: string; to: string },
  fixedCostsRaw: string[][] = []
): RevenueRecognitionPoint[] {
  return buildRevenueRecognitionData(qtRaw, rulesRaw, range, fixedCostsRaw).points;
}

export function buildRevenueRecognitionData(
  qtRaw: string[][],
  rulesRaw: string[][],
  range: { from: string; to: string },
  fixedCostsRaw: string[][] = []
): RevenueRecognitionData {
  const visibleMonths = getMonthKeysBetween(range.from, range.to);
  const totals = new Map(
    visibleMonths.map((key) => [
      key,
      { recognizedRevenue: 0, fixedCost: 0, projects: new Map<string, number>() },
    ])
  );

  for (const row of fixedCostsRaw) {
    const monthKey = (row[0] || "").trim();
    const amount = parseNumber(row[2]);
    if (amount <= 0) continue;

    if (!monthKey) {
      for (const bucket of totals.values()) bucket.fixedCost += amount;
    } else if (isValidMonthKey(monthKey)) {
      const bucket = totals.get(monthKey);
      if (bucket) bucket.fixedCost += amount;
    }
  }

  const rules = parseRevenueRecognitionRules(rulesRaw);
  const breakdown: RevenueRecognitionData["breakdown"] = [];

  for (const project of collectRecognitionProjects(qtRaw, rules)) {
    const monthlyAmount = project.sourceAmount / project.recognitionMonths.length;
    let monthsCounted = 0;

    for (const monthKey of project.recognitionMonths) {
      const bucket = totals.get(monthKey);
      if (!bucket) continue;
      monthsCounted += 1;
      bucket.recognizedRevenue += monthlyAmount;
      bucket.projects.set(
        project.projectName,
        (bucket.projects.get(project.projectName) || 0) + monthlyAmount
      );
    }

    if (monthsCounted > 0) {
      breakdown.push({
        projectName: project.projectName,
        recognitionPeriod: formatRecognitionPeriod(project.startMonth, project.endMonth),
        projectValue: roundMoney(project.sourceAmount),
        monthlyRecognition: roundMoney(monthlyAmount),
        recognizedInSelectedPeriod: roundMoney(monthlyAmount * monthsCounted),
        monthsCounted,
        totalRecognitionMonths: project.recognitionMonths.length,
        status: project.status,
      });
    }
  }

  const points = visibleMonths.map((monthKey) => {
    const bucket = totals.get(monthKey);
    const recognizedRevenue = bucket?.recognizedRevenue || 0;
    const fixedCost = bucket?.fixedCost || 0;
    const roundedRecognizedRevenue = roundMoney(recognizedRevenue);
    const roundedFixedCost = roundMoney(fixedCost);
    const projects = Array.from(bucket?.projects.entries() || [])
      .map(([projectName, projectRecognizedRevenue]) => ({
        projectName,
        recognizedRevenue: roundMoney(projectRecognizedRevenue),
      }))
      .sort((a, b) => {
        if (b.recognizedRevenue !== a.recognizedRevenue) {
          return b.recognizedRevenue - a.recognizedRevenue;
        }
        return a.projectName.localeCompare(b.projectName);
      });

    return {
      monthKey,
      month: formatThaiMonth(monthKey),
      recognizedRevenue: roundedRecognizedRevenue,
      fixedCost: roundedFixedCost,
      netAfterFixedCost: roundMoney(roundedRecognizedRevenue - roundedFixedCost),
      projectCount: projects.length,
      projects,
    };
  });

  breakdown.sort((a, b) => {
    if (b.recognizedInSelectedPeriod !== a.recognizedInSelectedPeriod) {
      return b.recognizedInSelectedPeriod - a.recognizedInSelectedPeriod;
    }
    return a.projectName.localeCompare(b.projectName);
  });

  return { points, breakdown };
}
