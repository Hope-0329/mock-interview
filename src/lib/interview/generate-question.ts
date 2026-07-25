import type {
  InterviewStrategy,
  JobAnalysis,
  ResumeAnalysis,
} from "@/lib/analysis/types";
import type {
  FollowUpDecision,
  GeneratedQuestion,
  InterviewState,
} from "@/lib/interview/types";
import { generateQuestionId } from "@/lib/interview/state";
import {
  buildVariableContext,
  getCandidateQuestionPrompt,
  getFollowUpText,
  pickTemplate,
  renderTemplate,
} from "@/lib/interview/question-bank";
import type { QuestionType } from "@/lib/interview/types";

function depthFromLayer(layer: GeneratedQuestion["depth_layer"]): number {
  return parseInt(layer.slice(1), 10) || 0;
}

export async function generateQuestion(input: {
  strategy: InterviewStrategy;
  resumeAnalysis: ResumeAnalysis;
  jobAnalysis: JobAnalysis;
  companyName: string;
  jobTitle: string;
  state: InterviewState;
  decision: FollowUpDecision | null;
}): Promise<GeneratedQuestion> {
  const { state, strategy, decision } = input;
  const phase = state.current_phase;
  const vars = buildVariableContext({
    strategy,
    resumeAnalysis: input.resumeAnalysis,
    jobTitle: input.jobTitle,
    companyName: input.companyName,
    coreProblem: input.jobAnalysis.job_profile.core_problem,
  });

  // 候选人提问阶段
  if (phase === "candidate_questions") {
    const text = await getCandidateQuestionPrompt();
    return {
      question_id: generateQuestionId(),
      phase,
      competency_ids: ["comm_structured_expression"],
      question_type: "open",
      depth_layer: "L0",
      question_text: text,
      variables_used: vars,
      estimated_answer_min: 3,
    };
  }

  // 6c 指定 follow_up
  if (
    decision?.action === "follow_up" ||
    decision?.action === "encourage_and_simplify"
  ) {
    const layer =
      (decision.next_depth_layer as "L1" | "L2" | "L3") ?? "L1";
    const followText = await getFollowUpText(layer, vars);
    return {
      question_id: generateQuestionId(),
      phase,
      competency_ids: [],
      question_type: "follow_up",
      depth_layer: layer,
      question_text: followText,
      variables_used: vars,
      estimated_answer_min: 2,
    };
  }

  // 选题
  let competencyId: string | undefined;
  let questionType: QuestionType | undefined;

  if (phase === "competency_assessment") {
    const plan = strategy.competency_exam_plan.find(
      (p) =>
        (state.competency_questions_asked[p.competency_id] ?? 0) <
        p.max_questions,
    );
    if (plan) {
      competencyId = plan.competency_id;
      questionType = plan.question_type as QuestionType;
    }
  }

  const askedTemplateIds = state.asked_question_ids
    .filter((id) => id.startsWith("tpl_"))
    .map((id) => id.replace("tpl_", ""));

  const template = await pickTemplate({
    phase,
    questionType,
    competencyId,
    askedTemplateIds,
  });

  let questionText: string;
  let templateId: string | undefined;
  let competencyIds: string[] = competencyId ? [competencyId] : [];

  if (template) {
    questionText = renderTemplate(template, vars);
    templateId = template.template_id;
    competencyIds = template.competency_ids;
  } else if (phase === "self_intro") {
    questionText =
      "可以再展开说说你最自豪的一段经历吗？具体做了什么、结果如何？";
  } else if (phase === "resume_deep_dive") {
    questionText = `请具体说说你在 ${vars.experience} 中的角色和职责，以及最有代表性的成果。`;
  } else {
    questionText = `结合 ${input.jobTitle} 的要求，请分享一个能体现你核心能力的具体案例。`;
  }

  const depthLayer = state.current_depth_layer;

  return {
    question_id: generateQuestionId(),
    phase,
    competency_ids: competencyIds,
    question_type: (questionType ?? template?.question_type ?? "open") as QuestionType,
    depth_layer: depthLayer,
    question_text: questionText,
    template_id: templateId,
    variables_used: vars,
    related_experience_id: input.resumeAnalysis.experiences[0]?.id,
    estimated_answer_min: template?.estimated_answer_min ?? 2,
  };
}

export function shouldEndPhase(
  state: InterviewState,
  strategy: InterviewStrategy,
): boolean {
  const phasePlan = strategy.phase_plan.find(
    (p) => p.phase === state.current_phase,
  );
  const maxQuestions =
    state.current_phase === "self_intro"
      ? 2
      : state.current_phase === "resume_deep_dive"
        ? 4
        : state.current_phase === "competency_assessment"
          ? 6
          : 2;

  if (state.phase_question_count >= maxQuestions) return true;

  const phaseStart = state.phase_start_times[state.current_phase];
  if (phaseStart && phasePlan) {
    const elapsed = (Date.now() - new Date(phaseStart).getTime()) / 60000;
    if (elapsed >= phasePlan.duration_min) return true;
  }

  return false;
}

export function depthNumber(layer: string): number {
  return depthFromLayer(layer as GeneratedQuestion["depth_layer"]);
}
