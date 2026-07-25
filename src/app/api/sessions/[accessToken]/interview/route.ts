import { NextRequest, NextResponse } from "next/server";
import { getInterviewSnapshot } from "@/lib/interview/orchestrator";

interface RouteParams {
  params: Promise<{ accessToken: string }>;
}

/** GET /api/sessions/[accessToken]/interview — 面试快照（消息历史 + 状态） */
export async function GET(_request: NextRequest, { params }: RouteParams) {
  const { accessToken } = await params;
  const snapshot = await getInterviewSnapshot(accessToken);

  if (!snapshot) {
    return NextResponse.json({ error: "会话不存在" }, { status: 404 });
  }

  return NextResponse.json(snapshot);
}
