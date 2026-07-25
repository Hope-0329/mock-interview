import type { InterviewState, PipelinePhase } from "@/lib/interview/types";

export function createInitialInterviewState(): InterviewState {
  const now = new Date().toISOString();
  return {
    current_phase: "self_intro",
    asked_question_ids: [],
    current_depth_layer: "L0",
    follow_up_count: 0,
    follow_up_direction_count: 0,
    phase_question_count: 0,
    phase_start_times: { self_intro: now },
    elapsed_min: 0,
    skipped_phases: [],
    candidate_questions: [],
    consecutive_insufficient: 0,
    emotional_support_mode: false,
    warmup_sent: false,
    waiting_for_answer: false,
    competency_questions_asked: {},
    started_at: now,
  };
}

export function parseInterviewState(raw: unknown): InterviewState {
  if (raw && typeof raw === "object") {
    return { ...createInitialInterviewState(), ...(raw as InterviewState) };
  }
  return createInitialInterviewState();
}

export function computeElapsedMin(state: InterviewState): number {
  const start = new Date(state.started_at).getTime();
  return Math.round((Date.now() - start) / 60000);
}

export function incrementCompetencyAsked(
  state: InterviewState,
  competencyId: string,
): InterviewState {
  const count = (state.competency_questions_asked[competencyId] ?? 0) + 1;
  return {
    ...state,
    competency_questions_asked: {
      ...state.competency_questions_asked,
      [competencyId]: count,
    },
  };
}

export function advanceToPhase(
  state: InterviewState,
  phase: PipelinePhase,
): InterviewState {
  return {
    ...state,
    current_phase: phase,
    current_depth_layer: "L0",
    follow_up_count: 0,
    follow_up_direction_count: 0,
    phase_question_count: 0,
    phase_start_times: {
      ...state.phase_start_times,
      [phase]: new Date().toISOString(),
    },
  };
}

export function generateQuestionId(): string {
  return `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}
