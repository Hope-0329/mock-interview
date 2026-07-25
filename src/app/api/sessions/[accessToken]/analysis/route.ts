import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ANALYSIS_PIPELINE, ANALYSIS_STEP_LABELS } from "@/lib/analysis/queue";
import { getCompetencyName } from "@/lib/analysis/keyword-mapper";
import type { JobAnalysis, MatchAnalysis } from "@/lib/analysis/types";
import { triggerAnalysisWorker } from "@/lib/analysis/worker";

interface RouteParams {
  params: Promise<{ accessToken: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  const { accessToken } = await params;

  const session = await prisma.session.findUnique({
    where: { accessToken },
    include: {
      analysisTasks: {
        orderBy: { sortOrder: "asc" },
      },
    },
  });

  if (!session) {
    return NextResponse.json({ error: "会话不存在" }, { status: 404 });
  }

  // 若仍在分析中，尝试推进队列（应对 worker 未触发的情况）
  if (session.status === "ANALYZING") {
    triggerAnalysisWorker(session.id);
  }

  const tasks = session.analysisTasks.map((t) => ({
    step: t.step,
    label: ANALYSIS_STEP_LABELS[t.step],
    status: t.status,
    sortOrder: t.sortOrder,
    error: t.error,
  }));

  const completedSteps = tasks.filter((t) => t.status === "COMPLETED").length;
  const totalSteps = ANALYSIS_PIPELINE.length + 1; // 含 Step 0
  const progressPercent = Math.round((completedSteps / totalSteps) * 100);

  const currentTask =
    tasks.find((t) => t.status === "RUNNING") ??
    tasks.find((t) => t.status === "PENDING");

  const jobAnalysis = session.jobAnalysis as JobAnalysis | null;
  const matchAnalysis = session.matchAnalysis as MatchAnalysis | null;

  const competencyPreview = await Promise.all(
    (jobAnalysis?.competency_requirements ?? [])
      .slice(0, 6)
      .map(async (req) => {
        const matchItem = matchAnalysis?.match_matrix.find(
          (m) => m.competency_id === req.competency_id,
        );
        return {
          id: req.competency_id,
          name: req.name || (await getCompetencyName(req.competency_id)),
          priority: req.priority,
          matchStatus: matchItem?.match_status ?? "unverified",
        };
      }),
  );

  return NextResponse.json({
    status: session.status,
    progressPercent,
    currentStep: currentTask
      ? {
          step: currentTask.step,
          label: currentTask.label,
        }
      : null,
    tasks,
    matchLevelPreview: session.matchLevelPreview,
    matchSummary: matchAnalysis?.overall_match_summary ?? null,
    competencyPreview,
    ready: session.status === "READY",
    companyName: session.companyName,
    jobTitle: session.jobTitle,
  });
}
