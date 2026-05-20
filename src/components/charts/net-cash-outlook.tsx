"use client";

import { useState } from "react";
import {
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  ComposedChart,
  Legend,
  type MouseHandlerDataParam,
} from "recharts";
import { X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/format";
import type { NetCashOutlook } from "@/types";

interface ChartTooltipProps {
  active?: boolean;
  label?: string;
  payload?: Array<{
    payload?: NetCashOutlook;
  }>;
  disabled?: boolean;
}

function formatDate(dateISO: string): string {
  return new Intl.DateTimeFormat("th-TH", {
    day: "2-digit",
    month: "short",
    year: "2-digit",
  }).format(new Date(dateISO));
}

function Money({ value, tone = "default" }: { value: number; tone?: "default" | "blue" | "orange" | "net" }) {
  const color =
    tone === "blue"
      ? "text-blue-700"
      : tone === "orange"
        ? "text-orange-700"
        : tone === "net" && value < 0
          ? "text-red-700"
          : tone === "net"
            ? "text-emerald-700"
            : "text-foreground";

  return (
    <span className={`whitespace-nowrap text-xs font-semibold tabular-nums ${color}`}>
      {tone === "net" && value > 0 ? "+" : ""}
      {value < 0 ? "-" : ""}฿{formatCurrency(Math.abs(Math.round(value)))}
    </span>
  );
}

function NetCashTooltipContent({
  label,
  point,
  pinned = false,
  onClose,
}: {
  label: string;
  point: NetCashOutlook;
  pinned?: boolean;
  onClose?: () => void;
}) {
  const projectListHeight = pinned ? "max-h-[min(320px,42vh)]" : "max-h-[240px]";

  return (
    <div className="max-w-[460px] rounded-xl border border-border bg-popover/95 px-4 py-3 shadow-xl backdrop-blur-sm">
      <div className="mb-2 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground">{label}</p>
          {pinned && (
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              คลิกปิดเมื่อดูเสร็จ
            </p>
          )}
        </div>
        {pinned && onClose && (
          <button
            type="button"
            aria-label="ปิดรายละเอียด"
            onClick={onClose}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-8">
          <span className="text-xs text-muted-foreground">Expected inflow</span>
          <Money value={point.inflow} tone="blue" />
        </div>
        <div className="flex items-center justify-between gap-8">
          <span className="text-xs text-muted-foreground">Fixed cost</span>
          <Money value={point.fixedCost} tone="orange" />
        </div>
        <div className="flex items-center justify-between gap-8">
          <span className="text-xs text-muted-foreground">Net outlook</span>
          <Money value={point.net} tone="net" />
        </div>
      </div>

      <div className="mt-3 grid gap-3 border-t border-border pt-2">
        <section>
          <div className="mb-1.5 flex items-center justify-between gap-4">
            <span className="text-xs font-semibold text-foreground">Pending projects</span>
            <span className="text-xs tabular-nums text-muted-foreground">{point.inflowItems.length}</span>
          </div>
          {point.inflowItems.length === 0 ? (
            <p className="text-xs text-muted-foreground">No expected project inflow.</p>
          ) : (
            <div className={`${projectListHeight} space-y-1.5 overflow-y-auto overscroll-contain pr-1`}>
              {point.inflowItems.map((item) => (
                <div
                  key={`${item.blNumber}-${item.installmentNo}`}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 rounded-md bg-blue-500/5 px-2 py-1.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs leading-snug text-foreground">{item.projectName}</p>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                      {item.blNumber} · งวด {item.installmentNo}/{item.totalInstallments} · {formatDate(item.dueDateISO)}
                    </p>
                  </div>
                  <Money value={item.amount} tone="blue" />
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <div className="mb-1.5 flex items-center justify-between gap-4">
            <span className="text-xs font-semibold text-foreground">Fixed cost items</span>
            <span className="text-xs tabular-nums text-muted-foreground">{point.fixedCostItems.length}</span>
          </div>
          {point.fixedCostItems.length === 0 ? (
            <p className="text-xs text-muted-foreground">No fixed cost in this month.</p>
          ) : (
            <div className="max-h-[160px] space-y-1.5 overflow-y-auto overscroll-contain pr-1">
              {point.fixedCostItems.map((item, index) => (
                <div
                  key={`${item.category}-${index}`}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 rounded-md bg-orange-500/5 px-2 py-1.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs leading-snug text-foreground">{item.category}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {item.recurring ? "Recurring" : "Month-specific"}
                    </p>
                  </div>
                  <Money value={item.amount} tone="orange" />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function ChartTooltip({ active, payload, label, disabled }: ChartTooltipProps) {
  if (disabled || !active || !payload?.length) return null;

  const point = payload[0]?.payload;
  if (!point) return null;

  return <NetCashTooltipContent label={label || point.month} point={point} />;
}

export function NetCashOutlookChart({ data }: { data: NetCashOutlook[] }) {
  const [pinnedPoint, setPinnedPoint] = useState<NetCashOutlook | null>(null);
  const totalInflow = data.reduce((s, d) => s + d.inflow, 0);
  const totalFixed = data.reduce((s, d) => s + d.fixedCost, 0);
  const totalNet = totalInflow - totalFixed;

  const handleChartClick = (state: MouseHandlerDataParam) => {
    const index = Number(state.activeTooltipIndex);
    if (!Number.isInteger(index) || index < 0 || index >= data.length) return;
    setPinnedPoint(data[index]);
  };

  return (
    <Card className="glass-card relative z-10 overflow-visible">
      <CardHeader className="pb-2">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <CardTitle className="text-lg">Net Cash Outlook</CardTitle>
            <p className="text-sm text-muted-foreground mt-0.5">
              รายรับที่คาดในอนาคต vs Fixed Cost — 6 เดือนข้างหน้า
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-500/10 px-2.5 py-1 text-xs font-semibold text-blue-700">
              รับ ฿{(totalInflow / 1000).toFixed(0)}K
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500/10 px-2.5 py-1 text-xs font-semibold text-orange-700">
              Fixed ฿{(totalFixed / 1000).toFixed(0)}K
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                totalNet >= 0
                  ? "bg-green-500/10 text-green-700"
                  : "bg-red-500/10 text-red-700"
              }`}
            >
              สุทธิ {totalNet < 0 ? "-" : ""}฿{(Math.abs(totalNet) / 1000).toFixed(0)}K
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="relative overflow-visible">
        <div className="h-[320px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={data}
              margin={{ top: 5, right: 10, left: 0, bottom: 5 }}
              onClick={handleChartClick}
            >
              <defs>
                <linearGradient id="grad-inflow" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.9} />
                  <stop offset="100%" stopColor="#3b82f6" stopOpacity={0.6} />
                </linearGradient>
              </defs>

              <CartesianGrid
                strokeDasharray="3 3"
                stroke="currentColor"
                className="text-border"
                opacity={0.3}
              />

              <XAxis
                dataKey="month"
                tick={{ fontSize: 12, fill: "currentColor" }}
                className="text-muted-foreground"
                tickLine={false}
                axisLine={false}
              />

              <YAxis
                tick={{ fontSize: 12, fill: "currentColor" }}
                className="text-muted-foreground"
                tickFormatter={(v) => (v === 0 ? "0" : `${(Math.abs(v) / 1000).toFixed(0)}K`)}
                tickLine={false}
                axisLine={false}
                width={50}
              />

              <Tooltip
                allowEscapeViewBox={{ x: true, y: true }}
                content={<ChartTooltip disabled={Boolean(pinnedPoint)} />}
                wrapperStyle={{ zIndex: 1000, pointerEvents: "auto" }}
              />

              <Legend
                formatter={(value) => (
                  <span className="text-xs text-muted-foreground">{value}</span>
                )}
              />

              <ReferenceLine
                y={0}
                stroke="currentColor"
                className="text-border"
                strokeDasharray="2 2"
              />

              <Bar
                dataKey="inflow"
                name="รายรับที่คาด"
                fill="url(#grad-inflow)"
                stroke="#3b82f6"
                strokeWidth={1}
                radius={[6, 6, 0, 0]}
                barSize={34}
              />

              <Line
                type="monotone"
                dataKey="fixedCost"
                name="Fixed Cost"
                stroke="#f97316"
                strokeWidth={2.5}
                dot={{ r: 4, fill: "#f97316", strokeWidth: 0 }}
                activeDot={{ r: 6, strokeWidth: 2, stroke: "#fff" }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {pinnedPoint && (
          <div className="absolute right-4 top-4 z-[1100] w-[min(460px,calc(100%-2rem))]">
            <NetCashTooltipContent
              label={pinnedPoint.month}
              point={pinnedPoint}
              pinned
              onClose={() => setPinnedPoint(null)}
            />
          </div>
        )}

        <p className="mt-3 text-xs text-muted-foreground/60">
          รายรับ = project ที่ยังไม่ได้รับ (Pending) ตามวันครบกำหนด โดยนับซ้ำชื่อเดียวกันในเดือนเดียวกันครั้งเดียว · Fixed Cost = ค่าใช้จ่ายคงที่จาก Google Sheet แท็บ Fixed_Costs
        </p>
      </CardContent>
    </Card>
  );
}
