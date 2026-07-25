import type {
  BandLevel,
  DimensionEvaluation,
  EvaluationReport,
  EvaluationReportDraft,
  ImprovementArea,
} from "@/lib/report/types";
import { chatJson, isLlmAvailable } from "@/lib/llm/client";
import { sanitizeUserText } from "@/lib/report/sanitize";

const BAND_PHRASES: Record<
  BandLevel,
  (name: string, ctx: string) => string
> = {
  strong: (name, ctx) =>
    `在${ctx}中，你展现了较强的${name}，表述具体、有例证支撑。`,
  adequate: (name, ctx) =>
    `${name}有一定基础，在${ctx}中有所体现；若能在细节上更具体，会更加出色。`,
  needs_work: (name) =>
    `目前你在${name}方面还有加强空间，建议通过针对性案例准备来提升展示效果。`,
};

function humanizeDimension(dim: DimensionEvaluation): DimensionEvaluation {
  const ctx = dim.evidence[0]?.context ?? "本次面试";
  const band = dim.band ?? "adequate";
  const enhanced = BAND_PHRASES[band](dim.dimension_name, ctx);
  return {
    dimension_key: dim.dimension_key,
    dimension_name: dim.dimension_name,
    summary: sanitizeUserText(`${dim.summary} ${enhanced}`),
    evidence: dim.evidence,
  };
}

function humanizeImprovementArea(area: ImprovementArea): ImprovementArea {
  return {
    ...area,
    current_observation: sanitizeUserText(area.current_observation),
    expected_performance: sanitizeUserText(area.expected_performance),
    suggestions: area.suggestions.map(sanitizeUserText),
  };
}

function stripBands(draft: EvaluationReportDraft): EvaluationReport {
  return {
    report_id: draft.report_id,
    session_id: draft.session_id,
    generated_at: draft.generated_at,
    language: draft.language,
    is_partial: draft.is_partial,
    completed_phases: draft.completed_phases,
    overall_match: {
      level: draft.overall_match.level,
      summary: sanitizeUserText(draft.overall_match.summary),
    },
    highlights: draft.highlights.map((h) => ({
      ...h,
      title: sanitizeUserText(h.title),
      description: sanitizeUserText(h.description),
    })),
    improvement_areas: draft.improvement_areas.map(humanizeImprovementArea),
    resume_suggestions: draft.resume_suggestions.map(sanitizeUserText),
    interview_tips: draft.interview_tips.map(sanitizeUserText),
    learning_resources: draft.learning_resources.map((r) => ({
      ...r,
      title: sanitizeUserText(r.title),
      reason: sanitizeUserText(r.reason),
    })),
    encouragement: sanitizeUserText(draft.encouragement_draft),
    dimensions: draft.dimensions.map(humanizeDimension),
    next_actions: draft.next_actions.map((a) => ({
      ...a,
      action: sanitizeUserText(a.action),
    })),
  };
}

/** Step 7b — 人性化润色（模板 + 可选 LLM） */
export async function humanizeReport(
  draft: EvaluationReportDraft,
): Promise<EvaluationReport> {
  const report = stripBands(draft);

  if (isLlmAvailable()) {
    try {
      const polished = await chatJson<{
        encouragement: string;
        overall_summary: string;
        dimension_summaries: string[];
      }>([
        {
          role: "system",
          content: `你是面试教练，将评估草稿润色为用户报告。遵循规则：
1. 不用分数、等级、ranking
2. 不与其他候选人比较
3. 不预测面试结果
4. 温和、具体、可行动
输出 JSON：encouragement, overall_summary, dimension_summaries（与 dimensions 顺序一致）`,
        },
        {
          role: "user",
          content: JSON.stringify({
            draft: {
              overall_match: draft.overall_match,
              encouragement_draft: draft.encouragement_draft,
              dimensions: draft.dimensions.map((d) => ({
                name: d.dimension_name,
                summary: d.summary,
              })),
              improvement_areas: draft.improvement_areas,
            },
          }),
        },
      ]);

      report.encouragement = sanitizeUserText(polished.encouragement);
      report.overall_match.summary = sanitizeUserText(polished.overall_summary);
      report.dimensions = report.dimensions.map((d, i) => ({
        ...d,
        summary: sanitizeUserText(
          polished.dimension_summaries[i] ?? d.summary,
        ),
      }));
    } catch {
      // 保留模板润色结果
    }
  }

  return report;
}
