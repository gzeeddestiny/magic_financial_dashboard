import { getDataHealth, getKpiData, getMonthlyTrends, getProjectProfitability } from "@/actions/dashboard";
import type { DateRange } from "@/lib/financial";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { DataHealthCard } from "@/components/dashboard/data-health";
import { RevenueExpenseTrend } from "@/components/charts/revenue-expense-trend";
import { ProjectRanking } from "@/components/charts/project-ranking";
import { formatCurrency } from "@/lib/format";
import { Banknote, CircleDollarSign, ClipboardCheck, FileWarning, Landmark, TrendingDown, TrendingUp } from "lucide-react";
import { getAccountingSummary } from "@/actions/accounting";

function change(current: number, previous: number) {
  return previous ? ((current - previous) / Math.abs(previous)) * 100 : null;
}

export default async function ExecutiveSummaryPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const sp = await searchParams;
  const range: DateRange | undefined = sp.from && sp.to ? { from: sp.from, to: sp.to } : undefined;
  const [kpi, trends, projects, health, accounting] = await Promise.all([
    getKpiData(range), getMonthlyTrends(range), getProjectProfitability(range), getDataHealth(), getAccountingSummary(),
  ]);
  const revenueChange = change(kpi.billedRevenue, kpi.comparisonRevenue);
  const profitChange = change(kpi.managementProfit, kpi.comparisonProfit);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Executive Summary</h1>
        <p className="mt-1 text-base text-muted-foreground">ภาพรวมเพื่อการบริหารจาก snapshot ข้อมูลเดียวกัน</p>
      </div>
      <DataHealthCard health={health} />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        <KpiCard title="Billed Revenue" value={`฿${formatCurrency(kpi.billedRevenue)}`} icon={<TrendingUp className="h-5 w-5" />} variant="profit" info="ยอดก่อน VAT จาก Income: เก็บเงินแล้ว, เปิดใบเสร็จแล้ว และรอเก็บเงิน" trend={revenueChange === null ? undefined : { value: revenueChange, isPositive: revenueChange >= 0 }} description="เทียบช่วงอ้างอิง" />
        <KpiCard title="Collected Revenue" value={`฿${formatCurrency(kpi.collectedRevenue)}`} icon={<Banknote className="h-5 w-5" />} variant="profit" info="ยอดก่อน VAT จาก Income เฉพาะเก็บเงินแล้วและเปิดใบเสร็จแล้ว" description="รายได้ที่รับรู้ว่าเก็บแล้ว" />
        <KpiCard title="Expenses" value={`฿${formatCurrency(kpi.totalExpenses)}`} icon={<TrendingDown className="h-5 w-5" />} variant="loss" info="รายจ่ายทุกแถวที่มีวันที่อยู่ในช่วง รวมรายการที่ยังไม่ระบุโปรเจกต์" description="ยอดที่บันทึกจริง" />
        <KpiCard title="Management Profit" value={`฿${formatCurrency(kpi.managementProfit)}`} icon={<CircleDollarSign className="h-5 w-5" />} variant={kpi.managementProfit >= 0 ? "profit" : "loss"} info="Billed Revenue ก่อน VAT ลบรายจ่ายที่บันทึกจริง ไม่ใช่งบการเงินตามมาตรฐานบัญชี" trend={profitChange === null ? undefined : { value: profitChange, isPositive: profitChange >= 0 }} description={`Margin ${kpi.profitMargin.toFixed(1)}%`} />
        <KpiCard title="Cash in Bank" value={`฿${formatCurrency(kpi.cashInBank)}`} icon={<Landmark className="h-5 w-5" />} variant={kpi.cashStale ? "warning" : "default"} info="ยอดตามวันที่ล่าสุดจริงใน Cash_Balance" description={`${kpi.cashAsOf || "ไม่พบวันที่"}${kpi.cashStale ? " · ข้อมูลเก่าเกิน 30 วัน" : ""}`} />
        <KpiCard title="Outstanding A/R" value={`฿${formatCurrency(kpi.outstandingAR)}`} icon={<FileWarning className="h-5 w-5" />} variant={kpi.outstandingAR > 0 ? "warning" : "profit"} info="ยอดรวม VAT ต่อ BL ลบ Income ยอดรวม VAT ที่อ้างเลข BL ตรงกัน" description="ไม่อ่านงวดจากหมายเหตุ" />
        {accounting && <KpiCard title="Accounting Health" value={`${accounting.missingDocuments + accounting.pendingWhtCertificates + accounting.overdueCompliance} งาน`} icon={<ClipboardCheck className="h-5 w-5" />} variant={accounting.overdueCompliance > 0 ? "loss" : accounting.missingDocuments + accounting.pendingWhtCertificates > 0 ? "warning" : "profit"} info="จำนวนเอกสารรับ/จ่ายขาด + ใบหักค้าง + รายการภาษีเกินกำหนด ไม่กระทบ Management KPI" description={`เอกสารขาด ${accounting.missingDocuments} · ใบหัก ${accounting.pendingWhtCertificates} · ภาษีเกิน ${accounting.overdueCompliance}`} />}
      </div>
      <RevenueExpenseTrend data={trends} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2"><ProjectRanking data={projects} variant="top" /><ProjectRanking data={projects} variant="bottom" /></div>
    </div>
  );
}
