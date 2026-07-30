import { cache } from "react";
import { batchGet, getSheetData } from "@/lib/google/sheets";
import { buildFinancialSnapshot, type RawFinancialData } from "@/lib/financial";

const RANGES = {
  income: "Income!A2:T",
  expenses: "Expenses!A2:G",
  bl: "BL_Master!A2:P",
  blStatus: "BL_Installment_Status!A2:I",
  cash: "Cash_Balance!A2:C",
  budget: "Budget!A2:D",
  fixedCosts: "Fixed_Costs!A2:C",
  projects: "Project_Master!A2:D",
} as const;

export async function loadFinancialSnapshot() {
  const [rows, accountingDocuments] = await Promise.all([
    batchGet(Object.values(RANGES)),
    getSheetData("Accounting_Documents", "A2:AT").catch(() => []),
  ]);
  const raw = Object.fromEntries(
    Object.entries(RANGES).map(([key, range]) => [key, rows[range] || []]),
  ) as unknown as RawFinancialData;
  raw.accountingDocuments = accountingDocuments;
  return buildFinancialSnapshot(raw);
}

export const getFinancialSnapshot = cache(loadFinancialSnapshot);
