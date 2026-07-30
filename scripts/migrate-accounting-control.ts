import assert from "node:assert/strict";
import { google } from "googleapis";
import { getAuthClient } from "../src/lib/google/auth";
import { accountingSchedule, bangkokIsoDate, legacyExpenseId, previousAccountingPeriod } from "../src/lib/accounting";
import {
  ACCOUNTING_TAB_HEADERS,
  ACTIVITY_TAB,
  COMPLIANCE_TAB,
  DOCUMENTS_TAB,
  defaultIncomingAccountingDocument,
  defaultOutgoingAccountingDocument,
  parseAccountingDocument,
  toAccountingComplianceRow,
  toAccountingDocumentRow,
} from "../src/lib/accounting-data";
import { loadFinancialSnapshot } from "../src/lib/financial-data";
import { computeKpis } from "../src/lib/financial";
import type { AccountingCompliance, ComplianceObligation } from "../src/types";

const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
const apply = process.argv.includes("--apply");

function columnName(index: number) {
  let value = index, name = "";
  while (value > 0) { value -= 1; name = String.fromCharCode(65 + value % 26) + name; value = Math.floor(value / 26); }
  return name;
}

function complianceSeed(period: string, foreign: boolean): AccountingCompliance[] {
  const schedule = accountingSchedule(period);
  const now = new Date().toISOString();
  const owner = (process.env.FINANCE_EMAILS || "").split(",")[0]?.trim().toLowerCase() || "";
  const rd = "https://www.rd.go.th/62348.html";
  const sso = "https://www.sso.go.th/wpr/";
  const obligations: ComplianceObligation[] = ["DOC_CUTOFF", "PP30", "PND1", "PND3", "PND53", "SSO", ...(foreign ? ["PP36", "PND54"] as const : [])];
  return obligations.map((obligation) => ({
    complianceKey: `${period}:${obligation}`, period, obligation,
    applicability: ["DOC_CUTOFF", "PP30"].includes(obligation) ? "REQUIRED" : "REVIEW",
    internalDueDate: schedule.internalCutoff,
    legalDueDate: obligation === "DOC_CUTOFF" ? "" : obligation === "PP30" ? schedule.vatOnlineTarget : obligation === "SSO" ? schedule.socialSecurityTarget : schedule.whtOnlineTarget,
    dueSourceUrl: obligation === "DOC_CUTOFF" ? "" : obligation === "SSO" ? sso : rd,
    status: "NOT_STARTED", responsibleEmail: owner, submittedAt: "", filedAt: "", paidAt: "", evidenceUrl: "",
    confirmedBy: "", confirmedAt: "", notes: obligation === "DOC_CUTOFF" ? "วันที่ 3 ทำการเป็นกำหนดภายในของ MAGIC" : "วันกฎหมายเป็นค่าเสนอ ต้องให้สำนักงานบัญชียืนยันรายเดือน",
    updatedAt: now,
  }));
}

