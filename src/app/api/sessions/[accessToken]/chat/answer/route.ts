import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { processUserAnswer } from "@/lib/interview/orchestrator";

interface RouteParams {
  params: Promise<{ accessToken: string }>;
}

const answerSchema = z.object({
  answer: z.string().min(1, "回答不能为空").max(5000, "回答过长"),
});

/**
 * POST /api/sessions/[accessToken]/chat/answer — 提交用户回答（Step 6b + 6c）
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  const { accessToken } = await params;

  try {
    const body = await request.json();
    const parsed = answerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "参数无效" },
        { status: 400 },
      );
    }

    const result = await processUserAnswer(accessToken, parsed.data.answer);

    if (result.ended) {
      return NextResponse.json({
        ok: true,
        action: result.action,
        ended: true,
        message: result.action === "end_interview"
          ? "面试已结束，感谢参与！"
          : undefined,
      });
    }

    return NextResponse.json({
      ok: true,
      action: result.action,
      ended: false,
      encouragement: result.encouragement,
      nextTurn: "next",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "处理失败";
    const status = message.includes("未进行中") || message.includes("不存在")
      ? 400
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
