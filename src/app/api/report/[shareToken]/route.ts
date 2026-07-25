import { NextResponse } from "next/server";
import { getReportByShareToken } from "@/lib/report/generate";
import { toSharedReport } from "@/lib/report/share";

interface RouteParams {
  params: Promise<{ shareToken: string }>;
}

/** GET /api/report/[shareToken] — 脱敏分享报告 JSON */
export async function GET(_request: Request, { params }: RouteParams) {
  const { shareToken } = await params;

  const session = await getReportByShareToken(shareToken);

  if (!session) {
    return NextResponse.json({ error: "报告不存在或链接无效" }, { status: 404 });
  }

  const shared = toSharedReport(
    session.report as never,
    session.jobTitle,
  );

  return NextResponse.json({
    ...shared,
    disclaimer: "本报告由 AI 模拟面试生成，仅供练习参考，不代表真实面试结果。",
  });
}
