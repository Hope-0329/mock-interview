import type { AnswerRecord } from "@prisma/client";
import type {
  CompanyProfile,
  InterviewStrategy,
  JobAnalysis,
  MatchAnalysis,
  ResumeAnalysis,
} from "@/lib/analysis/types";
import type { InterviewState } from "@/lib/interview/types";
import { getCompetencyName } from "@/lib/analysis/keyword-mapper";
import type {
  AnswerQualitySignals,
} from "@/lib/interview/types";
import type {
  BandLevel,
  DimensionEvaluation,
  DimensionKey,
  EvaluationReportDraft,
  EvidenceRef,
  ImprovementArea,
  LearningResource,
  NextAction,
  ReportHighlight,
} from "@/lib/report/types";
import { DIMENSION_NAMES } from "@/lib/report/types";
import { chatJson, isLlmAvailable } from "@/lib/llm/client";

interface Step7aInput {
  sessionId: string;
  companyName: string;
  jobTitle: string;
  language: string;
  isPartialReport: boolean;
  matchAnalysis: MatchAnalysis;
  jobAnalysis: JobAnalysis;
  resumeAnalysis: ResumeAnalysis;
  companyProfile: CompanyProfile;
  interviewState: InterviewState;
  strategy: InterviewStrategy;
  answerRecords: AnswerRecord[];
}

function parseQuality(raw: unknown): AnswerQualitySignals | null {
  if (!raw || typeof raw !== "object") return null;
  return raw as AnswerQualitySignals;
}

function avgStructureScore(records: AnswerRecord[]): number {
  const scores = records
    .map((r) => parseQuality(r.qualitySignals)?.structure_score ?? 0)
    .filter((s) => s > 0);
  if (!scores.length) return 1;
  return scores.reduce((a, b) => a + b, 0) / scores.length;
}

function qualityDistribution(records: AnswerRecord[]) {
  const dist = { strong: 0, adequate: 0, weak: 0, insufficient: 0 };
  for (const r of records) {
    const q = parseQuality(r.qualitySignals)?.overall_quality;
    if (q && q in dist) dist[q as keyof typeof dist]++;
  }
  return dist;
}

function toBand(score: number): BandLevel {
  if (score >= 0.7) return "strong";
  if (score >= 0.45) return "adequate";
  return "needs_work";
}

function makeEvidence(record: AnswerRecord, context: string): EvidenceRef {
  const quote = (record.answerSummary ?? record.userAnswerRaw).slice(0, 80);
  return {
    answer_record_id: record.id,
    quote: quote + (record.userAnswerRaw.length > 80 ? "…" : ""),
    context,
  };
}

function completedPhases(state: InterviewState): string[] {
  const all = [
    "self_intro",
    "resume_deep_dive",
    "competency_assessment",
    "candidate_questions",
  ];
  const idx = all.indexOf(state.current_phase);
  if (state.current_phase === "candidate_questions") return all;
  return all.slice(0, Math.max(idx, 1));
}

async function buildImprovementAreas(
  jobAnalysis: JobAnalysis,
  matchAnalysis: MatchAnalysis,
  records: AnswerRecord[],
): Promise<ImprovementArea[]> {
  const areas: ImprovementArea[] = [];
  const missing = matchAnalysis.match_matrix.filter(
    (m) => m.match_status === "missing",
  );

  for (const m of missing.slice(0, 3)) {
    const name = await getCompetencyName(m.competency_id);
    areas.push({
      competency_id: m.competency_id,
      competency_name: name,
      current_observation: `在本次面试中，${name}方面的直接例证较少。`,
      expected_performance: `${jobAnalysis.job_profile.core_problem} 相关岗位通常希望看到该能力的具体案例。`,
      suggestions: [
        `准备 1-2 个能体现${name}的具体经历，用 STAR 结构组织`,
        "在简历对应段落补充可验证的细节（时间、标准、结果）",
      ],
    });
  }

  const weakRecords = records.filter(
    (r) => parseQuality(r.qualitySignals)?.overall_quality === "weak",
  );
  if (weakRecords.length > 0 && areas.length < 4) {
    areas.push({
      competency_id: "comm_structured_expression",
      competency_name: "结构化表达",
      current_observation: "部分回答细节不够充分，核心观点可以更早呈现。",
      expected_performance: "面试中通常希望听到背景-行动-结果层次分明的表述。",
      suggestions: [
        "回答前先列出 2-3 个关键点",
        "使用「首先-其次-最后」或 STAR 结构练习",
      ],
    });
  }

  return areas.slice(0, 4);
}

