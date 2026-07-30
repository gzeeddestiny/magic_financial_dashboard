import type { DataHealth } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function DataHealthCard({ health }: { health: DataHealth }) {
  const dates = Object.entries(health.sourceAsOf).map(([source, date]) => `${source}: ${date || "ไม่มีวันที่"}`);
  return (
    <Card className="glass-card">
      <CardContent className="flex flex-col gap-3 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <span className={cn("rounded-full px-3 py-1 text-sm font-bold", health.status === "PASS" && "bg-green-500/15 text-green-700", health.status === "WARN" && "bg-amber-500/15 text-amber-700", health.status === "FAIL" && "bg-red-500/15 text-red-700")}>{health.status}</span>
          <div><p className="font-semibold">Data Health</p><p className="text-sm text-muted-foreground">พบ {health.issues.length} ประเด็น · ดึงข้อมูล {new Date(health.fetchedAt).toLocaleString("th-TH")}</p></div>
        </div>
        <p className="text-xs text-muted-foreground">{dates.join(" · ")}</p>
      </CardContent>
    </Card>
  );
}
