import { google } from "googleapis";
import { getAuthClient } from "./auth";

const SPREADSHEET_ID = process.env.GOOGLE_SPREADSHEET_ID!;
const DEFAULT_READ_CACHE_TTL_MS = 60_000;

type SheetRows = string[][];
type SheetCacheEntry = {
  rows: SheetRows;
  expiresAt: number;
};
type GoogleApiError = {
  code?: number;
  status?: number;
  message?: string;
  response?: {
    status?: number;
    data?: {
      error?: {
        message?: string;
        status?: string;
      };
    };
  };
  errors?: Array<{
    message?: string;
    reason?: string;
  }>;
};

const readCache = new Map<string, SheetCacheEntry>();
const readInFlight = new Map<string, Promise<SheetRows>>();
const batchInFlight = new Map<string, Promise<Record<string, SheetRows>>>();
let cacheVersion = 0;

function getSheetsClient() {
  return google.sheets({ version: "v4", auth: getAuthClient() });
}

function getReadCacheTtlMs() {
  const raw = Number(process.env.SHEETS_READ_CACHE_TTL_MS);
  return Number.isFinite(raw) && raw >= 0 ? raw : DEFAULT_READ_CACHE_TTL_MS;
}

function getCacheKey(range: string) {
  return `${SPREADSHEET_ID}:${range}`;
}

function cloneRows(rows: SheetRows): SheetRows {
  return rows.map((row) => [...row]);
}

function cloneRecord(record: Record<string, SheetRows>): Record<string, SheetRows> {
  return Object.fromEntries(
    Object.entries(record).map(([range, rows]) => [range, cloneRows(rows)])
  );
}

function getCachedRows(range: string): SheetRows | null {
  const entry = readCache.get(getCacheKey(range));
  if (!entry || entry.expiresAt <= Date.now()) return null;
  return cloneRows(entry.rows);
}

function getStaleRows(range: string): SheetRows | null {
  const entry = readCache.get(getCacheKey(range));
  return entry ? cloneRows(entry.rows) : null;
}

function setCachedRows(range: string, rows: SheetRows, version: number) {
  if (version !== cacheVersion) return;
  readCache.set(getCacheKey(range), {
    rows: cloneRows(rows),
    expiresAt: Date.now() + getReadCacheTtlMs(),
  });
}

function normalizeRows(values: unknown): SheetRows {
  return Array.isArray(values) ? (values as SheetRows) : [];
}

function isQuotaError(error: unknown) {
  const err = error as GoogleApiError;
  const status = err.response?.status ?? err.code ?? err.status;
  const message = [
    err.message,
    err.response?.data?.error?.message,
    err.response?.data?.error?.status,
    ...(err.errors?.flatMap((e) => [e.message, e.reason]) ?? []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return (
    status === 429 ||
    message.includes("quota exceeded") ||
    message.includes("rate limit") ||
    message.includes("ratelimit")
  );
}

function clearSheetReadCache() {
  cacheVersion += 1;
  readCache.clear();
  readInFlight.clear();
  batchInFlight.clear();
}

async function fetchRangeRows(fullRange: string): Promise<SheetRows> {
  const sheets = getSheetsClient();
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: fullRange,
  });

  return normalizeRows(response.data.values);
}

async function getCachedOrFetchRange(
  fullRange: string,
  fetcher: () => Promise<SheetRows>
): Promise<SheetRows> {
  const cached = getCachedRows(fullRange);
  if (cached) return cached;

  const key = getCacheKey(fullRange);
  const pending = readInFlight.get(key);
  if (pending) return cloneRows(await pending);

  const version = cacheVersion;
  const promise = fetcher()
    .then((rows) => {
      setCachedRows(fullRange, rows, version);
      return rows;
    })
    .catch((error) => {
      const stale = isQuotaError(error) ? getStaleRows(fullRange) : null;
      if (stale) {
        console.warn(`[sheets] quota hit; serving stale cache for ${fullRange}`);
        return stale;
      }
      throw error;
    })
    .finally(() => {
      readInFlight.delete(key);
    });

  readInFlight.set(key, promise);
  return cloneRows(await promise);
}

