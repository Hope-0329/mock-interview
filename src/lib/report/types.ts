/** Step 7a/7b 报告类型 — 对齐 ai-pipeline.md */

export type DimensionKey =
  | "job_match"
  | "authenticity"
  | "professional_depth"
  | "problem_solving"
  | "communication"
  | "self_awareness";

export type BandLevel = "strong" | "adequate" | "needs_work";

export interface EvidenceRef {
  answer_record_id: string;
  quote: string;
  context: string;
}

export interface ReportHighlight {
  title: string;
  description: string;
  evidence: EvidenceRef;
}

export interface ImprovementArea {
  competency_id: string;
  competency_name: string;
  current_observation: string;
  expected_performance: string;
  suggestions: string[];
}

export interface DimensionEvaluation {
  dimension_key: DimensionKey;
  dimension_name: string;
  summary: string;
  band?: BandLevel;
  evidence: EvidenceRef[];
}

export interface LearningResource {
  competency_id: string;
  resource_type: "book" | "course" | "practice" | "certification";
  title: string;
  reason: string;
}

export interface NextAction {
  action: string;
  priority: "high" | "medium" | "low";
  type: "practice" | "study" | "resume_edit" | "retry_interview";
}

export interface EvaluationReportDraft {
  report_id: string;
  session_id: string;
  generated_at: string;
  language: "zh" | "en";
  is_partial: boolean;
  completed_phases: string[];
  overall_match: {
    level: "high" | "medium" | "low" | "mismatched";
    summary: string;
  };
  highlights: ReportHighlight[];
  improvement_areas: ImprovementArea[];
  resume_suggestions: string[];
  interview_tips: string[];
  learning_resources: LearningResource[];
  dimensions: DimensionEvaluation[];
  internal_scores: Record<DimensionKey, BandLevel>;
  next_actions: NextAction[];
  encouragement_draft: string;
}

export interface EvaluationReport {
  report_id: string;
  session_id: string;
  generated_at: string;
  language: "zh" | "en";
  is_partial: boolean;
  completed_phases: string[];
  overall_match: { level: string; summary: string };
  highlights: ReportHighlight[];
  improvement_areas: ImprovementArea[];
  resume_suggestions: string[];
  interview_tips: string[];
  learning_resources: LearningResource[];
  encouragement: string;
  dimensions: DimensionEvaluation[];
  next_actions: NextAction[];
}

/** 分享页脱敏版本 */
export interface SharedReport {
  report_id: string;
  generated_at: string;
  language: "zh" | "en";
  is_partial: boolean;
  job_title_masked: string;
  overall_match: { level: string; summary: string };
  highlights: Array<{ title: string; description: string }>;
  improvement_areas: Array<{
    competency_name: string;
    current_observation: string;
    expected_performance: string;
    suggestions: string[];
  }>;
  resume_suggestions: string[];
  interview_tips: string[];
  learning_resources: Array<{ title: string; reason: string }>;
  encouragement: string;
  dimensions: Array<{ dimension_name: string; summary: string }>;
  next_actions: Array<{ action: string; priority: string }>;
}

export const DIMENSION_NAMES: Record<DimensionKey, string> = {
  job_match: "岗位匹配度",
  authenticity: "经验真实性",
  professional_depth: "专业深度",
  problem_solving: "问题解决",
  communication: "沟通表达",
  self_awareness: "自我认知",
};
