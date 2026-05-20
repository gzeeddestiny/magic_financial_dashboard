/**
 * Pure tests for revenue recognition rules.
 *
 * Usage: npx tsx test-revenue-recognition.ts
 */

import {
  buildRevenueRecognitionData,
  buildRevenueRecognitionPoints,
  extendRevenueRecognitionRangeToData,
  getMonthKeysBetween,
  parseProjectMonthRange,
} from "@/lib/revenue-recognition";

let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    console.log(`PASS: ${message}`);
    passed++;
  } else {
    console.log(`FAIL: ${message}`);
    failed++;
  }
}

function qtRow(projectName: string, amount: string, status = "อนุมัติ"): string[] {
  const row = Array(13).fill("");
  row[4] = projectName;
  row[7] = amount;
  row[12] = status;
  return row;
}

function ruleRow(
  projectName: string,
  type: "always_on" | "one_time",
  startMonth = "",
  endMonth = ""
): string[] {
  return [projectName, type, startMonth, endMonth, "", ""];
}

function fixedCostRow(monthKey: string, amount: string): string[] {
  return [monthKey, "", amount];
}

const range = { from: "2026-03", to: "2026-08" };

{
  const parsed = parseProjectMonthRange("MAGIC x Chic Curtains Mar-Aug 2026");
  const months = parsed ? getMonthKeysBetween(parsed.startMonth, parsed.endMonth) : [];

  assert(parsed?.startMonth === "2026-03", "short month parser start = 2026-03");
  assert(parsed?.endMonth === "2026-08", "short month parser end = 2026-08");
  assert(months.length === 6, "Mar-Aug 2026 expands to 6 months");
}

{
  const parsed = parseProjectMonthRange("MAGIC x Chic Curtains March - August 2026");

  assert(parsed?.startMonth === "2026-03", "full month parser start = 2026-03");
  assert(parsed?.endMonth === "2026-08", "full month parser end = 2026-08");
}

{
  const data = buildRevenueRecognitionData(
    [qtRow("MAGIC x Chic Curtains Mar-Aug 2026", "600,000")],
    [],
    range
  );
  const row = data.breakdown[0];

  assert(data.breakdown.length === 1, "breakdown includes one always-on project");
  assert(row.monthlyRecognition === 100000, "breakdown monthly recognition is 100,000");
  assert(
    row.recognizedInSelectedPeriod === 600000,
    "breakdown selected-period recognition is 600,000"
  );
  assert(row.monthsCounted === 6, "breakdown counts all 6 selected months");
}

{
  const data = buildRevenueRecognitionData(
    [qtRow("MAGIC x Partial Jan-Jun 2026", "600,000")],
    [],
    range
  );
  const row = data.breakdown[0];

  assert(row.monthsCounted === 4, "partial overlap counts only Mar-Jun");
  assert(
    row.recognizedInSelectedPeriod === 400000,
    "partial overlap recognizes only selected overlapping months"
  );
}

{
  const data = buildRevenueRecognitionData(
    [
      qtRow("MAGIC x Chic Curtains Mar-Aug 2026", "600,000"),
      qtRow("MAGIC x Chic Curtains Mar-Aug 2026", "1,200,000"),
    ],
    [],
    range
  );

  assert(data.breakdown.length === 1, "breakdown duplicate project names use one row only");
  assert(
    data.breakdown[0].projectValue === 600000,
    "breakdown duplicate project names use the first QT_Master amount"
  );
}

{
  const projectName = "MAGIC x Chic Curtains Mar-Aug 2026";
  const data = buildRevenueRecognitionData(
    [qtRow(projectName, "600,000")],
    [ruleRow(projectName, "one_time")],
    range
  );

  assert(data.breakdown.length === 0, "one_time override excludes project from breakdown");
}

{
  const data = buildRevenueRecognitionData(
    [
      qtRow("MAGIC x Active Mar-Aug 2026", "600,000", "ดำเนินการแล้ว"),
      qtRow("MAGIC x Split Mar-Aug 2026", "300,000", "แบ่งจ่าย"),
      qtRow("MAGIC x Approved Mar-Aug 2026", "120,000", "อนุมัติ"),
    ],
    [],
    range
  );
  const pointTotal = data.points.reduce((sum, point) => sum + point.recognizedRevenue, 0);
  const breakdownTotal = data.breakdown.reduce(
    (sum, row) => sum + row.recognizedInSelectedPeriod,
    0
  );

  assert(
    pointTotal === breakdownTotal,
    "breakdown total matches chart recognized revenue total"
  );
}

{
  const extendedRange = extendRevenueRecognitionRangeToData(
    [qtRow("MAGIC x Chic Curtains Mar-Aug 2026", "600,000")],
    [],
    { from: "2026-03", to: "2026-05" }
  );

  assert(
    extendedRange.to === "2026-09",
    "chart range extends to latest recognition month plus one month"
  );
}

{
  const extendedRange = extendRevenueRecognitionRangeToData(
    [qtRow("MAGIC x Chic Curtains Mar-Aug 2026", "600,000")],
    [],
    { from: "2026-03", to: "2026-05" },
    [fixedCostRow("2026-10", "120,000")]
  );

  assert(
    extendedRange.to === "2026-11",
    "chart range also considers latest month-specific fixed cost plus one month"
  );
}