async function buildHighlights(
  records: AnswerRecord[],
  jobTitle: string,
): Promise<ReportHighlight[]> {
  const highlights: ReportHighlight[] = [];
  const strong = records.filter(
    (r) => parseQuality(r.qualitySignals)?.overall_quality === "strong",
  );

  for (const r of strong.slice(0, 3)) {
    const name = r.phase === "COMPETENCY_ASSESSMENT"
      ? "能力展现"
      : r.phase === "RESUME_DEEP_DIVE"
        ? "经历阐述"
        : "表达清晰";
    highlights.push({
      title: name,
      description: `在「${r.questionText.slice(0, 30)}…」相关问题上，回答具体、有例证。`,
      evidence: makeEvidence(r, `关于${jobTitle}的${name}`),
    });
  }

  if (!highlights.length && records.length > 0) {
    const r = records[0]!;
    highlights.push({
      title: "参与态度",
      description: "你完成了本次模拟面试的主要环节，展现了积极准备的态度。",
      evidence: makeEvidence(r, "开场环节"),
    });
  }

  return highlights;
}

function buildDimensions(input: Step7aInput): DimensionEvaluation[] {
  const { matchAnalysis, answerRecords: records, interviewState } = input;
  const dist = qualityDistribution(records);
  const structAvg = avgStructureScore(records);

  const matchRatio =
    matchAnalysis.match_matrix.filter((m) => m.match_status === "matched")
      .length / Math.max(matchAnalysis.match_matrix.length, 1);

  const resumeRecords = records.filter((r) => r.phase === "RESUME_DEEP_DIVE");
  const competencyRecords = records.filter(
    (r) => r.phase === "COMPETENCY_ASSESSMENT",
  );
  const situationalRecords = competencyRecords.filter((r) =>
    /场景|案例|如果|假设/.test(r.questionText),
  );

  const specs: Array<{
    key: DimensionKey;
    score: number;
    summary: string;
    evidence: EvidenceRef[];
  }> = [
    {
      key: "job_match",
      score: matchRatio,
      summary: matchAnalysis.overall_match_summary,
      evidence: records.slice(0, 1).map((r) =>
        makeEvidence(r, "岗位匹配相关"),
      ),
    },
    {
      key: "authenticity",
      score:
        resumeRecords.length > 0
          ? (dist.strong + dist.adequate) / Math.max(resumeRecords.length, 1)
          : 0.5,
      summary:
        resumeRecords.length > 0
          ? "经历深挖环节提供了一定细节，整体前后基本一致。"
          : "经历深挖环节覆盖有限，真实性信号样本较少。",
      evidence: resumeRecords.slice(0, 2).map((r) =>
        makeEvidence(r, "经历深挖"),
      ),
    },
    {
      key: "professional_depth",
      score:
        competencyRecords.length > 0
          ? (dist.strong + dist.adequate * 0.7) /
            Math.max(competencyRecords.length, 1)
          : 0.4,
      summary:
        competencyRecords.length > 0
          ? "能力考察环节展现了一定的专业认知基础。"
          : "专业深度考察样本有限，建议补充领域知识类案例。",
      evidence: competencyRecords.slice(0, 2).map((r) =>
        makeEvidence(r, "能力考察"),
      ),
    },
    {
      key: "problem_solving",
      score:
        situationalRecords.length > 0
          ? (dist.strong + dist.adequate) /
            Math.max(situationalRecords.length, 1)
          : structAvg / 3,
      summary: "案例/场景题中展现了问题分析与方案构思的基本思路。",
      evidence: situationalRecords.slice(0, 1).map((r) =>
        makeEvidence(r, "场景案例"),
      ),
    },
    {
      key: "communication",
      score: structAvg / 3,
      summary:
        structAvg >= 2
          ? "表达整体清晰有条理，能说明关键观点。"
          : "表达有提升空间，建议加强结构化组织。",
      evidence: records.slice(-2).map((r) => makeEvidence(r, "沟通表达")),
    },
    {
      key: "self_awareness",
      score:
        interviewState.candidate_questions.length > 0 ? 0.65 : 0.45,
      summary:
        interviewState.candidate_questions.length > 0
          ? "反向提问环节展现了你对岗位的关注。"
          : "自我认知与反向提问环节覆盖有限。",
      evidence: [],
    },
  ];

  return specs.map((s) => ({
    dimension_key: s.key,
    dimension_name: DIMENSION_NAMES[s.key],
    summary: s.summary,
    band: toBand(s.score),
    evidence: s.evidence,
  }));
}

