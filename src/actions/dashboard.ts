"use server";

import { getFinancialSnapshot } from "@/lib/financial-data";
import { getSheetData } from "@/lib/google/sheets";
import {
  computeAnomalies,
  computeArAging,
  computeBudgetVsActual,
  computeCashFlowKpis,
  computeExpenseByCategory,
  computeKpis,
  computeMonthlyTrends,
  computeNetCashOutlook,
  computeProjects,
  type DateRange,
} from "@/lib/financial";
import {
  buildRevenueRecognitionData,
  extendRevenueRecognitionRangeToData,
} from "@/lib/revenue-recognition";

export async function getKpiData(range?: DateRange) {
  return computeKpis(await getFinancialSnapshot(), range);
}

export async function getMonthlyTrends(range?: DateRange) {
  return computeMonthlyTrends(await getFinancialSnapshot(), range);
}

export async function getProjectProfitability(range?: DateRange) {
  return computeProjects(await getFinancialSnapshot(), range);
}

export async function getArAging() {
  return computeArAging(await getFinancialSnapshot());
}

export async function getArInstallments() {
  return (await getFinancialSnapshot()).receivables;
}

export async function getCashFlowKpis() {
  return computeCashFlowKpis(await getFinancialSnapshot());
}

export async function getExpenseByCategory(range?: DateRange) {
  return computeExpenseByCategory(await getFinancialSnapshot(), range);
}

export async function getBudgetVsActual(range?: DateRange) {
  return computeBudgetVsActual(await getFinancialSnapshot(), range);
}

export async function getRecentAnomalies(range?: DateRange) {
  return computeAnomalies(await getFinancialSnapshot(), range);
}

export async function getProjectFilterOptions() {
  const projects = computeProjects(await getFinancialSnapshot());
  return {
    clients: [...new Set(projects.map((row) => row.clientName).filter(Boolean))].sort(),
    managers: [...new Set(projects.map((row) => row.projectManager).filter(Boolean))].sort(),
  };
}

export async function getDataPeriodInfo() {
  return (await getFinancialSnapshot()).period;
}

export async function getNetCashOutlook() {
  return computeNetCashOutlook(await getFinancialSnapshot());
}

export async function getRevenueRecognitionData(range?: DateRange) {
  const [snapshot, qtMaster, rules, fixedCosts] = await Promise.all([
    getFinancialSnapshot(),
    getSheetData("QT_Master", "A2:M"),
    getSheetData("Revenue_Recognition_Rules", "A2:F").catch(() => []),
    getSheetData("Fixed_Costs", "A2:C"),
  ]);
  const visibleRange = extendRevenueRecognitionRangeToData(
    qtMaster,
    rules,
    range || snapshot.period.ytd,
    fixedCosts,
  );
  return buildRevenueRecognitionData(qtMaster, rules, visibleRange, fixedCosts);
}

export async function getRevenueRecognition(range?: DateRange) {
  return (await getRevenueRecognitionData(range)).points;
}

export async function getDataHealth() {
  return (await getFinancialSnapshot()).health;
}

export async function getExpenseAudit() {
  return (await getFinancialSnapshot()).health.issues.filter(
    (issue) => issue.sheet === "Expenses",
  );
}
