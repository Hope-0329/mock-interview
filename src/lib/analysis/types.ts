/** 分析阶段 JSON 产物类型（对齐 ai-pipeline.md） */

export interface ResumeAnalysis {
  experiences: Array<{
    id: string;
    company: string;
    title: string;
    description: string;
    competency_tags: Array<{ competency_id: string; confidence: number }>;
    evidence_strength: "strong" | "medium" | "weak";
  }>;
  skills_claimed: string[];
  highlights: string[];
  parse_confidence: number;
}

export interface CompetencyRequirement {
  competency_id: string;
  name: string;
  priority: "must" | "important" | "nice_to_have";
  priority_score: number;
  source_sentences: string[];
  mapping_confidence: number;
}

export interface JobAnalysis {
  job_profile: {
    core_problem: string;
    role_level: string;
    role_type: string;
  };
  competency_requirements: CompetencyRequirement[];
  ideal_candidate_summary: string;
}

export interface CompanyProfile {
  name: string;
  org_type: string;
  industry: string;
  core_business: string;
  culture_keywords: string[];
  interview_style_hints: string[];
  data_source: "web" | "inferred" | "user_provided";
  confidence: number;
}

export interface MatchAnalysis {
  overall_match_level: "high" | "medium" | "low" | "mismatched";
  overall_match_summary: string;
  match_matrix: Array<{
    competency_id: string;
    match_status: "matched" | "partial" | "unverified" | "missing";
  }>;
  transferable_strengths: string[];
}

export interface InterviewStrategy {
  phase_plan: Array<{ phase: string; duration_min: number }>;
  competency_exam_plan: Array<{
    competency_id: string;
    priority: number;
    question_type: string;
    max_questions: number;
  }>;
  scenario_variables: Record<string, string | string[]>;
  estimated_duration_min: number;
}
