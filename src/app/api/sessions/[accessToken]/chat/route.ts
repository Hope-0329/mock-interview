import { NextRequest } from "next/server";
import { createSseResponse } from "@/lib/interview/sse";
import {
  runNextQuestionStream,
  runWarmupStream,
} from "@/lib/interview/orchestrator";

interface RouteParams {
  params: Promise<{ accessToken: string }>;
}

/**
 * GET /api/sessions/[accessToken]/chat — SSE 流式面试官发言
 * Query: turn=warmup | next
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  const { accessToken } = await params;
  const turn = request.nextUrl.searchParams.get("turn") ?? "warmup";

  return createSseResponse(async (send) => {
    if (turn === "next") {
      await runNextQuestionStream(accessToken, send);
    } else {
      await runWarmupStream(accessToken, send);
    }
  });
}
