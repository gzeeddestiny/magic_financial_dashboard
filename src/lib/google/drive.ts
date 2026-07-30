import { google } from "googleapis";
import { Readable } from "stream";
import { getAuthClient } from "./auth";

const ACCOUNTING_ROOT_FOLDER_ID = process.env.GOOGLE_ACCOUNTING_DRIVE_FOLDER_ID!;

export interface UploadedDriveFile {
  fileId: string;
  url: string;
}

export interface DownloadedDriveFile {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
}

function getDriveClient() {
  return google.drive({ version: "v3", auth: getAuthClient() });
}

async function findOrCreateFolder(
  parentId: string,
  folderName: string
): Promise<string> {
  const drive = getDriveClient();

  const search = await drive.files.list({
    q: `'${parentId}' in parents and name='${folderName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
    fields: "files(id)",
  });

  if (search.data.files && search.data.files.length > 0) {
    return search.data.files[0].id!;
  }

  const created = await drive.files.create({
    requestBody: {
      name: folderName,
      mimeType: "application/vnd.google-apps.folder",
      parents: [parentId],
    },
    fields: "id",
  });

  return created.data.id!;
}

function safeSegment(value: string) {
  return value.replaceAll(/[\\/:*?"<>|]/g, "-").trim().slice(0, 100) || "Unsorted";
}

async function isInsideAccountingRoot(fileId: string) {
  if (!ACCOUNTING_ROOT_FOLDER_ID) return false;
  const drive = getDriveClient();
  let current = fileId;
  for (let depth = 0; depth < 12; depth += 1) {
    if (current === ACCOUNTING_ROOT_FOLDER_ID) return true;
    const response = await drive.files.get({ fileId: current, fields: "parents,trashed" });
    if (response.data.trashed) return false;
    const parent = response.data.parents?.[0];
    if (!parent) return false;
    current = parent;
  }
  return false;
}

export async function uploadAccountingDocument(
  fileBuffer: Buffer,
  mimeType: string,
  fileName: string,
  folders: string[],
): Promise<UploadedDriveFile> {
  if (!ACCOUNTING_ROOT_FOLDER_ID) throw new Error("ยังไม่ได้ตั้งค่า GOOGLE_ACCOUNTING_DRIVE_FOLDER_ID");
  let parentId = ACCOUNTING_ROOT_FOLDER_ID;
  for (const folder of folders) parentId = await findOrCreateFolder(parentId, safeSegment(folder));

  const stream = new Readable();
  stream.push(fileBuffer);
  stream.push(null);
  const uploaded = await getDriveClient().files.create({
    requestBody: { name: safeSegment(fileName), parents: [parentId] },
    media: { mimeType, body: stream },
    fields: "id",
  });
  if (!uploaded.data.id) throw new Error("Google Drive อัปโหลดไฟล์แล้วแต่ไม่คืน file ID");
  return { fileId: uploaded.data.id, url: `/api/accounting/files/${uploaded.data.id}` };
}

export async function uploadSlipImage(
  fileBuffer: Buffer,
  mimeType: string,
  fileName: string,
  date: Date,
  accountingKey: string,
): Promise<UploadedDriveFile> {
  const yyyy = date.getUTCFullYear().toString();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  return uploadAccountingDocument(fileBuffer, mimeType, fileName, ["Accounting", yyyy, mm, "OUT", accountingKey]);
}

export async function deleteDriveFile(fileId: string): Promise<void> {
  await getDriveClient().files.delete({ fileId });
}

export async function downloadAccountingDocument(fileId: string): Promise<DownloadedDriveFile> {
  if (!/^[A-Za-z0-9_-]{10,200}$/.test(fileId) || !(await isInsideAccountingRoot(fileId))) {
    throw new Error("ไม่พบเอกสารใน Accounting Drive");
  }
  const drive = getDriveClient();
  const metadata = await drive.files.get({ fileId, fields: "name,mimeType,trashed" });
  if (metadata.data.trashed) throw new Error("ไฟล์ถูกลบแล้ว");
  const response = await drive.files.get({ fileId, alt: "media" }, { responseType: "arraybuffer" });
  return {
    buffer: Buffer.from(response.data as ArrayBuffer),
    mimeType: metadata.data.mimeType || "application/octet-stream",
    fileName: metadata.data.name || "document",
  };
}

export async function inspectDriveRoot(folderId = ACCOUNTING_ROOT_FOLDER_ID) {
  if (!folderId) throw new Error("ยังไม่ได้ตั้งค่า GOOGLE_ACCOUNTING_DRIVE_FOLDER_ID");
  const response = await getDriveClient().files.get({
    fileId: folderId,
    fields: "id,mimeType,capabilities(canAddChildren),permissions(type,role,emailAddress)",
  });
  const permissions = response.data.permissions || [];
  return {
    isFolder: response.data.mimeType === "application/vnd.google-apps.folder",
    canAddChildren: response.data.capabilities?.canAddChildren === true,
    publiclyShared: permissions.some((permission) => permission.type === "anyone"),
    memberEmails: permissions.map((permission) => permission.emailAddress?.toLowerCase()).filter((email): email is string => Boolean(email)),
  };
}
