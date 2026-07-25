export interface QuestionBankFile {
  meta: { version: string; source: string; total_templates: number };
  follow_up_layers: Record<string, string[]>;
  variable_rules: Array<{
    name: string;
    source: string;
    fallback?: string;
  }>;
  industry_variable_map: Record<string, Record<string, string>>;
  candidate_question_hints: string[];
  templates: QuestionTemplate[];
}

export interface QuestionTemplate {
  template_id: string;
  question_type: "behavioral" | "situational" | "knowledge" | "open";
  competency_ids: string[];
  template_text: string;
  variables: Array<{
    name: string;
    source: string;
    description?: string;
  }>;
  follow_up_hints?: Partial<Record<"L1" | "L2" | "L3", string>>;
  estimated_answer_min: number;
  industry_examples?: Array<Record<string, string>>;
}
