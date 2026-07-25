import { NextResponse } from "next/server";
import { generateSessionReport } from "@/lib/report/generate";
import { toUserReport } from "@/lib/report/share";

interface RouteParams {
  params: Promise<{ accessToken: string }>;
}

/** POST /api/sessions/[accessToken]/report/generate — Step 7a + 7b */
export async function POST(_request: Request, { params }: RouteParams) {
  const { accessToken } = await params;

  try {
    const result = await generateSessionReport(accessToken);

    return NextResponse.json({
      ok: true,
      alreadyExists: result.alreadyExists,
      shareToken: result.shareToken,
      shareUrl: `/report/${result.shareToken}`,
      reportUrl: `/session/${accessToken}/report`,
      report: toUserReport(result.report),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "报告生成失败";
    const status =
      message.includes("不存在") ? 404 :
      message.includes("尚未结束") ? 400 :
      message.includes("生成中") ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

/** GET — 获取已有报告 */
export async function GET(_request: Request, { params }: RouteParams) {
  const { accessToken } = await params;

  const { getReportByAccessToken } = await import("@/lib/report/generate");
  const session = await getReportByAccessToken(accessToken);

  if (!session) {
    return NextResponse.json({ error: "会话不存在" }, { status: 404 });
  }

  if (!session.report) {
    return NextResponse.json(
      { error: "报告尚未生成", status: session.status },
      { status: 404 },
    );
  }

  return NextResponse.json({
    shareToken: session.shareToken,
    shareUrl: `/report/${session.shareToken}`,
    companyName: session.companyName,
    jobTitle: session.jobTitle,
    isPartialReport: session.isPartialReport,
    report: toUserReport(session.report as never),
  });
}
