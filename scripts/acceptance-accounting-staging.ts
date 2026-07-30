import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { google } from "googleapis";
import {
  accountingDocumentCanEnterStatus,
  accountingDocumentIssues,
} from "../src/lib/accounting";
import {
  ACCOUNTING_TAB_HEADERS,
  DOCUMENTS_TAB,
  parseAccountingDocument,
  toAccountingDocumentRow,
} from "../src/lib/accounting-data";
import { getAuthClient } from "../src/lib/google/auth";
import type { AccountingDocument } from "../src/types";

const MAIN_SPREADSHEET_ID = "1YHlqwraqAWj_ypKx0PUyLKYOBn4oQgsDJc9CK28_SyI";
const DEFAULT_STAGING_SPREADSHEET_ID = "1P2IFsgC8L8Z7nesbhlt3fuZq_Wh4dmeHeFFzZtmCCeA";

function appendedRows(updatedRange: string) {
  const match = updatedRange.match(/!A(\d+):AT(\d+)$/);
  assert.ok(match, `อ่านช่วงแถวที่เพิ่มไม่ได้: ${updatedRange}`);
  const start = Number(match[1]);
  const end = Number(match[2]);
  assert.equal(end - start, 1, "UAT ต้องเพิ่มสองแถวติดกัน");
  return [start, end];
}

function completeDocument(direction: "IN" | "OUT", suffix: string, now: string): AccountingDocument {
  const incoming = direction === "IN";
  return {
    accountingKey: `UAT-${direction}-${suffix}`,
    direction,
    sourceType: "MANUAL",
    sourceId: `UAT-SOURCE-${direction}-${suffix}`,
    sourceRow: 0,
    accountingPeriod: "2026-07",
    transactionDate: "2026-07-29",
    paymentDate: "2026-07-29",
    taxPointDate: "2026-07-29",
    counterpartyName: incoming ? "บริษัท ลูกค้าทดสอบ จำกัด" : "บริษัท ผู้ขายทดสอบ จำกัด",
    taxId: incoming ? "0105559999991" : "0105558888881",
    branch: "สำนักงานใหญ่",
    counterpartyType: "JURISTIC",
    project: "ส่วนกลาง",
    description: `UAT ${direction}: 10,000 + VAT 700 - WHT 300`,
    taxBase: 10_000,
    vatAmount: 700,
    grossAmount: 10_700,
    whtForm: "PND53",
    whtRate: 3,
    whtAmount: 300,
    netCash: 10_400,
    taxDocumentType: incoming ? "RECEIPT_TAX_INVOICE" : "TAX_INVOICE",
    taxDocumentAction: incoming ? "ISSUE" : "RECEIVE",
    taxDocumentStatus: incoming ? "SENT" : "VERIFIED",
    taxDocumentNo: `UAT-TAX-${direction}-${suffix}`,
    taxDocumentDate: "2026-07-29",
    taxDocumentUrl: `https://drive.google.com/open?id=UAT-TAX-${direction}-${suffix}`,
    whtAction: incoming ? "RECEIVE" : "ISSUE",
    whtStatus: "VERIFIED",
    whtCertificateNo: `UAT-WHT-${direction}-${suffix}`,
    whtCertificateDate: "2026-07-29",
    whtCertificateUrl: `https://drive.google.com/open?id=UAT-WHT-${direction}-${suffix}`,
    paymentProofUrl: `https://drive.google.com/open?id=UAT-PAY-${direction}-${suffix}`,
    vatCreditEligible: incoming ? "NOT_APPLICABLE" : "YES",
    magicIdentityVerified: true,
    foreignTaxReview: false,
    responsibleEmail: "uat-finance@magicdigital.test",
    internalCutoff: "2026-08-05",
    submittedAt: "",
    reviewStatus: "READY_TO_SUBMIT",
    reviewedAt: "",
    reviewedBy: "",
    notes: "UAT ชั่วคราว — ระบบจะลบแถวนี้หลังทดสอบ",
    retentionUntil: "2031-12-31",
    updatedAt: now,
  };
}

