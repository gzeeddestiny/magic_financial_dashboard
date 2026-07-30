import { getArAging, getArInstallments, getCashFlowKpis, getDataHealth, getNetCashOutlook, getRevenueRecognitionData } from "@/actions/dashboard";
import type { DateRange } from "@/lib/financial";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { DataHealthCard } from "@/components/dashboard/data-health";
import { ArAgingChart } from "@/components/charts/ar-aging";
import { NetCashOutlookChart } from "@/components/charts/net-cash-outlook";
import { RevenueRecognitionChart } from "@/components/charts/revenue-recognition";
import { RevenueRecognitionBreakdownTable } from "@/components/charts/revenue-recognition-breakdown";
import { ArInstallmentTable } from "@/components/dashboard/ar-installment-table";
import { formatCurrency } from "@/lib/format";
import { Clock, FileWarning, Flame, Landmark } from "lucide-react";
import { buildSystemReadiness } from "@/lib/readiness";
import { ReadinessNotice } from "@/components/dashboard/readiness-notice";

export default async function CashFlowPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const sp = await searchParams;
  const range: DateRange | undefined = sp.from && sp.to ? { from: sp.from, to: sp.to } : undefined;
  const readiness = buildSystemReadiness();
  const [kpis, arAging, netCashOutlook, receivables, health, revenueRecognition] = await Promise.all([
    getCashFlowKpis(), getArAging(), getNetCashOutlook(), getArInstallments(), getDataHealth(), getRevenueRecognitionData(range),
  ]);
  return (
    <div className="space-y-8">
      <div><h1 className="text-3xl font-bold tracking-tight">Cash Flow & Financial Health</h1><p className="mt-1 text-base text-muted-foreground">สภาพคล่องตามข้อมูลจริงและลูกหนี้ตามเลข BL</p></div>
      <DataHealthCard health={health} />
      <ReadinessNotice title="ระบบแจ้งเตือน" readiness={readiness.manualReminder} />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard title="Cash in Bank" value={`฿${formatCurrency(kpis.cashInBank)}`} icon={<Landmark className="h-5 w-5" />} variant={kpis.cashStale ? "warning" : "default"} info="เลือกแถวที่มีวันที่ล่าสุดจริง" description={`${kpis.cashAsOf || "ไม่มีวันที่"}${kpis.cashStale ? " · stale" : ""}`} />
        <KpiCard title="Cash Runway" value={`${kpis.cashRunway.toFixed(1)} เดือน`} icon={<Clock className="h-5 w-5" />} variant={kpis.cashRunway >= 6 ? "profit" : kpis.cashRunway >= 3 ? "warning" : "loss"} info="Cash หาร burn rate เฉลี่ยสามเดือนล่าสุดที่มีข้อมูล" />
        <KpiCard title="Monthly Burn Rate" value={`฿${formatCurrency(Math.round(kpis.monthlyBurnRate))}`} icon={<Flame className="h-5 w-5" />} variant="warning" info="รายจ่ายเฉลี่ยจากสามเดือนล่าสุดที่มีข้อมูล" />
        <KpiCard title="Outstanding A/R" value={`฿${formatCurrency(kpis.outstandingAR)}`} icon={<FileWarning className="h-5 w-5" />} variant={kpis.outstandingAR > 0 ? "warning" : "profit"} info="BL gross ลบ collected gross ที่อ้างเลข BL ตรงกัน" />
      </div>
      <ArAgingChart data={arAging} />
      <RevenueRecognitionChart data={revenueRecognition.points} />
      <RevenueRecognitionBreakdownTable data={revenueRecognition.breakdown} />
      <NetCashOutlookChart data={netCashOutlook} />
      <ArInstallmentTable data={receivables} reminderReadiness={readiness.manualReminder} />
    </div>
  );
}
