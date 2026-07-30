import { requireAccountingViewer } from "@/lib/auth";
import { downloadAccountingDocument } from "@/lib/google/drive";
import { buildSystemReadiness, readinessAvailable } from "@/lib/readiness";

export async function GET(_request: Request, context: RouteContext<"/api/accounting/files/[fileId]">) {
  try {
    await requireAccountingViewer();
    const readiness = buildSystemReadiness().accountingDocuments;
    if (!readinessAvailable(readiness)) {
      return Response.json({ error: readiness.message, missing: readiness.missing }, { status: 503 });
    }
    const { fileId } = await context.params;
    const file = await downloadAccountingDocument(fileId);
    const name = file.fileName.replaceAll(/[\r\n"]/g, "_");
    return new Response(new Uint8Array(file.buffer), {
      headers: {
        "Content-Type": file.mimeType,
        "Content-Disposition": `inline; filename="${name}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "ไม่สามารถเปิดเอกสารได้";
    const status = message === "Unauthorized" ? 401 : message.startsWith("Forbidden") ? 403 : 404;
    return Response.json({ error: message }, { status });
  }
}
