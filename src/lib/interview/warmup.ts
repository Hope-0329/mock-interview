import type { InterviewerStyle } from "@prisma/client";
import type { InterviewStrategy } from "@/lib/analysis/types";
import type { WarmupOutput } from "@/lib/interview/types";
import { PHASE_LABELS } from "@/lib/interview/phase-map";

const STYLE_MAP: Record<
  InterviewerStyle,
  WarmupOutput["interviewer_style"]
> = {
  COACH: "coach",
  FORMAL: "formal",
  STRESS: "stress",
  STRUCTURED: "structured",
};

export function buildWarmupOutput(input: {
  strategy: InterviewStrategy;
  interviewerStyle: InterviewerStyle;
  companyName: string;
  jobTitle: string;
  isResume?: boolean;
  resumePhase?: string;
}): WarmupOutput {
  const style = STYLE_MAP[input.interviewerStyle];
  const duration = input.strategy.estimated_duration_min;
  const phaseOverview = input.strategy.phase_plan.map(
    (p) => PHASE_LABELS[p.phase as keyof typeof PHASE_LABELS] ?? p.phase,
  );

  if (input.isResume && input.resumePhase) {
    const phaseLabel =
      PHASE_LABELS[input.resumePhase as keyof typeof PHASE_LABELS] ??
      input.resumePhase;
    return {
      opening_script: `欢迎回来！我们从「${phaseLabel}」继续。准备好了就回复我，我们开始下一题。`,
      interviewer_style: style,
      estimated_duration_min: duration,
      phase_overview: phaseOverview,
      first_question_hint: "self_intro",
    };
  }

  const phaseText = phaseOverview.join(" → ");
  const openingByStyle: Record<WarmupOutput["interviewer_style"], string> = {
    coach: `你好，欢迎参加 ${input.companyName}「${input.jobTitle}」的模拟面试。

放轻松，这是一次练习，没有标准答案，按你的真实节奏来就好。

本次预计 ${duration} 分钟左右，流程是：${phaseText}。

我们先从自我介绍开始——请用 2-3 分钟介绍一下你自己，重点说说与这个岗位最相关的经历。`,

    formal: `你好，欢迎参加 ${input.companyName}「${input.jobTitle}」模拟面试。

本次面试约 ${duration} 分钟，流程如下：${phaseText}。

请先做一个 2-3 分钟的自我介绍，突出与岗位相关的核心经历。`,

    stress: `你好。${input.companyName}「${input.jobTitle}」模拟面试，时间 ${duration} 分钟。

流程：${phaseText}。我们开始——请用 2-3 分钟做自我介绍。`,

    structured: `你好，欢迎参加 ${input.companyName}「${input.jobTitle}」模拟面试。

本次约 ${duration} 分钟，分四个部分：
${phaseOverview.map((p, i) => `${i + 1}. ${p}`).join("\n")}

第一部分：请做 2-3 分钟自我介绍，说明你的背景以及与岗位的关联。`,
  };

  return {
    opening_script: openingByStyle[style],
    interviewer_style: style,
    estimated_duration_min: duration,
    phase_overview: phaseOverview,
    first_question_hint: "self_intro",
  };
}
