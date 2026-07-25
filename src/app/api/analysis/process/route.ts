import { NextResponse } from "next/server";
import { processAnalysisQueue } from "@/lib/analysis/worker";

/** 备份触发端点 — 轮询 / cron 可调用以推进卡住的分析队列 */
export async function POST() {
  const processed = await processAnalysisQueue();
  return NextResponse.json({ processed });
}
