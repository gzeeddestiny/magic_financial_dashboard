import { z } from "zod";

export const EXPENSE_CATEGORIES = [
  "Media",
  "Payroll",
  "Office",
  "Travel",
  "Software",
  "Food",
  "Freelance",
  "Other",
] as const;

export const EXPENSE_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const MAX_EXPENSE_IMAGE_BYTES = 4 * 1024 * 1024;

export function isExpenseImageMimeType(value: string): boolean {
  return EXPENSE_IMAGE_MIME_TYPES.some((mimeType) => mimeType === value);
}

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export const expenseSchema = z.object({
  date: z.string().refine(isIsoDate, "วันที่ต้องเป็น YYYY-MM-DD และมีอยู่จริง"),
  projectName: z.string().trim().min(1, "กรุณาเลือกโปรเจกต์").max(200),
  category: z.enum(EXPENSE_CATEGORIES, "หมวดหมู่ไม่ถูกต้อง"),
  amount: z.number().finite().positive("จำนวนเงินต้องมากกว่า 0"),
  description: z.string().trim().max(500, "รายละเอียดต้องไม่เกิน 500 ตัวอักษร"),
});

export type ExpenseInput = z.infer<typeof expenseSchema>;

export function toExpenseRow(input: ExpenseInput, imageUrl = "") {
  return [
    input.date,
    input.projectName,
    input.category,
    input.amount,
    input.description,
    imageUrl,
  ] as const;
}