function buildNextActions(
  areas: ImprovementArea[],
  companyName: string,
): NextAction[] {
  const actions: NextAction[] = [
    {
      action: `针${companyName}岗位要求，整理 3 个 STAR 结构案例`,
      priority: "high",
      type: "practice",
    },
    {
      action: "完成一次 30 分钟模拟面试复述录音",
      priority: "medium",
      type: "retry_interview",
    },
  ];

  if (areas[0]) {
    actions.unshift({
      action: `重点补强「${areas[0].competency_name}」相关经历与表述`,
      priority: "high",
      type: "study",
    });
  }

  return actions.slice(0, 4);
}

function buildLearningResources(
  areas: ImprovementArea[],
): LearningResource[] {
  return areas.slice(0, 3).map((a) => ({
    competency_id: a.competency_id,
    resource_type: "practice" as const,
    title: `${a.competency_name} — 刻意练习`,
    reason: `针对「${a.current_observation.slice(0, 30)}…」的缺口`,
  }));
}

/** Step 7a — 规则引擎生成结构化报告草稿 */
export async function generateReportDraft(
  input: Step7aInput,
): Promise<EvaluationReportDraft> {
  const phases = completedPhases(input.interviewState);
  const isPartial =
    input.isPartialReport || phases.length < 4 || input.answerRecords.length < 5;

  const improvement_areas = await buildImprovementAreas(
    input.jobAnalysis,
    input.matchAnalysis,
    input.answerRecords,
  );
  const highlights = await buildHighlights(
    input.answerRecords,
    input.jobTitle,
  );
  const dimensions = buildDimensions(input);

  const internal_scores = Object.fromEntries(
    dimensions.map((d) => [d.dimension_key, d.band!]),
  ) as Record<DimensionKey, BandLevel>;

  const draft: EvaluationReportDraft = {
    report_id: `rpt_${input.sessionId}_${Date.now()}`,
    session_id: input.sessionId,
    generated_at: new Date().toISOString(),
    language: input.language === "en" ? "en" : "zh",
    is_partial: isPartial,
    completed_phases: phases,
    overall_match: {
      level: input.matchAnalysis.overall_match_level,
      summary: input.matchAnalysis.overall_match_summary,
    },
    highlights,
    improvement_areas,
    resume_suggestions: [
      "将「参与/协助」类表述改为含个人具体动作与结果的描述",
      "针对 JD must 级能力，在对应经历段落补充可验证细节",
      ...(input.resumeAnalysis.highlights.length
        ? [`突出「${input.resumeAnalysis.highlights[0]}」相关量化成果`]
        : []),
    ],
    interview_tips: [
      `针对 ${input.companyName}（${input.companyProfile.org_type}），准备结构化与案例类问题`,
      "回答前先列 2-3 要点；案例题先确认约束再展开方案",
      "准备 2-3 个针对团队/考核/培养机制的反向提问",
    ],
    learning_resources: buildLearningResources(improvement_areas),
    dimensions,
    internal_scores,
    next_actions: buildNextActions(improvement_areas, input.companyName),
    encouragement_draft: isPartial
      ? "感谢你完成本次模拟面试！虽然部分环节未全部覆盖，但你已经迈出了重要一步。针对性补强后再次练习，会更有把握。"
      : "感谢你认真完成本次模拟面试！每一次练习都是进步。按照报告建议逐步准备，你会越来越从容。",
  };

  // 可选 LLM 增强 overall summary
  if (isLlmAvailable() && input.answerRecords.length >= 3) {
    try {
      const enhanced = await chatJson<{ overall_summary: string }>([
        {
          role: "system",
          content:
            "你是面试评估助手。根据结构化数据输出 JSON：overall_summary（3-4句中文，中性专业，无分数无排名）。",
        },
        {
          role: "user",
          content: JSON.stringify({
            job: input.jobTitle,
            match: draft.overall_match,
            dimensions: draft.dimensions.map((d) => ({
              name: d.dimension_name,
              summary: d.summary,
            })),
            partial: isPartial,
          }),
        },
      ]);
      draft.overall_match.summary = enhanced.overall_summary;
    } catch {
      // 保留规则引擎输出
    }
  }

  return draft;
}
