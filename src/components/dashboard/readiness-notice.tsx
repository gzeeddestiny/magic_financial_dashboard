import type { IntegrationReadiness } from "@/types";
import { cn } from "@/lib/utils";

export function ReadinessNotice({ title, readiness }: { title: string; readiness: IntegrationReadiness }) {
  return <div className={cn("rounded-lg border px-4 py-3 text-sm", readiness.status === "READY" && "border-green-500/25 bg-green-500/5 text-green-700", readiness.status === "DEGRADED" && "border-amber-500/25 bg-amber-500/5 text-amber-700", readiness.status === "DISABLED" && "border-slate-500/25 bg-slate-500/5 text-slate-700")}>
    <span className="font-semibold">{title}: {readiness.status}</span>
    <span className="ml-2">{readiness.message}</span>
    {readiness.missing.length > 0 && <p className="mt-1 text-xs opacity-80">ต้องตั้งค่า: {readiness.missing.join(", ")}</p>}
  </div>;
}
