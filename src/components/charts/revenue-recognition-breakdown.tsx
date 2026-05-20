"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency } from "@/lib/format";
import type { RevenueRecognitionBreakdownRow } from "@/types";

export function RevenueRecognitionBreakdownTable({
  data,
}: {
  data: RevenueRecognitionBreakdownRow[];
}) {
  const [expanded, setExpanded] = useState(true);
  const totalRecognized = data.reduce(
    (sum, row) => sum + row.recognizedInSelectedPeriod,
    0
  );
  const totalProjectValue = data.reduce((sum, row) => sum + row.projectValue, 0);

  return (
    <Card className="glass-card">
      <CardHeader className="pb-2">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg">Revenue Recognition Breakdown</CardTitle>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Project-level contribution within the selected period
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-500/10 px-2.5 py-1 text-xs font-semibold text-blue-700">
              {data.length} projects
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-purple-500/10 px-2.5 py-1 text-xs font-semibold text-purple-700">
              Recognized ฿{formatCurrency(Math.round(totalRecognized))}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-500/10 px-2.5 py-1 text-xs font-semibold text-slate-700">
              Project Value ฿{formatCurrency(Math.round(totalProjectValue))}
            </span>
            <button
              type="button"
              onClick={() => setExpanded((value) => !value)}
              aria-expanded={expanded}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-accent"
            >
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
              {expanded ? "ย่อ" : "แสดง"}
            </button>
          </div>
        </div>
      </CardHeader>
      {expanded && (
        <CardContent>
          {data.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
              No always-on revenue recognized in this period.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-border/50 hover:bg-transparent">
                  <TableHead className="min-w-[280px]">Project</TableHead>
                  <TableHead>Period</TableHead>
                  <TableHead className="text-right">Project Value</TableHead>
                  <TableHead className="text-right">Monthly</TableHead>
                  <TableHead className="text-right">Recognized</TableHead>
                  <TableHead className="text-right">Months</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((row) => (
                  <TableRow
                    key={row.projectName}
                    className="border-border/30 hover:bg-accent/30"
                  >
                    <TableCell className="max-w-[360px] whitespace-normal font-medium leading-snug">
                      {row.projectName}
                    </TableCell>
                    <TableCell>{row.recognitionPeriod}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      ฿{formatCurrency(Math.round(row.projectValue))}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      ฿{formatCurrency(Math.round(row.monthlyRecognition))}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums text-purple-700">
                      ฿{formatCurrency(Math.round(row.recognizedInSelectedPeriod))}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {row.monthsCounted}/{row.totalRecognitionMonths}
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-700">
                        {row.status}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow className="hover:bg-muted/50">
                  <TableCell colSpan={2}>Total</TableCell>
                  <TableCell className="text-right tabular-nums">
                    ฿{formatCurrency(Math.round(totalProjectValue))}
                  </TableCell>
                  <TableCell />
                  <TableCell className="text-right tabular-nums">
                    ฿{formatCurrency(Math.round(totalRecognized))}
                  </TableCell>
                  <TableCell colSpan={2} />
                </TableRow>
              </TableFooter>
            </Table>
          )}
        </CardContent>
      )}
    </Card>
  );
}
