import { google } from "googleapis";
import { getAuthClient } from "./auth";

const SPREADSHEET_ID = process.env.GOOGLE_SPREADSHEET_ID!;

function getSheetsClient() {
  return google.sheets({ version: "v4", auth: getAuthClient() });
}

export async function getSheetData(
  tabName: string,
  range?: string
): Promise<string[][]> {
  const sheets = getSheetsClient();
  const fullRange = range ? `${tabName}!${range}` : tabName;

  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: fullRange,
  });

  return (response.data.values as string[][]) || [];
}

export async function batchGet(
  ranges: string[]
): Promise<Record<string, string[][]>> {
  const sheets = getSheetsClient();

  const response = await sheets.spreadsheets.values.batchGet({
    spreadsheetId: SPREADSHEET_ID,
    ranges,
  });

  const result: Record<string, string[][]> = {};
  response.data.valueRanges?.forEach((vr, i) => {
    result[ranges[i]] = (vr.values as string[][]) || [];
  });
  return result;
}

export async function appendRow(
  tabName: string,
  values: (string | number | boolean)[]
): Promise<number | null> {
  const sheets = getSheetsClient();

  const response = await sheets.spreadsheets.values.append({
    spreadsheetId: SPREADSHEET_ID,
    range: tabName,
    valueInputOption: "USER_ENTERED",
    requestBody: {
      values: [values],
    },
  });
  const match = response.data.updates?.updatedRange?.match(/!(?:[A-Z]+)(\d+):/);
  return match ? Number(match[1]) : null;
}

function columnName(index: number) {
  let value = index;
  let name = "";
  while (value > 0) {
    value -= 1;
    name = String.fromCharCode(65 + (value % 26)) + name;
    value = Math.floor(value / 26);
  }
  return name;
}

export async function updateRow(
  tabName: string,
  rowNumber: number,
  values: (string | number | boolean)[],
): Promise<void> {
  if (!Number.isInteger(rowNumber) || rowNumber < 2 || values.length === 0) throw new Error("ตำแหน่งแถวไม่ถูกต้อง");
  const sheets = getSheetsClient();
  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: `${tabName}!A${rowNumber}:${columnName(values.length)}${rowNumber}`,
    valueInputOption: "RAW",
    requestBody: { values: [values] },
  });
}

export async function updateCell(
  tabName: string,
  range: string,
  value: string | number | boolean
): Promise<void> {
  const sheets = getSheetsClient();

  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: `${tabName}!${range}`,
    valueInputOption: "USER_ENTERED",
    requestBody: {
      values: [[value]],
    },
  });
}
