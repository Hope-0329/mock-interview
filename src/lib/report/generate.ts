import { prisma } from "@/lib/prisma";
import type {
  CompanyProfile,
  InterviewStrategy,
  JobAnalysis,
  MatchAnalysis,
  ResumeAnalysis,
} from "@/lib/analysis/types";
import { parseInterviewState } from "@/lib/interview/state";
import { generateReportDraft } from "@/lib/report/step7a";
import { humanizeReport } from "@/lib/report/step7b";
import type { EvaluationReport, EvaluationReportDraft } from "@/lib/report/types";

const generatingLocks = new Set<string>();

export interface GenerateReportResult {
  report: EvaluationReport;
  draft: EvaluationReportDraft;
  shareToken: string;
  alreadyExists: boolean;
}

export async function generateSessionReport(
  accessToken: string,
): Promise<GenerateReportResult> {
  const session = await prisma.session.findUnique({
    where: { accessToken },
    include: {
      answerRecords: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!session) throw new Error("会话不存在");

  const allowedStatus = ["COMPLETED", "PAUSED", "IN_PROGRESS"];
  if (!allowedStatus.includes(session.status)) {
    throw new Error("面试尚未结束，无法生成报告");
  }

  if (session.report) {
    return {
      report: session.report as unknown as EvaluationReport,
      draft: session.reportDraft as unknown as EvaluationReportDraft,
      shareToken: session.shareToken,
      alreadyExists: true,
    };
  }

  if (!session.interviewStrategy || !session.matchAnalysis) {
    throw new Error("分析数据不完整，无法生成报告");
  }

  if (generatingLocks.has(session.id)) {
    throw new Error("报告正在生成中，请稍候");
  }
  generatingLocks.add(session.id);

  try {
    const interviewState = parseInterviewState(session.interviewState);
    const isPartial =
      session.isPartialReport ||
      session.status === "PAUSED" ||
      session.answerRecords.length < 5;

    const draft = await generateReportDraft({
      sessionId: session.id,
      companyName: session.companyName,
      jobTitle: session.jobTitle,
      language: session.language,
      isPartialReport: isPartial,
      matchAnalysis: session.matchAnalysis as unknown as MatchAnalysis,
      jobAnalysis: session.jobAnalysis as unknown as JobAnalysis,
      resumeAnalysis: session.resumeAnalysis as unknown as ResumeAnalysis,
      companyProfile: session.companyProfile as unknown as CompanyProfile,
      interviewState,
      strategy: session.interviewStrategy as unknown as InterviewStrategy,
      answerRecords: session.answerRecords,
    });

    const report = await humanizeReport(draft);

    const internalScores = draft.internal_scores;
    const bands = Object.fromEntries(
      draft.dimensions.map((d) => [d.dimension_key, d.band]),
    );

    await prisma.session.update({
      where: { id: session.id },
      data: {
        reportDraft: draft as object,
        report: report as object,
        reportInternal: { scores: internalScores, bands } as object,
        isPartialReport: isPartial,
        status: session.status === "IN_PROGRESS" ? "COMPLETED" : session.status,
      },
    });

    return {
      report,
      draft,
      shareToken: session.shareToken,
      alreadyExists: false,
    };
  } finally {
    generatingLocks.delete(session.id);
  }
}

export async function getReportByAccessToken(accessToken: string) {
  const session = await prisma.session.findUnique({
    where: { accessToken },
    select: {
      shareToken: true,
      companyName: true,
      jobTitle: true,
      status: true,
      report: true,
      isPartialReport: true,
    },
  });

  if (!session) return null;
  return session;
}

export async function getReportByShareToken(shareToken: string) {
  const session = await prisma.session.findUnique({
    where: { shareToken },
    select: {
      jobTitle: true,
      report: true,
      isPartialReport: true,
      status: true,
    },
  });

  if (!session?.report) return null;
  return session;
}
