/** 面试 Loop 类型 — 对齐 ai-pipeline.md Step 5.5 / 6 */

export type PipelinePhase =
  | "self_intro"
  | "resume_deep_dive"
  | "competency_assessment"
  | "candidate_questions";

export type DepthLayer = "L0" | "L1" | "L2" | "L3" | "L4";

export type QuestionType =
  | "behavioral"
  | "situational"
  | "knowledge"
  | "open"
  | "follow_up";

export type AnswerQuality = "strong" | "adequate" | "weak" | "insufficient";

export interface WarmupOutput {
  opening_script: string;
  interviewer_style: "coach" | "formal" | "stress" | "structured";
  estimated_duration_min: number;
  phase_overview: string[];
  first_question_hint: "self_intro";
}

export interface GeneratedQuestion {
  question_id: string;
  phase: PipelinePhase;
  competency_ids: string[];
  question_type: QuestionType;
  depth_layer: DepthLayer;
  question_text: string;
  template_id?: string;
  variables_used: Record<string, string>;
  related_experience_id?: string;
  estimated_answer_min: number;
}

export interface AnswerQualitySignals {
  overall_quality: AnswerQuality;
  structure_score: number;
  has_specific_example: boolean;
  addresses_core: boolean;
  word_count: number;
  emotional_signals: string[];
}

export interface FollowUpDecision {
  action:
    | "follow_up"
    | "next_topic"
    | "next_phase"
    | "end_interview"
    | "encourage_and_simplify";
  reason: string;
  follow_up_angle?: string;
  next_depth_layer?: DepthLayer;
  encouragement?: string;
  simplify_question_type?: "behavioral" | "open";
  max_follow_up_depth_override?: "L1" | "L2";
}

export interface InterviewState {
  current_phase: PipelinePhase;
  current_experience_id?: string;
  asked_question_ids: string[];
  current_question_id?: string;
  current_depth_layer: DepthLayer;
  follow_up_count: number;
  follow_up_direction_count: number;
  phase_question_count: number;
  phase_start_times: Record<string, string>;
  elapsed_min: number;
  skipped_phases: string[];
  candidate_questions: string[];
  consecutive_insufficient: number;
  emotional_support_mode: boolean;
  warmup_sent: boolean;
  waiting_for_answer: boolean;
  last_encouragement?: string;
  competency_questions_asked: Record<string, number>;
  started_at: string;
}

export interface ChatMessageDTO {
  id: string;
  role: "INTERVIEWER" | "USER" | "SYSTEM";
  content: string;
  questionId?: string | null;
  templateId?: string | null;
  phase?: string | null;
  depthLayer?: string | null;
  createdAt: string;
}
