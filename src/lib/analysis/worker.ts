import type { AnalysisTaskStep, MatchLevel, OrgType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ANALYSIS_PIPELINE } from "@/lib/analysis/queue";
import { runStep1Resume } from "@/lib/analysis/steps/resume";
import { runStep2Jd } from "@/lib/analysis/steps/jd";
import { runStep4Company } from "@/lib/analysis/steps/company";
import { runStep3Match } from "@/lib/analysis/steps/match";
import { runStep5Strategy } from "@/lib/analysis/steps/strategy";
import type {
  JobAnalysis,
  MatchAnalysis,
  ResumeAnalysis,
} from "@/lib/analysis/types";

/** 进程内锁 — 保证同一 session 分析串行，避免 dev 热重载重复触发 */
const processingSessions = new Set<string>();
let globalWorkerRunning = false;

function toMatchLevel(level: MatchAnalysis["overall_match_level"]): MatchLevel {
  const map: Record<MatchAnalysis["overall_match_level"], MatchLevel> = {
    high: "HIGH",
    medium: "MEDIUM",
    low: "LOW",
    mismatched: "MISMATCHED",
  };
  return map[level];
}

async function runStep(
  step: AnalysisTaskStep,
  session: {
    id: string;
    jobTitle: string;
    companyName: string;
    responsibilities: unknown;
    requirements: unknown;
    jdRawText: string | null;
    resumeText: string | null;
    orgType: OrgType;
    estimatedDurationMin: number;
    resumeAnalysis: unknown;
    jobAnalysis: unknown;
    matchAnalysis: unknown;
  },
): Promise<unknown> {
  const responsibilities = session.responsibilities as string[];
  const requirements = session.requirements as string[];
  const resumeText = session.resumeText ?? "";

  switch (step) {
    case "STEP_1_RESUME":
      return runStep1Resume(resumeText, session.jobTitle);
    case "STEP_2_JD":
      return runStep2Jd({
        jobTitle: session.jobTitle,
        responsibilities,
        requirements,
        jdRawText: session.jdRawText ?? "",
      });
    case "STEP_4_COMPANY":
      return runStep4Company({
        companyName: session.companyName,
        jobTitle: session.jobTitle,
        jdRawText: session.jdRawText ?? "",
        orgType: session.orgType,
      });
    case "STEP_3_MATCH": {
      const resume = (session.resumeAnalysis ??
        (await runStep1Resume(resumeText, session.jobTitle))) as ResumeAnalysis;
      const job = (session.jobAnalysis ??
        (await runStep2Jd({
          jobTitle: session.jobTitle,
          responsibilities,
          requirements,
          jdRawText: session.jdRawText ?? "",
        }))) as JobAnalysis;
      return runStep3Match(resume, job);
    }
    case "STEP_5_STRATEGY": {
      const job = session.jobAnalysis as JobAnalysis;
      const match = session.matchAnalysis as MatchAnalysis;
      return runStep5Strategy({
        jobTitle: session.jobTitle,
        companyName: session.companyName,
        job,
        match,
        estimatedDurationMin: session.estimatedDurationMin,
      });
    }
    default:
      throw new Error(`未知分析步骤: ${step}`);
  }
}

const SESSION_FIELD_MAP = {
  STEP_1_RESUME: "resumeAnalysis",
  STEP_2_JD: "jobAnalysis",
  STEP_4_COMPANY: "companyProfile",
  STEP_3_MATCH: "matchAnalysis",
  STEP_5_STRATEGY: "interviewStrategy",
} as const;

function sessionFieldForStep(
  step: AnalysisTaskStep,
): (typeof SESSION_FIELD_MAP)[keyof typeof SESSION_FIELD_MAP] | null {
  return SESSION_FIELD_MAP[step as keyof typeof SESSION_FIELD_MAP] ?? null;
}

/** 处理单个 session 的下一个待执行分析任务 */
export async function processNextAnalysisTask(
  sessionId: string,
): Promise<boolean> {
  if (processingSessions.has(sessionId)) return false;
  processingSessions.add(sessionId);

  try {
    const task = await prisma.analysisTask.findFirst({
      where: { sessionId, status: "PENDING" },
      orderBy: { sortOrder: "asc" },
    });

    if (!task) {
      const pending = await prisma.analysisTask.count({
        where: { sessionId, status: { in: ["PENDING", "RUNNING"] } },
      });
      if (pending === 0) {
        await prisma.session.update({
          where: { id: sessionId },
          data: { status: "READY" },
        });
      }
      return false;
    }

    await prisma.analysisTask.update({
      where: { id: task.id },
      data: { status: "RUNNING", startedAt: new Date() },
    });

    const session = await prisma.session.findUniqueOrThrow({
      where: { id: sessionId },
    });

    try {
      const result = await runStep(task.step, session);
      const field = sessionFieldForStep(task.step);
      const updateData: Record<string, unknown> = {
        status: "ANALYZING",
      };
      if (field) updateData[field] = result;

      if (task.step === "STEP_3_MATCH") {
        const match = result as MatchAnalysis;
        updateData.matchLevelPreview = toMatchLevel(match.overall_match_level);
      }

      await prisma.$transaction([
        prisma.analysisTask.update({
          where: { id: task.id },
          data: {
            status: "COMPLETED",
            result: result as object,
            completedAt: new Date(),
          },
        }),
        prisma.session.update({
          where: { id: sessionId },
          data: updateData,
        }),
      ]);

      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await prisma.analysisTask.update({
        where: { id: task.id },
        data: {
          status: "FAILED",
          error: message,
          completedAt: new Date(),
        },
      });
      await prisma.session.update({
        where: { id: sessionId },
        data: { status: "INPUT_INVALID" },
      });
      return false;
    }
  } finally {
    processingSessions.delete(sessionId);
  }
}

/** 串行跑完 session 全部分析队列（1→2→4→3→5） */
export async function runAnalysisWorker(sessionId: string): Promise<void> {
  if (processingSessions.has(sessionId)) return;

  let hasMore = true;
  while (hasMore) {
    hasMore = await processNextAnalysisTask(sessionId);
  }
}

/** 全局轮询：处理所有 ANALYZING 状态的 session（供 cron / 备份 API 调用） */
export async function processAnalysisQueue(): Promise<number> {
  if (globalWorkerRunning) return 0;
  globalWorkerRunning = true;

  let processed = 0;
  try {
    const sessions = await prisma.session.findMany({
      where: { status: "ANALYZING" },
      select: { id: true },
      take: 5,
    });

    for (const { id } of sessions) {
      const didWork = await processNextAnalysisTask(id);
      if (didWork) processed++;
    }
  } finally {
    globalWorkerRunning = false;
  }

  return processed;
}

/** 创建分析任务记录（Step 0 已在 API 同步完成） */
export async function enqueueAnalysisTasks(sessionId: string): Promise<void> {
  await prisma.analysisTask.createMany({
    data: ANALYSIS_PIPELINE.map((step, i) => ({
      sessionId,
      step,
      sortOrder: i + 1,
      status: "PENDING" as const,
    })),
    skipDuplicates: true,
  });
}

/** 异步触发 worker，不阻塞 API 响应 */
export function triggerAnalysisWorker(sessionId: string): void {
  void runAnalysisWorker(sessionId).catch((err) => {
    console.error(`[analysis-worker] session ${sessionId} failed:`, err);
  });
}
