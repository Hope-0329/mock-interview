/** 与 competency_tags.yaml 结构对齐（代码用子集） */

export interface CompetencyTagsFile {
  meta: { version: string; total_tags: number };
  dimensions: Array<{ id: string; name: string; description: string }>;
  competencies: Array<{
    id: string;
    dimension: string;
    name: string;
    question_types?: Array<{ type: string; template_hint: string }>;
  }>;
}