async function main() {
  const apply = process.argv.includes("--apply") || process.env.ALLOW_STAGING_WRITE === "true";
  assert.ok(apply, "คำสั่งนี้เขียนข้อมูลชั่วคราว ต้องระบุ --apply");

  const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID?.trim();
  const expectedStagingId = process.env.EXPECTED_STAGING_SPREADSHEET_ID?.trim()
    || DEFAULT_STAGING_SPREADSHEET_ID;
  assert.ok(spreadsheetId, "ยังไม่ได้ตั้ง GOOGLE_SPREADSHEET_ID");
  assert.notEqual(spreadsheetId, MAIN_SPREADSHEET_ID, "ปฏิเสธการรัน UAT บน Spreadsheet หลัก");
  assert.equal(spreadsheetId, expectedStagingId, "Spreadsheet ไม่ตรงกับ Staging ที่อนุญาต");

  const sheets = google.sheets({ version: "v4", auth: getAuthClient() });
  const metadata = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: "properties.title,sheets(properties(sheetId,title))",
  });
  const documentSheet = metadata.data.sheets?.find(
    (sheet) => sheet.properties?.title === DOCUMENTS_TAB,
  )?.properties;
  assert.ok(documentSheet?.sheetId !== undefined, `ไม่พบแท็บ ${DOCUMENTS_TAB}`);

  const headerResult = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${DOCUMENTS_TAB}!A1:AT1`,
  });
  assert.deepEqual(
    headerResult.data.values?.[0] || [],
    [...ACCOUNTING_TAB_HEADERS[DOCUMENTS_TAB]],
    `Header ${DOCUMENTS_TAB} ไม่ตรง contract`,
  );

  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
  const now = new Date().toISOString();
  const documents = [
    completeDocument("IN", suffix, now),
    completeDocument("OUT", suffix, now),
  ];

  for (const document of documents) {
    assert.deepEqual(accountingDocumentIssues(document), []);
    assert.equal(
      accountingDocumentCanEnterStatus(document, "READY_TO_SUBMIT", "finance"),
      true,
    );
    assert.equal(accountingDocumentCanEnterStatus(document, "CLOSED", "finance"), false);

    const missingWht = {
      ...document,
      whtStatus: "REQUESTED" as const,
      whtCertificateNo: "",
      whtCertificateDate: "",
      whtCertificateUrl: "",
    };
    assert.ok(accountingDocumentIssues(missingWht).some((issue) => issue.code === "missing_wht"));
    assert.equal(
      accountingDocumentCanEnterStatus(missingWht, "READY_TO_SUBMIT", "finance"),
      false,
    );
  }

  let rows: number[] = [];
  try {
    const appendResult = await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: `${DOCUMENTS_TAB}!A:AT`,
      valueInputOption: "RAW",
      insertDataOption: "INSERT_ROWS",
      requestBody: { values: documents.map(toAccountingDocumentRow) },
    });
    rows = appendedRows(appendResult.data.updates?.updatedRange || "");

    const readBack = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `${DOCUMENTS_TAB}!A${rows[0]}:AT${rows[1]}`,
    });
    const stored = (readBack.data.values || []).map((row) => parseAccountingDocument(row));
    assert.equal(stored.length, 2);
    assert.deepEqual(stored.map((row) => row.accountingKey), documents.map((row) => row.accountingKey));
    for (const document of stored) {
      assert.equal(document.grossAmount, 10_700);
      assert.equal(document.netCash, 10_400);
      assert.deepEqual(accountingDocumentIssues(document), []);
    }

    const submittedAt = new Date().toISOString();
    const closedAt = new Date().toISOString();
    const closed = stored.map((document) => ({
      ...document,
      submittedAt,
      reviewStatus: "CLOSED" as const,
      reviewedAt: closedAt,
      reviewedBy: "uat-accountant@magicdigital.test",
      updatedAt: closedAt,
    }));
    for (const document of closed) {
      assert.equal(accountingDocumentCanEnterStatus(document, "CLOSED", "accountant"), true);
      assert.equal(accountingDocumentCanEnterStatus(document, "CLOSED", "finance"), false);
    }

    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${DOCUMENTS_TAB}!A${rows[0]}:AT${rows[1]}`,
      valueInputOption: "RAW",
      requestBody: { values: closed.map(toAccountingDocumentRow) },
    });
    const closedReadBack = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `${DOCUMENTS_TAB}!A${rows[0]}:AT${rows[1]}`,
    });
    const persisted = (closedReadBack.data.values || []).map((row) => parseAccountingDocument(row));
    assert.ok(persisted.every((document) => document.reviewStatus === "CLOSED"));
    assert.ok(persisted.every((document) => document.reviewedBy === "uat-accountant@magicdigital.test"));

    console.log(JSON.stringify({
      ok: true,
      spreadsheetId,
      spreadsheetTitle: metadata.data.properties?.title,
      testedRows: rows,
      accountingKeys: documents.map((document) => document.accountingKey),
      checks: [
        "IN formula and complete-document gate",
        "OUT formula, input VAT identity, and complete-document gate",
        "missing WHT blocks READY_TO_SUBMIT",
        "finance cannot close",
        "accountant can close after submission and review",
        "write and read-back persistence",
      ],
      excluded: ["real Drive file upload", "Google Chat delivery", "OAuth production login"],
    }, null, 2));
  } finally {
    if (rows.length) {
      const keyCheck = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range: `${DOCUMENTS_TAB}!A${rows[0]}:A${rows[1]}`,
      });
      const actualKeys = (keyCheck.data.values || []).map((row) => row[0] || "");
      const expectedKeys = documents.map((document) => document.accountingKey);
      assert.deepEqual(actualKeys, expectedKeys, "ยกเลิกลบ: key ของแถว UAT ไม่ตรงกับที่เพิ่ม");

      await sheets.spreadsheets.batchUpdate({
        spreadsheetId,
        requestBody: {
          requests: [...rows].sort((a, b) => b - a).map((row) => ({
            deleteDimension: {
              range: {
                sheetId: documentSheet.sheetId,
                dimension: "ROWS",
                startIndex: row - 1,
                endIndex: row,
              },
            },
          })),
        },
      });
      console.log(`cleanup: deleted UAT rows ${rows.join(", ")}`);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
