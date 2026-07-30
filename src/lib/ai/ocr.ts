import { generateObject } from "ai";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { z } from "zod";

const DEFAULT_OPENROUTER_MODEL = "google/gemini-2.5-flash";

const ocrSchema = z.object({
  date: z
    .string()
    .describe("Transaction date in YYYY-MM-DD format"),
  amount: z
    .number()
    .describe("Transaction amount in Thai Baht"),
  category: z
    .string()
    .describe(
      "Expense category: Media, Payroll, Office, Travel, Software, Food, Freelance, Other"
    ),
  description: z
    .string()
    .describe("Brief description of the expense in Thai"),
});

export type OcrOutput = z.infer<typeof ocrSchema>;

export async function extractSlipData(
  imageBase64: string,
  mimeType: string
): Promise<OcrOutput> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) throw new Error("ยังไม่ได้ตั้งค่า OPENROUTER_API_KEY");
  const openrouter = createOpenRouter({ apiKey });
  const { object } = await generateObject({
    model: openrouter(process.env.OPENROUTER_MODEL?.trim() || DEFAULT_OPENROUTER_MODEL),
    schema: ocrSchema,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            image: imageBase64,
            mediaType: mimeType as "image/png" | "image/jpeg" | "image/webp" | "image/gif",
          },
          {
            type: "text",
            text: `วิเคราะห์สลิปการเงินนี้และสกัดข้อมูลออกมา:
- วันที่ทำรายการ (format: YYYY-MM-DD)
- จำนวนเงิน (ตัวเลข ไม่ต้องมีสกุลเงิน)
- หมวดหมู่ (เลือกจาก: Media, Payroll, Office, Travel, Software, Food, Freelance, Other)
- รายละเอียดสั้นๆ เป็นภาษาไทย

ถ้าอ่านไม่ได้ให้ใช้ค่าเริ่มต้นที่เหมาะสม`,
          },
        ],
      },
    ],
  });

  return object;
}