export async function getSheetData(
  tabName: string,
  range?: string
): Promise<string[][]> {
  const fullRange = range ? `${tabName}!${range}` : tabName;
  return getCachedOrFetchRange(fullRange, () => fetchRangeRows(fullRange));
}

export async function batchGet(
  ranges: string[]
): Promise<Record<string, string[][]>> {
  const result: Record<string, SheetRows> = {};
  const missingRanges: string[] = [];
  const seenMissingRanges = new Set<string>();

  for (const range of ranges) {
    const cached = getCachedRows(range);
    if (cached) {
      result[range] = cached;
    } else if (!seenMissingRanges.has(range)) {
      seenMissingRanges.add(range);
      missingRanges.push(range);
    }
  }

  if (missingRanges.length === 0) return result;

  const batchKey = `${SPREADSHEET_ID}:${missingRanges.join("\u001f")}`;
  const pendingBatch = batchInFlight.get(batchKey);
  if (pendingBatch) {
    return { ...result, ...cloneRecord(await pendingBatch) };
  }

  const version = cacheVersion;
  const promise = fetchBatchRanges(missingRanges, version).finally(() => {
    batchInFlight.delete(batchKey);
  });

  batchInFlight.set(batchKey, promise);
  return { ...result, ...cloneRecord(await promise) };
}

async function fetchBatchRanges(
  ranges: string[],
  version: number
): Promise<Record<string, SheetRows>> {
  const sheets = getSheetsClient();

  try {
    const response = await sheets.spreadsheets.values.batchGet({
      spreadsheetId: SPREADSHEET_ID,
      ranges,
    });

    const result: Record<string, SheetRows> = {};
    const valueRanges = response.data.valueRanges || [];

    ranges.forEach((range, i) => {
      const rows = normalizeRows(valueRanges[i]?.values);
      result[range] = rows;
      setCachedRows(range, rows, version);
    });

    return result;
  } catch (err) {
    console.error("[sheets] batchGet failed:", err);
    if (isQuotaError(err)) {
      const staleResult: Record<string, SheetRows> = {};
      for (const range of ranges) {
        const stale = getStaleRows(range);
        if (!stale) throw err;
        staleResult[range] = stale;
      }
      console.warn("[sheets] quota hit; serving stale batch cache");
      return staleResult;
    }

    const result: Record<string, SheetRows> = {};
    for (const range of ranges) {
      try {
        result[range] = await getCachedOrFetchRange(range, () => fetchRangeRows(range));
      } catch (innerErr) {
        console.error(`[sheets] get(${range}) failed:`, innerErr);
        result[range] = [];
      }
    }
    return result;
  }
}

export async function appendRow(
  tabName: string,
  values: (string | number | boolean)[]
): Promise<void> {
  const sheets = getSheetsClient();

  await sheets.spreadsheets.values.append({
    spreadsheetId: SPREADSHEET_ID,
    range: tabName,
    valueInputOption: "USER_ENTERED",
    requestBody: {
      values: [values],
    },
  });
  clearSheetReadCache();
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
  clearSheetReadCache();
}

export async function updateRow(
  tabName: string,
  range: string,
  values: (string | number | boolean)[]
): Promise<void> {
  const sheets = getSheetsClient();

  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: `${tabName}!${range}`,
    valueInputOption: "USER_ENTERED",
    requestBody: {
      values: [values],
    },
  });
  clearSheetReadCache();
}

/** Clear a tab and write all rows (header + data) */
export async function writeSheet(
  tabName: string,
  values: (string | number | boolean)[][]
): Promise<void> {
  const sheets = getSheetsClient();

  // Clear existing data
  await sheets.spreadsheets.values.clear({
    spreadsheetId: SPREADSHEET_ID,
    range: tabName,
  });

  // Write all rows
  if (values.length > 0) {
    await sheets.spreadsheets.values.update({
      spreadsheetId: SPREADSHEET_ID,
      range: `${tabName}!A1`,
      valueInputOption: "USER_ENTERED",
      requestBody: {
        values,
      },
    });
  }
  clearSheetReadCache();
}