{
  const extendedRange = extendRevenueRecognitionRangeToData(
    [qtRow("MAGIC x Chic Curtains Mar-Aug 2026", "600,000")],
    [],
    { from: "2026-03", to: "2026-12" }
  );

  assert(
    extendedRange.to === "2026-12",
    "chart range keeps an explicitly longer selected range"
  );
}

{
  const points = buildRevenueRecognitionPoints(
    [qtRow("MAGIC x Chic Curtains Mar-Aug 2026", "600,000")],
    [],
    range
  );

  assert(points.length === 6, "chart returns one point per visible month");
  assert(
    points.every((point) => point.recognizedRevenue === 100000),
    "600,000 over 6 months recognizes 100,000 per month"
  );
  assert(
    points.every((point) => point.projectCount === 1),
    "recognized project count is 1 per active month"
  );
  assert(
    points.every((point) => point.projects[0]?.projectName === "MAGIC x Chic Curtains Mar-Aug 2026"),
    "chart points include recognized project names for each active month"
  );
  assert(
    points.every((point) => point.projects[0]?.recognizedRevenue === 100000),
    "chart points include recognized project amount for each active month"
  );
}

{
  const points = buildRevenueRecognitionPoints(
    [
      qtRow("MAGIC x Chic Curtains Mar-Aug 2026", "600,000"),
      qtRow("MAGIC x Chic Curtains Mar-Aug 2026", "1,200,000"),
    ],
    [],
    range
  );

  assert(
    points.every((point) => point.recognizedRevenue === 100000),
    "duplicate project names use the first counted QT_Master row only"
  );
}

{
  const points = buildRevenueRecognitionPoints(
    [
      qtRow("MAGIC x Large Mar-Aug 2026", "600,000"),
      qtRow("MAGIC x Small Mar-Aug 2026", "300,000"),
    ],
    [],
    { from: "2026-03", to: "2026-03" }
  );

  assert(points[0].projects.length === 2, "chart point lists all projects active in a month");
  assert(
    points[0].projects[0].projectName === "MAGIC x Large Mar-Aug 2026",
    "chart point projects are sorted by recognized amount"
  );
  assert(
    points[0].projects[1].recognizedRevenue === 50000,
    "chart point includes smaller project monthly contribution"
  );
}

{
  const projectName = "MAGIC x Chic Curtains Mar-Aug 2026";
  const points = buildRevenueRecognitionPoints(
    [qtRow(projectName, "600,000")],
    [ruleRow(projectName, "one_time")],
    range
  );

  assert(
    points.every(
      (point) =>
        point.recognizedRevenue === 0 && point.projectCount === 0 && point.projects.length === 0
    ),
    "one_time override excludes a project even when the name has a month range"
  );
}

{
  const points = buildRevenueRecognitionPoints(
    [
      qtRow("MAGIC x Active Mar-Aug 2026", "600,000", "ดำเนินการแล้ว"),
      qtRow("MAGIC x Split Mar-Aug 2026", "300,000", "แบ่งจ่าย"),
      qtRow("MAGIC x Approved Mar-Aug 2026", "120,000", "อนุมัติ"),
      qtRow("MAGIC x Draft Mar-Aug 2026", "999,999", "ร่าง"),
      qtRow("MAGIC x Rejected Mar-Aug 2026", "999,999", "ไม่อนุมัติ"),
    ],
    [],
    range
  );

  assert(
    points.every((point) => point.recognizedRevenue === 170000),
    "only ดำเนินการแล้ว / แบ่งจ่าย / อนุมัติ statuses are counted"
  );
}

{
  const projectName = "MAGIC x Manual Always On";
  const points = buildRevenueRecognitionPoints(
    [qtRow(projectName, "600,000")],
    [ruleRow(projectName, "always_on", "2026-03", "2026-08")],
    range
  );

  assert(
    points.every((point) => point.recognizedRevenue === 100000),
    "QT_Master col H is used with rule-provided start/end months"
  );
}

{
  const points = buildRevenueRecognitionPoints(
    [qtRow("MAGIC x Chic Curtains Mar-Aug 2026", "600,000")],
    [],
    range,
    [fixedCostRow("", "80,000")]
  );

  assert(
    points.every((point) => point.fixedCost === 80000),
    "blank Fixed_Costs month applies recurring fixed cost to every visible month"
  );
  assert(
    points.every((point) => point.netAfterFixedCost === 20000),
    "net after fixed cost is recognized revenue minus recurring fixed cost"
  );
}

{
  const points = buildRevenueRecognitionPoints(
    [qtRow("MAGIC x Chic Curtains Mar-Aug 2026", "600,000")],
    [],
    range,
    [fixedCostRow("2026-03", "120,000")]
  );

  assert(points[0].fixedCost === 120000, "month-specific fixed cost applies to matching month");
  assert(points[0].netAfterFixedCost === -20000, "month-specific fixed cost can create shortfall");
  assert(
    points.slice(1).every((point) => point.fixedCost === 0),
    "month-specific fixed cost does not apply to other months"
  );
}

console.log(`Results: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
