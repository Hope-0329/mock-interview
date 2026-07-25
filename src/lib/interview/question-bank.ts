import { loadQuestionBank } from "@/lib/data/load-yaml";
import type { QuestionTemplate } from "@/types/question-bank";
import type { InterviewStrategy, ResumeAnalysis } from "@/lib/analysis/types";
import type { PipelinePhase, QuestionType } from "@/lib/interview/types";

let templatesCache: QuestionTemplate[] | null = null;

async function getTemplates(): Promise<QuestionTemplate[]> {
  if (!templatesCache) {
    const bank = await loadQuestionBank();
    templatesCache = bank.templates;
  }
  return templatesCache;
}

function fillVariables(
  text: string,
  vars: Record<string, string>,
): string {
  let result = text;
  for (const [key, value] of Object.entries(vars)) {
    result = result.replace(new RegExp(`\\{${key}\\}`, "g"), value);
  }
  return result.replace(/\{[^}]+\}/g, "相关事项");
}

export function buildVariableContext(input: {
  strategy: InterviewStrategy;
  resumeAnalysis: ResumeAnalysis;
  jobTitle: string;
  companyName: string;
  coreProblem?: string;
}): Record<string, string> {
  const sv = input.strategy.scenario_variables;
  const firstExp = input.resumeAnalysis.experiences[0];
  const highlight = input.resumeAnalysis.highlights[0] ?? "一段重要经历";

  const stakeholders = sv.stakeholders;
  const stakeholderStr = Array.isArray(stakeholders)
    ? stakeholders[0]?.toString() ?? "相关方"
    : String(stakeholders ?? "相关方");

  return {
    company_name: input.companyName,
    job_title: input.jobTitle,
    core_problem: String(sv.core_problem ?? input.coreProblem ?? "核心工作挑战"),
    business_object: String(sv.key_metrics?.[0] ?? "负责的核心工作"),
    experience: firstExp
      ? `${firstExp.company}的${firstExp.title}`
      : "上一段工作经历",
    stakeholder: stakeholderStr,
    highlight_item: highlight,
    self_claimed_strength: input.resumeAnalysis.skills_claimed[0] ?? "学习能力",
    past_experience: firstExp?.company ?? "过往经历",
    team_context: "团队",
    challenging_goal: String(sv.core_problem ?? "一项有挑战的目标"),
    core_metric: String(sv.key_metrics?.[0] ?? "关键指标"),
  };
}

export async function pickTemplate(input: {
  phase: PipelinePhase;
  questionType?: QuestionType;
  competencyId?: string;
  askedTemplateIds: string[];
}): Promise<QuestionTemplate | null> {
  const templates = await getTemplates();
  let candidates = templates.filter(
    (t) => !input.askedTemplateIds.includes(t.template_id),
  );

  if (input.competencyId) {
    const byComp = candidates.filter((t) =>
      t.competency_ids.includes(input.competencyId!),
    );
    if (byComp.length) candidates = byComp;
  }

  if (input.questionType) {
    const byType = candidates.filter(
      (t) => t.question_type === input.questionType,
    );
    if (byType.length) candidates = byType;
  }

  // 阶段默认题型
  if (input.phase === "self_intro") {
    const open = candidates.filter((t) => t.question_type === "open");
    if (open.length) candidates = open;
  } else if (input.phase === "candidate_questions") {
    return null;
  } else if (input.phase === "competency_assessment" && !input.questionType) {
    const mixed = candidates.filter((t) =>
      ["behavioral", "situational", "knowledge"].includes(t.question_type),
    );
    if (mixed.length) candidates = mixed;
  }

  if (!candidates.length) return templates[0] ?? null;
  return candidates[Math.floor(Math.random() * candidates.length)]!;
}

export function renderTemplate(
  template: QuestionTemplate,
  vars: Record<string, string>,
): string {
  return fillVariables(template.template_text, vars);
}

export async function getFollowUpText(
  layer: "L1" | "L2" | "L3",
  vars: Record<string, string>,
): Promise<string> {
  const bank = await loadQuestionBank();
  const layers = bank.follow_up_layers[layer] ?? bank.follow_up_layers.L1 ?? [];
  const pick = layers[Math.floor(Math.random() * layers.length)] ?? "能再具体说说吗？";
  return fillVariables(pick, vars);
}

export async function getCandidateQuestionPrompt(): Promise<string> {
  const bank = await loadQuestionBank();
  const hints = bank.candidate_question_hints;
  const hint = hints[Math.floor(Math.random() * hints.length)] ?? "团队工作方式";
  return `好的，经历和能力部分我们先聊到这里。

现在换你问我——关于这个岗位、团队或组织，你有什么想了解的？比如：${hint}。`;
}
