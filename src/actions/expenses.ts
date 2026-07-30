"use server";

import { appendRow, getSheetData } from "@/lib/google/sheets";
import { deleteDriveFile, uploadSlipImage, type UploadedDriveFile } from "@/lib/google/drive";
import {
  expenseSchema,
  isExpenseImageMimeType,
  MAX_EXPENSE_IMAGE_BYTES,
  toExpenseRow,
} from "@/lib/expenses";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { EXPENSE_CENTRAL_PROJECT } from "@/lib/financial";
import { buildSystemReadiness, expenseAttachmentBlockReason } from "@/lib/readiness";
import { newExpenseId } from "@/lib/accounting";
import { appendAccountingActivity, defaultOutgoingAccountingDocument, saveAccountingDocument } from "@/lib/accounting-data";

interface SubmitExpenseInput {
  date: string;
  projectName: string;
  category: string;
  amount: number;
  description: string;
  vendorName: string;
  imageBase64?: string;
  imageMimeType?: string;
  imageFileName?: string;
}

export async function submitExpense(input: SubmitExpenseInput) {
  const session = await requireUser();
  const expense = expenseSchema.parse(input);
  const vendorName = input.vendorName.trim();
  if (!vendorName || vendorName.length > 200) throw new Error("กรุณาระบุชื่อผู้ขายไม่เกิน 200 ตัวอักษร");
  const expenseId = newExpenseId(expense.date);
  const projects = await getSheetData("Project_Master", "A2:D");
  const validProject = projects.some(
    (row) => row[0]?.trim() === expense.projectName,
  ) || expense.projectName === EXPENSE_CENTRAL_PROJECT;

  if (!validProject) {
    throw new Error("โปรเจกต์ไม่อยู่ใน Project_Master");
  }

  let imageUrl = "";
  let uploadedFile: UploadedDriveFile | null = null;
  const imageFieldCount = [
    input.imageBase64,
    input.imageMimeType,
    input.imageFileName,
  ].filter(Boolean).length;

  if (imageFieldCount > 0 && imageFieldCount < 3) {
    throw new Error("ข้อมูลไฟล์รูปไม่ครบ");
  }

  if (input.imageBase64 && input.imageMimeType && input.imageFileName) {
    const imageReadiness = buildSystemReadiness().expenseImage;
    const blocked = expenseAttachmentBlockReason(true, imageReadiness);
    if (blocked) throw new Error(blocked);
    if (!isExpenseImageMimeType(input.imageMimeType)) {
      throw new Error("รองรับเฉพาะไฟล์ JPG, PNG และ WEBP");
    }
    if (
      input.imageBase64.length % 4 !== 0 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(input.imageBase64)
    ) {
      throw new Error("ข้อมูลไฟล์รูปไม่ถูกต้อง");
    }
    const buffer = Buffer.from(input.imageBase64, "base64");
    if (buffer.length === 0 || buffer.length > MAX_EXPENSE_IMAGE_BYTES) {
      throw new Error("ไฟล์รูปต้องมีขนาดไม่เกิน 4 MB");
    }
    uploadedFile = await uploadSlipImage(
      buffer,
      input.imageMimeType,
      input.imageFileName,
      new Date(`${expense.date}T00:00:00.000Z`),
      `OUT-${expenseId}`,
    );
    imageUrl = uploadedFile.url;
  }

  let expenseRow: number | null = null;
  try {
    expenseRow = await appendRow("Expenses!A:G", [...toExpenseRow(expense, imageUrl), expenseId]);
  } catch (error) {
    if (uploadedFile) {
      try {
        await deleteDriveFile(uploadedFile.fileId);
      } catch (rollbackError) {
        console.error("Expense Drive rollback failed:", rollbackError);
      }
    }
    throw error;
  }

  let warning = "";
  try {
    const source = [...toExpenseRow(expense, imageUrl)].map(String);
    const email = session.user?.email?.toLowerCase() || "";
    const control = { ...defaultOutgoingAccountingDocument(expenseRow || 0, source, expenseId, email), counterpartyName: vendorName };
    await saveAccountingDocument(control);
    await appendAccountingActivity({ entityType: "DOCUMENT", entityId: control.accountingKey, action: "SUBMIT", fromStatus: "", toStatus: control.reviewStatus, actorEmail: email, note: "ส่งรายจ่ายผ่าน Dashboard" });
  } catch (error) {
    console.error("Expense saved but accounting control creation failed:", error);
    warning = "บันทึกรายจ่ายแล้ว แต่ยังสร้าง Accounting Control ไม่สำเร็จ ระบบจะแสดงเป็นเอกสารขาดเพื่อให้ Finance ตรวจ";
  }

  revalidatePath("/executive");
  revalidatePath("/projects");
  revalidatePath("/cashflow");
  revalidatePath("/expenses");
  revalidatePath("/accounting");

  return { success: true, imageUrl, expenseId, warning };
}
