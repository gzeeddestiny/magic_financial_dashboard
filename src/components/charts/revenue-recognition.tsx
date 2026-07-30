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
  ComposedChart,
  Legend,
  type MouseHandlerDataParam,
} from "recharts";
import { X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/format";
import type { RevenueRecognitionPoint } from "@/types";

interface ChartTooltipProps {
  active?: boolean;
  label?: string;
  payload?: Array<{
    payload?: RevenueRecognitionPoint;
  }>;
  disabled?: boolean;
}

function RevenueRecognitionTooltipContent({
  label,
  point,
  pinned = false,
  onClose,
}: {
  label: string;
  point: RevenueRecognitionPoint;
  pinned?: boolean;
  onClose?: () => void;
}) {
  const recognizedRevenue = point.recognizedRevenue;
  const fixedCost = point.fixedCost;
  const netAfterFixedCost = point.netAfterFixedCost;
  const projectCount = point.projectCount;
  const projects = point.projects;
  const netTone = netAfterFixedCost >= 0 ? "text-emerald-700" : "text-red-700";

  const projectListHeight = pinned ? "max-h-[min(320px,42vh)]" : "max-h-[240px]";

  return (
    <div className="max-w-[420px] rounded-xl border border-border bg-popover/95 px-4 py-3 shadow-xl backdrop-blur-sm">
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
          <span className="text-xs text-muted-foreground">Recognized revenue</span>
          <span className="text-sm font-semibold tabular-nums text-purple-700">
            ฿{formatCurrency(recognizedRevenue)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-8">
          <span className="text-xs text-muted-foreground">Fixed cost</span>
          <span className="text-sm font-semibold tabular-nums text-orange-700">
            ฿{formatCurrency(fixedCost)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-8">
          <span className="text-xs text-muted-foreground">Net after fixed cost</span>
          <span className={`text-sm font-semibold tabular-nums ${netTone}`}>
            {netAfterFixedCost < 0 ? "-" : "+"}฿{formatCurrency(Math.abs(netAfterFixedCost))}
          </span>
        </div>
        <div className="flex items-center justify-between gap-8">
          <span className="text-xs text-muted-foreground">Always-on projects</span>
          <span className="text-sm font-semibold tabular-nums text-muted-foreground">
            {projectCount}
          </span>
        </div>
      </div>
      <div className="mt-3 border-t border-border pt-2">
        <div className="mb-1.5 flex items-center justify-between gap-4">
          <span className="text-xs font-semibold text-foreground">Projects in this month</span>
          <span className="text-xs tabular-nums text-muted-foreground">{projectCount}</span>
        </div>
        {projects.length === 0 ? (
          <p className="text-xs text-muted-foreground">No recognized projects.</p>
        ) : (
          <div className={`${projectListHeight} space-y-1.5 overflow-y-auto overscroll-contain pr-1`}>
            {projects.map((project) => (
              <div
                key={project.projectName}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 rounded-md bg-muted/40 px-2 py-1.5"
              >
                <span className="text-xs leading-snug text-foreground">
                  {project.projectName}
                </span>
                <span className="whitespace-nowrap text-xs font-semibold tabular-nums text-purple-700">
                  ฿{formatCurrency(project.recognizedRevenue)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ChartTooltip({ active, payload, label, disabled }: ChartTooltipProps) {
  if (disabled || !active || !payload?.length) return null;

  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <RevenueRecognitionTooltipContent
      label={label || point.month}
      point={point}
    />
  );
}

export function RevenueRecognitionChart({
  data,
}: {
  data: RevenueRecognitionPoint[];
}) {
  const [pinnedPoint, setPinnedPoint] = useState<RevenueRecognitionPoint | null>(null);
  const totalRecognized = data.reduce((sum, point) => sum + point.recognizedRevenue, 0);
  const totalFixedCost = data.reduce((sum, point) => sum + point.fixedCost, 0);
  const totalNet = totalRecognized - totalFixedCost;
  const monthCount = data.length || 1;
  const averageRecognized = totalRecognized / monthCount;
  const averageFixedCost = totalFixedCost / monthCount;
  const averageNet = totalNet / monthCount;
  const coveredMonths = data.filter((point) => point.recognizedRevenue >= point.fixedCost).length;
  const averageNetTone = averageNet >= 0 ? "bg-emerald-500/10 text-emerald-700" : "bg-red-500/10 text-red-700";

  const handleChartClick = (state: MouseHandlerDataParam) => {
    const index = Number(state.activeTooltipIndex);
    if (!Number.isInteger(index) || index < 0 || index >= data.length) return;
    setPinnedPoint(data[index]);
  };

  return (
    <Card className="glass-card relative z-10 overflow-visible">
      <CardHeader className="pb-2">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg">Revenue Recognition</CardTitle>
            <p className="text-sm text-muted-foreground mt-0.5">
              Always-on recognized revenue vs fixed costs by month
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-purple-500/10 px-2.5 py-1 text-xs font-semibold text-purple-700">
              Avg Rev ฿{formatCurrency(Math.round(averageRecognized))}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500/10 px-2.5 py-1 text-xs font-semibold text-orange-700">
              Avg Fixed ฿{formatCurrency(Math.round(averageFixedCost))}
            </span>
            <span className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${averageNetTone}`}>
              Avg Net {averageNet < 0 ? "-" : "+"}฿{formatCurrency(Math.abs(Math.round(averageNet)))}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-500/10 px-2.5 py-1 text-xs font-semibold text-blue-700">
              Covered {coveredMonths}/{data.length} months
            </span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="relative overflow-visible">
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={data}
              margin={{ top: 5, right: 10, left: 0, bottom: 5 }}
              onClick={handleChartClick}
            >
              <defs>
                <linearGradient id="grad-recognized-revenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.9} />
                  <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0.55} />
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
                tickFormatter={(v) => (v === 0 ? "0" : `${(v / 1000).toFixed(0)}K`)}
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
              <Bar
                dataKey="recognizedRevenue"
                name="Recognized revenue"
                fill="url(#grad-recognized-revenue)"
                stroke="#8b5cf6"
                strokeWidth={1}
                radius={[6, 6, 0, 0]}
                barSize={34}
              />
              <Line
                type="monotone"
                dataKey="fixedCost"
                name="Fixed cost"
                stroke="#f97316"
                strokeWidth={2.5}
                dot={{ r: 4, fill: "#f97316", strokeWidth: 0 }}
                activeDot={{ r: 6, strokeWidth: 2, stroke: "#fff" }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        {pinnedPoint && (
          <div className="absolute right-4 top-4 z-[1100] w-[min(420px,calc(100%-2rem))]">
            <RevenueRecognitionTooltipContent
              label={pinnedPoint.month}
              point={pinnedPoint}
              pinned
              onClose={() => setPinnedPoint(null)}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
