import { UploadForm } from "@/components/expenses/upload-form";
import { getSheetData } from "@/lib/google/sheets";
import { buildSystemReadiness } from "@/lib/readiness";
import { ReadinessNotice } from "@/components/dashboard/readiness-notice";

export default async function ExpenseUploadPage() {
  const data = await getSheetData("Project_Master", "A2:D");
  const readiness = buildSystemReadiness();
  const projects = ["ส่วนกลาง", ...new Set(data.map((row) => row[0]).filter(Boolean))].sort();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">อัปโหลดรายจ่าย</h2>
        <p className="text-muted-foreground">
          อัปโหลดสลิปเพื่อให้ AI อ่านข้อมูลอัตโนมัติ หรือกรอกข้อมูลด้วยตนเอง
        </p>
      </div>
      <div className="grid gap-2">
        <ReadinessNotice title="รูปสลิป" readiness={readiness.expenseImage} />
        <ReadinessNotice title="OCR" readiness={readiness.expenseOcr} />
      </div>
      <UploadForm projects={projects} readiness={readiness} />
    </div>
  );
}
