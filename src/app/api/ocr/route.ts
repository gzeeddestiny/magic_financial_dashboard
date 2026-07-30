import { NextRequest, NextResponse } from "next/server";
import { extractSlipData } from "@/lib/ai/ocr";
import { requireUser } from "@/lib/auth";
import { isExpenseImageMimeType, MAX_EXPENSE_IMAGE_BYTES } from "@/lib/expenses";
import { buildSystemReadiness, readinessAvailable } from "@/lib/readiness";

export async function POST(request: NextRequest) {
  try {
    await requireUser();
    const readiness = buildSystemReadiness().expenseOcr;
    if (!readinessAvailable(readiness)) return NextResponse.json({ error: readiness.message, missing: readiness.missing }, { status: 503 });
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { error: "ไม่พบไฟล์รูปภาพ" },
        { status: 400 }
      );
    }
    if (!isExpenseImageMimeType(file.type) || file.size === 0 || file.size > MAX_EXPENSE_IMAGE_BYTES) {
      return NextResponse.json({ error: "ไฟล์ต้องเป็น JPG, PNG หรือ WEBP และไม่เกิน 4 MB" }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const base64 = Buffer.from(bytes).toString("base64");

    const result = await extractSlipData(base64, file.type);

    return NextResponse.json(result);
  } catch (error) {
    console.error("OCR Error:", error);
    if (error instanceof Error && error.message === "Unauthorized") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json(
      { error: "ไม่สามารถอ่านข้อมูลจากสลิปได้" },
      { status: 500 }
    );
  }
}
