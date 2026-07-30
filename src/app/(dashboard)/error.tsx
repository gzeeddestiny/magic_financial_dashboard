"use client";

import { Button } from "@/components/ui/button";

export default function DashboardError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <div className="mx-auto mt-20 max-w-lg rounded-xl border border-red-500/30 bg-red-500/5 p-8 text-center"><h2 className="text-xl font-semibold text-red-700">อ่านข้อมูลการเงินไม่สำเร็จ</h2><p className="mt-2 text-sm text-muted-foreground">ระบบจะไม่แสดง KPI เป็นศูนย์แทนข้อมูลที่อ่านไม่ได้ กรุณาตรวจการเชื่อมต่อ Google Sheet แล้วลองใหม่</p><Button className="mt-5" onClick={reset}>ลองใหม่</Button></div>;
}
