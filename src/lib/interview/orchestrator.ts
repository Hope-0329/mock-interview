import type { Session, SessionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type {
  CompanyProfile,
  InterviewStrategy,
  JobAnalysis,
  MatchAnalysis,
  ResumeAnalysis,
} from "@/lib/analysis/types";
import type {
  FollowUpDecision,
  InterviewState,
} from "@/lib/interview/types";
import {
  computeElapsedMin,
  generateQuestionId,
  incrementCompetencyAsked,
  parseInterviewState,
} from "@/lib/interview/state";
import { toPrismaPhase } from "@/lib/interview/phase-map";
import { buildWarmupOutput } from "@/lib/interview/warmup";
import { generateQuestion } from "@/lib/interview/generate-question";
import {
  applyDecisionToState,
  decideFollowUp,
  evaluateAnswerQuality,
  summarizeAnswer,
} from "@/lib/interview/evaluate-answer";
import { streamText, type ChatMessage } from "@/lib/llm/client";
import type { SseEventType } from "@/lib/interview/sse";
import { streamInterviewerMessage } from "@/lib/interview/sse";

/** 进程内锁 — 防止同一 session 并发处理 */
const processingLocks = new Set<string>();

export interface SessionContext {
  session: Session;
  strategy: InterviewStrategy;
  resumeAnalysis: ResumeAnalysis;
  jobAnalysis: JobAnalysis;
  companyProfile: CompanyProfile;
  matchAnalysis: MatchAnalysis;
  state: InterviewState;
}

export async function loadSessionContext(
  accessToken: string,
): Promise<SessionContext | null> {
  const session = await prisma.session.findUnique({
    where: { accessToken },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });

  if (!session?.interviewStrategy) return null;

  return {
    session,
    strategy: session.interviewStrategy as unknown as InterviewStrategy,
    resumeAnalysis: session.resumeAnalysis as unknown as ResumeAnalysis,
    jobAnalysis: session.jobAnalysis as unknown as JobAnalysis,
    companyProfile: session.companyProfile as unknown as CompanyProfile,
    matchAnalysis: session.matchAnalysis as unknown as MatchAnalysis,
    state: parseInterviewState(session.interviewState),
  };
}

function assertReady(ctx: SessionContext): void {
  const allowed: SessionStatus[] = ["READY", "IN_PROGRESS", "PAUSED"];
  if (!allowed.includes(ctx.session.status)) {
    throw new Error(`当前状态 ${ctx.session.status} 无法开始/继续面试`);
  }
}

async function saveState(
  sessionId: string,
  state: InterviewState,
  extra?: Partial<{
    status: SessionStatus;
    currentPhase: ReturnType<typeof toPrismaPhase>;
    consecutiveInsufficient: number;
    emotionalSupportMode: boolean;
  }>,
): Promise<void> {
  await prisma.session.update({
    where: { id: sessionId },
    data: {
      interviewState: state as object,
      ...(extra?.status ? { status: extra.status } : {}),
      ...(extra?.currentPhase ? { currentPhase: extra.currentPhase } : {}),
      ...(extra?.consecutiveInsufficient !== undefined
        ? { consecutiveInsufficient: extra.consecutiveInsufficient }
        : {}),
      ...(extra?.emotionalSupportMode !== undefined
        ? { emotionalSupportMode: extra.emotionalSupportMode }
        : {}),
    },
  });
}

async function persistInterviewerMessage(
  sessionId: string,
  content: string,
  meta: {
    questionId?: string;
    templateId?: string;
    phase?: string;
    depthLayer?: string;
    competencyIds?: string[];
  },
): Promise<string> {
  const msg = await prisma.message.create({
    data: {
      sessionId,
      role: "INTERVIEWER",
      content,
      questionId: meta.questionId,
      templateId: meta.templateId,
      phase: meta.phase
        ? toPrismaPhase(meta.phase as InterviewState["current_phase"])
        : undefined,
      depthLayer: meta.depthLayer,
      competencyIds: meta.competencyIds ?? [],
    },
  });
  return msg.id;
}

/** Step 5.5 — 流式发送热身开场白 */
export async function runWarmupStream(
  accessToken: string,
  send: (event: SseEventType, data: Record<string, unknown>) => void,
): Promise<void> {
  const ctx = await loadSessionContext(accessToken);
  if (!ctx) throw new Error("会话不存在或分析未完成");

  assertReady(ctx);
  const lockKey = ctx.session.id;
  if (processingLocks.has(lockKey)) return;
  processingLocks.add(lockKey);

  try {
    const isResume = ctx.session.status === "PAUSED";
    const warmup = buildWarmupOutput({
      strategy: ctx.strategy,
      interviewerStyle: ctx.session.interviewerStyle,
      companyName: ctx.session.companyName,
      jobTitle: ctx.session.jobTitle,
      isResume,
      resumePhase: ctx.state.current_phase,
    });

    if (ctx.state.warmup_sent && !isResume) {
      send("waiting_for_answer", { phase: ctx.state.current_phase });
      return;
    }

    send("warmup_start", {
      estimated_duration_min: warmup.estimated_duration_min,
      phase_overview: warmup.phase_overview,
    });

    send("status", {
      status: "IN_PROGRESS",
      phase: ctx.state.current_phase,
      elapsed_min: computeElapsedMin(ctx.state),
    });

    const messageId = generateQuestionId();
    const messages: ChatMessage[] = [
      {
        role: "system",
        content:
          "你是面试官，根据给定开场白要点，以自然口语输出完整开场白。不要加 markdown。",
      },
      {
        role: "user",
        content: warmup.opening_script,
      },
    ];

    const content = await streamInterviewerMessage(send, {
      messageId,
      textStream: streamText(messages, warmup.opening_script),
      meta: {
        phase: "self_intro",
        depth_layer: "L0",
        is_warmup: true,
      },
    });

    const dbMessageId = await persistInterviewerMessage(ctx.session.id, content, {
      phase: "self_intro",
      depthLayer: "L0",
    });

    const newState: InterviewState = {
      ...ctx.state,
      warmup_sent: true,
      waiting_for_answer: true,
    };

    await saveState(ctx.session.id, newState, {
      status: "IN_PROGRESS",
      currentPhase: "SELF_INTRO",
    });

    send("waiting_for_answer", {
      message_id: dbMessageId,
      phase: "self_intro",
    });
  } finally {
    processingLocks.delete(lockKey);
  }
}

/** Step 6a — 流式发送下一题 */
export async function runNextQuestionStream(
  accessToken: string,
  send: (event: SseEventType, data: Record<string, unknown>) => void,
): Promise<void> {
  const ctx = await loadSessionContext(accessToken);
  if (!ctx) throw new Error("会话不存在");

  if (ctx.session.status !== "IN_PROGRESS") {
    throw new Error("面试未进行中");
  }

  if (ctx.state.waiting_for_answer) {
    send("waiting_for_answer", { phase: ctx.state.current_phase });
    return;
  }

  const lockKey = ctx.session.id;
  if (processingLocks.has(lockKey)) return;
  processingLocks.add(lockKey);

  try {
    // 若有待发送的安抚话术，先推送
    let state = { ...ctx.state };
    if (state.last_encouragement) {
      send("encouragement", { text: state.last_encouragement });
      state = { ...state, last_encouragement: undefined };
      await saveState(ctx.session.id, state);
    }

    const followDecision =
      state.emotional_support_mode
        ? ({
            action: "encourage_and_simplify" as const,
            reason: "simplified_mode",
            next_depth_layer: "L1" as const,
            simplify_question_type: "open" as const,
          })
        : null;

    const question = await generateQuestion({
      strategy: ctx.strategy,
      resumeAnalysis: ctx.resumeAnalysis,
      jobAnalysis: ctx.jobAnalysis,
      companyName: ctx.session.companyName,
      jobTitle: ctx.session.jobTitle,
      state,
      decision: followDecision,
    });

    send("status", {
      status: "IN_PROGRESS",
      phase: question.phase,
      elapsed_min: computeElapsedMin(state),
    });

    const messageId = question.question_id;
    const polishMessages: ChatMessage[] = [
      {
        role: "system",
        content: `你是${ctx.session.companyName}的面试官，语气专业温和。将问题改写为自然口语，保持原意，不加 markdown，不超过 200 字。`,
      },
      { role: "user", content: question.question_text },
    ];

    const content = await streamInterviewerMessage(send, {
      messageId,
      textStream: streamText(polishMessages, question.question_text),
      meta: {
        question_id: question.question_id,
        phase: question.phase,
        depth_layer: question.depth_layer,
        template_id: question.template_id,
        competency_ids: question.competency_ids,
      },
    });

    await persistInterviewerMessage(ctx.session.id, content, {
      questionId: question.question_id,
      templateId: question.template_id,
      phase: question.phase,
      depthLayer: question.depth_layer,
      competencyIds: question.competency_ids,
    });

    state = {
      ...state,
      current_question_id: question.question_id,
      current_depth_layer: question.depth_layer,
      asked_question_ids: [
        ...state.asked_question_ids,
        question.question_id,
        ...(question.template_id ? [`tpl_${question.template_id}`] : []),
      ],
      waiting_for_answer: true,
    };

    for (const cid of question.competency_ids) {
      state = incrementCompetencyAsked(state, cid);
    }

    await saveState(ctx.session.id, state, {
      currentPhase: toPrismaPhase(question.phase),
      consecutiveInsufficient: state.consecutive_insufficient,
      emotionalSupportMode: state.emotional_support_mode,
    });

    send("waiting_for_answer", {
      question_id: question.question_id,
      phase: question.phase,
    });
  } finally {
    processingLocks.delete(lockKey);
  }
}

/** Step 6b + 6c — 处理用户回答 */
export async function processUserAnswer(
  accessToken: string,
  answer: string,
): Promise<{
  ok: boolean;
  action: FollowUpDecision["action"];
  ended: boolean;
  encouragement?: string;
}> {
  const ctx = await loadSessionContext(accessToken);
  if (!ctx) throw new Error("会话不存在");
  if (ctx.session.status !== "IN_PROGRESS") {
    throw new Error("面试未进行中");
  }
  if (!ctx.state.waiting_for_answer) {
    throw new Error("当前不在等待回答状态");
  }

  const lockKey = ctx.session.id;
  if (processingLocks.has(lockKey)) throw new Error("正在处理中，请稍候");
  processingLocks.add(lockKey);

  try {
    const quality = evaluateAnswerQuality(answer);
    const decision = decideFollowUp({
      answer,
      quality,
      state: ctx.state,
      strategy: ctx.strategy,
    });

    // 写入用户消息
    await prisma.message.create({
      data: {
        sessionId: ctx.session.id,
        role: "USER",
        content: answer,
        questionId: ctx.state.current_question_id,
        phase: toPrismaPhase(ctx.state.current_phase),
        depthLayer: ctx.state.current_depth_layer,
      },
    });

    const questionText =
      (
        await prisma.message.findFirst({
          where: {
            sessionId: ctx.session.id,
            questionId: ctx.state.current_question_id,
            role: "INTERVIEWER",
          },
        })
      )?.content ?? "";

    // 写入 AnswerRecord
    await prisma.answerRecord.create({
      data: {
        sessionId: ctx.session.id,
        questionId: ctx.state.current_question_id ?? generateQuestionId(),
        questionText,
        userAnswerRaw: answer,
        answerSummary: summarizeAnswer(answer),
        phase: toPrismaPhase(ctx.state.current_phase),
        depthReached: ctx.state.current_depth_layer,
        templateId: undefined,
        competencyIds: [],
        qualitySignals: quality as object,
        demonstratedCompetencies: [],
        gaps: [],
        answerDurationSec: undefined,
      },
    });

    const newState = applyDecisionToState(ctx.state, decision, quality);
    newState.waiting_for_answer = false;

    let ended = false;
    let status: SessionStatus = "IN_PROGRESS";

    if (decision.action === "end_interview") {
      ended = true;
      status = /退出|结束|不做了/.test(answer) ? "PAUSED" : "COMPLETED";
    }

    await saveState(ctx.session.id, newState, {
      status,
      currentPhase: toPrismaPhase(newState.current_phase),
      consecutiveInsufficient: newState.consecutive_insufficient,
      emotionalSupportMode: newState.emotional_support_mode,
    });

    return {
      ok: true,
      action: decision.action,
      ended,
      encouragement: decision.encouragement,
    };
  } finally {
    processingLocks.delete(lockKey);
  }
}

export async function getInterviewSnapshot(accessToken: string) {
  const session = await prisma.session.findUnique({
    where: { accessToken },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!session) return null;

  return {
    status: session.status,
    currentPhase: session.currentPhase,
    companyName: session.companyName,
    jobTitle: session.jobTitle,
    estimatedDurationMin: session.estimatedDurationMin,
    messages: session.messages.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      questionId: m.questionId,
      templateId: m.templateId,
      phase: m.phase,
      depthLayer: m.depthLayer,
      createdAt: m.createdAt.toISOString(),
    })),
    interviewState: parseInterviewState(session.interviewState),
  };
}