async function main() {
  if (!spreadsheetId) throw new Error("ยังไม่ได้ตั้งค่า GOOGLE_SPREADSHEET_ID");
  const sheets = google.sheets({ version: "v4", auth: getAuthClient() });
  const beforeSnapshot = await loadFinancialSnapshot();
  const before = computeKpis(beforeSnapshot);
  const metadata = await sheets.spreadsheets.get({ spreadsheetId, fields: "sheets.properties(sheetId,title)" });
  const sheetIds = new Map(metadata.data.sheets?.flatMap((sheet) => sheet.properties?.title && sheet.properties.sheetId !== undefined ? [[sheet.properties.title, sheet.properties.sheetId] as const] : []) || []);
  const existingTabs = new Set(sheetIds.keys());
  const legacyTabs = ["AP_Document_Control", "AR_Document_Control", "Tax_Filing_Control"].filter((tab) => existingTabs.has(tab));

  const expenseResponse = await sheets.spreadsheets.values.get({ spreadsheetId, range: "Expenses!A1:G" });
  const expenseRows = (expenseResponse.data.values || []) as string[][];
  const headers = expenseRows[0] || [];
  assert.deepEqual(headers.slice(0, 6), ["วันที่", "โปรเจค", "หมวดหมู่", "จำนวนเงิน", "รายละเอียด", "รูปสลิป"], "Expenses A:F ไม่ตรง contract");
  if (headers[6] && headers[6] !== "Expense_ID") throw new Error("Expenses G มีข้อมูลอื่นอยู่แล้ว ไม่สามารถใช้เป็น Expense_ID");

  for (const [tab, expected] of Object.entries(ACCOUNTING_TAB_HEADERS)) {
    if (!existingTabs.has(tab)) continue;
    const response = await sheets.spreadsheets.values.get({ spreadsheetId, range: `${tab}!A1:${columnName(expected.length)}1` });
    const current = (response.data.values?.[0] || []) as string[];
    if (current.length && current.join("|") !== expected.join("|")) throw new Error(`${tab} มีหัวตารางไม่ตรง contract`);
  }

  const existingDocumentRows = existingTabs.has(DOCUMENTS_TAB)
    ? ((await sheets.spreadsheets.values.get({ spreadsheetId, range: `${DOCUMENTS_TAB}!A2:AT` })).data.values || []) as string[][] : [];
  const existingDocuments = existingDocumentRows.map(parseAccountingDocument).filter((row) => row.accountingKey);
  const sourceKeys = new Set(existingDocuments.map((row) => `${row.sourceType}:${row.sourceId}`));
  const existingCompliance = existingTabs.has(COMPLIANCE_TAB)
    ? ((await sheets.spreadsheets.values.get({ spreadsheetId, range: `${COMPLIANCE_TAB}!A2:A` })).data.values || []) as string[][] : [];
  const complianceKeys = new Set(existingCompliance.map((row) => row[0]).filter(Boolean));

  const expenseIdUpdates: { range: string; values: string[][] }[] = [];
  const newDocuments = [];
  for (let index = 1; index < expenseRows.length; index += 1) {
    const row = expenseRows[index];
    if (!row.some(Boolean)) continue;
    const rowNumber = index + 1;
    const expenseId = (row[6] || "").trim() || legacyExpenseId(rowNumber, row.slice(0, 6));
    if (!row[6]) expenseIdUpdates.push({ range: `Expenses!G${rowNumber}`, values: [[expenseId]] });
    if (!sourceKeys.has(`EXPENSE:${expenseId}`)) newDocuments.push(defaultOutgoingAccountingDocument(rowNumber, row.slice(0, 6), expenseId));
  }
  for (const source of beforeSnapshot.receivables.filter((row) => row.source === "bl")) {
    if (sourceKeys.has(`BL:${source.blNumber}`)) continue;
    const bl = beforeSnapshot.bl.find((row) => row.blNumber === source.blNumber);
    newDocuments.push(defaultIncomingAccountingDocument(source, bl));
  }

  const period = previousAccountingPeriod();
  const foreign = [...existingDocuments, ...newDocuments].some((row) => row.foreignTaxReview || row.counterpartyType === "FOREIGN");
  const newCompliance = complianceSeed(period, foreign).filter((row) => !complianceKeys.has(row.complianceKey));
  const missingTabs = Object.keys(ACCOUNTING_TAB_HEADERS).filter((tab) => !existingTabs.has(tab));
  const hasChanges = missingTabs.length > 0 || headers[6] !== "Expense_ID" || expenseIdUpdates.length > 0 || newDocuments.length > 0 || newCompliance.length > 0;
  console.log(JSON.stringify({
    mode: apply ? "APPLY" : "DRY_RUN", period, missingTabs, legacyTabsPreserved: legacyTabs,
    expenseIdsToWrite: expenseIdUpdates.length, accountingDocumentsToCreate: newDocuments.length,
    complianceRowsToCreate: newCompliance.length, foreignFormsIncluded: foreign,
    before: { expenses: before.totalExpenses, managementProfit: before.managementProfit }, checkedAt: bangkokIsoDate(new Date()),
  }, null, 2));
  if (!apply) return;

  if (missingTabs.length) await sheets.spreadsheets.batchUpdate({ spreadsheetId, requestBody: { requests: missingTabs.map((title) => ({ addSheet: { properties: { title } } })) } });
  for (const [tab, expected] of Object.entries(ACCOUNTING_TAB_HEADERS)) {
    const last = columnName(expected.length);
    const response = await sheets.spreadsheets.values.get({ spreadsheetId, range: `${tab}!A1:${last}1` });
    if (!(response.data.values?.[0]?.length)) await sheets.spreadsheets.values.update({ spreadsheetId, range: `${tab}!A1:${last}1`, valueInputOption: "RAW", requestBody: { values: [[...expected]] } });
  }
  if (headers[6] !== "Expense_ID") expenseIdUpdates.unshift({ range: "Expenses!G1", values: [["Expense_ID"]] });
  if (expenseIdUpdates.length) await sheets.spreadsheets.values.batchUpdate({ spreadsheetId, requestBody: { valueInputOption: "RAW", data: expenseIdUpdates } });
  if (newDocuments.length) await sheets.spreadsheets.values.append({ spreadsheetId, range: `${DOCUMENTS_TAB}!A:AT`, valueInputOption: "RAW", insertDataOption: "INSERT_ROWS", requestBody: { values: newDocuments.map(toAccountingDocumentRow) } });
  if (newCompliance.length) await sheets.spreadsheets.values.append({ spreadsheetId, range: `${COMPLIANCE_TAB}!A:Q`, valueInputOption: "RAW", insertDataOption: "INSERT_ROWS", requestBody: { values: newCompliance.map(toAccountingComplianceRow) } });

  const refreshed = await sheets.spreadsheets.get({ spreadsheetId, fields: "sheets.properties(sheetId,title)" });
  const expensesId = refreshed.data.sheets?.find((sheet) => sheet.properties?.title === "Expenses")?.properties?.sheetId;
  if (expensesId !== undefined && (headers[6] !== "Expense_ID" || expenseIdUpdates.length > 0)) {
    await sheets.spreadsheets.batchUpdate({ spreadsheetId, requestBody: { requests: [
      { updateDimensionProperties: { range: { sheetId: expensesId, dimension: "COLUMNS", startIndex: 6, endIndex: 7 }, properties: { hiddenByUser: true }, fields: "hiddenByUser" } },
      { addProtectedRange: { protectedRange: { range: { sheetId: expensesId, startRowIndex: 0, startColumnIndex: 6, endColumnIndex: 7 }, description: "Expense_ID: ห้ามแก้หรือลบ", warningOnly: true } } },
    ] } });
  }
  if (hasChanges) {
    const now = new Date().toISOString();
    await sheets.spreadsheets.values.append({ spreadsheetId, range: `${ACTIVITY_TAB}!A:I`, valueInputOption: "RAW", insertDataOption: "INSERT_ROWS", requestBody: { values: [[`MIGRATION-${now}`, "MIGRATION", period, "MIGRATE", "", "NEEDS_REVIEW", process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || "service-account", now, `Expense IDs ${expenseIdUpdates.length}; Documents ${newDocuments.length}; Compliance ${newCompliance.length}; legacy tabs kept ${legacyTabs.join(",") || "none"}`]] } });
  }

  const after = computeKpis(await loadFinancialSnapshot());
  assert.equal(after.totalExpenses, before.totalExpenses, "Migration เปลี่ยน Expenses KPI");
  assert.equal(after.managementProfit, before.managementProfit, "Migration เปลี่ยน Management Profit");
  assert.equal(after.outstandingAR, before.outstandingAR, "Migration เปลี่ยน A/R");
  console.log("✓ Migration สำเร็จ: A:F ไม่เปลี่ยน, KPI เท่าเดิม, Expense_ID ถูกซ่อน/เตือนก่อนแก้");
}

main().catch((error) => { console.error("✗ Accounting migration ล้มเหลว", error); process.exitCode = 1; });
