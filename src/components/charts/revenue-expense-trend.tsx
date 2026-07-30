"use client";

import { Area, Bar, CartesianGrid, ComposedChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { MonthlyTrend } from "@/types";

function ChartTooltip({ active, payload, label }: Partial<TooltipContentProps>) {
  if (!active || !payload?.length) return null;
  return <div className="rounded-xl border border-border bg-popover/95 px-4 py-3 shadow-xl"><p className="mb-2 text-sm font-semibold">{label}</p>{payload.map((item) => <p key={String(item.dataKey)} className="text-sm" style={{ color: item.color }}>{item.name}: ฿{Math.abs(Number(item.value)).toLocaleString()}</p>)}</div>;
}

export function RevenueExpenseTrend({ data }: { data: MonthlyTrend[] }) {
  const chartData = data.map((row) => ({ ...row, expenses: -row.expenses }));
  return (
    <Card className="glass-card">
      <CardHeader><CardTitle className="text-lg">Billed · Collected · Expenses · Management Profit</CardTitle><p className="text-sm text-muted-foreground">แนวโน้มรายเดือนตามนิยามเดียวกับ KPI</p></CardHeader>
      <CardContent><div className="h-[340px] min-w-0"><ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 900, height: 340 }}><ComposedChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" opacity={0.3} /><XAxis dataKey="month" tickLine={false} axisLine={false} /><YAxis width={55} tickFormatter={(value) => `${(Math.abs(Number(value)) / 1000).toFixed(0)}K`} tickLine={false} axisLine={false} /><Tooltip content={<ChartTooltip />} /><ReferenceLine y={0} stroke="currentColor" />
        <Area type="monotone" dataKey="billed" name="Billed" stroke="#22c55e" fill="#22c55e22" strokeWidth={2} />
        <Area type="monotone" dataKey="collected" name="Collected" stroke="#3b82f6" fill="#3b82f622" strokeWidth={2} />
        <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#ef4444" fill="#ef444422" strokeWidth={2} />
        <Bar dataKey="managementProfit" name="Management Profit" fill="#a78bfa66" stroke="#a78bfa" radius={[4, 4, 0, 0]} barSize={22} />
      </ComposedChart></ResponsiveContainer></div></CardContent>
    </Card>
  );
}
