import type { EvaluationReport, SharedReport } from "@/lib/report/types";
import { sanitizeUserText } from "@/lib/report/sanitize";

const MATCH_LEVEL_LABELS: Record<string, string> = {
  high: "高度匹配",
  medium: "中等匹配",
  low: "部分匹配",
  mismatched: "方向有差异",
};

/** 脱敏 quote — 移除过长个人细节 */
function maskQuote(quote: string): string {
  const cleaned = quote
    .replace(/[\d]{4}年/g, "某年")
    .replace(/[\d]+[%％]/g, "若干")
    .replace(/[\d]+万/g, "一定规模")
    .slice(0, 60);
  return cleaned + (quote.length > 60 ? "…" : "");
}

/** 将完整报告转为 shareToken 公开可见的脱敏版本 */
export function toSharedReport(
  report: EvaluationReport,
  jobTitle: string,
): SharedReport {
  return {
    report_id: report.report_id,
    generated_at: report.generated_at,
    language: report.language,
    is_partial: report.is_partial,
    job_title_masked: jobTitle,
    overall_match: {
      level: MATCH_LEVEL_LABELS[report.overall_match.level] ?? report.overall_match.level,
      summary: sanitizeUserText(
        report.overall_match.summary.replace(/[\u4e00-\u9fa5]{2,}(?:公司|集团|银行|医院)/g, "目标单位"),
      ),
    },
    highlights: report.highlights.map((h) => ({
      title: sanitizeUserText(h.title),
      description: sanitizeUserText(
        h.description
          .replace(h.evidence.quote, maskQuote(h.evidence.quote))
          .replace(/[\u4e00-\u9fa5]{2,}(?:公司|集团|银行|医院)/g, "目标单位"),
      ),
    })),
    improvement_areas: report.improvement_areas.map((a) => ({
      competency_name: a.competency_name,
      current_observation: sanitizeUserText(
        a.current_observation.replace(/[\u4e00-\u9fa5]{2,}(?:公司|集团)/g, "目标单位"),
      ),
      expected_performance: sanitizeUserText(a.expected_performance),
      suggestions: a.suggestions.map(sanitizeUserText),
    })),
    resume_suggestions: report.resume_suggestions.map((s) =>
      sanitizeUserText(s.replace(/[\u4e00-\u9fa5]{2,}(?:公司|集团)/g, "相关单位")),
    ),
    interview_tips: report.interview_tips.map((s) =>
      sanitizeUserText(s.replace(/[\u4e00-\u9fa5]{2,}(?:公司|集团)/g, "目标单位")),
    ),
    learning_resources: report.learning_resources.map((r) => ({
      title: sanitizeUserText(r.title),
      reason: sanitizeUserText(r.reason),
    })),
    encouragement: sanitizeUserText(report.encouragement),
    dimensions: report.dimensions.map((d) => ({
      dimension_name: d.dimension_name,
      summary: sanitizeUserText(d.summary),
    })),
    next_actions: report.next_actions.map((a) => ({
      action: sanitizeUserText(a.action),
      priority: a.priority,
    })),
  };
}

/** 用户本人可见的完整报告（不含 _internal） */
export function toUserReport(report: EvaluationReport) {
  return {
    ...report,
    shareNote: "分享链接中的报告已脱敏处理，不含个人回答原文",
  };
}
