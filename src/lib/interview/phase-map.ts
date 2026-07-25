import type { InterviewPhase } from "@prisma/client";
import type { PipelinePhase } from "@/lib/interview/types";

const TO_PIPELINE: Record<InterviewPhase, PipelinePhase> = {
  SELF_INTRO: "self_intro",
  RESUME_DEEP_DIVE: "resume_deep_dive",
  COMPETENCY_ASSESSMENT: "competency_assessment",
  CANDIDATE_QUESTIONS: "candidate_questions",
};

const TO_PRISMA: Record<PipelinePhase, InterviewPhase> = {
  self_intro: "SELF_INTRO",
  resume_deep_dive: "RESUME_DEEP_DIVE",
  competency_assessment: "COMPETENCY_ASSESSMENT",
  candidate_questions: "CANDIDATE_QUESTIONS",
};

export function toPipelinePhase(phase: InterviewPhase): PipelinePhase {
  return TO_PIPELINE[phase];
}

export function toPrismaPhase(phase: PipelinePhase): InterviewPhase {
  return TO_PRISMA[phase];
}

export const PHASE_ORDER: PipelinePhase[] = [
  "self_intro",
  "resume_deep_dive",
  "competency_assessment",
  "candidate_questions",
];

export const PHASE_LABELS: Record<PipelinePhase, string> = {
  self_intro: "自我介绍",
  resume_deep_dive: "经历深挖",
  competency_assessment: "能力考察",
  candidate_questions: "你的提问",
};

export function nextPhase(
  current: PipelinePhase,
): PipelinePhase | null {
  const idx = PHASE_ORDER.indexOf(current);
  return idx >= 0 && idx < PHASE_ORDER.length - 1
    ? PHASE_ORDER[idx + 1]!
    : null;
}
