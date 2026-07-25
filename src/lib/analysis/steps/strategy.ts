import type {
  InterviewStrategy,
  JobAnalysis,
  MatchAnalysis,
} from "@/lib/analysis/types";

export function runStep5Strategy(input: {
  jobTitle: string;
  companyName: string;
  job: JobAnalysis;
  match: MatchAnalysis;
  estimatedDurationMin: number;
}): InterviewStrategy {
  const competency_exam_plan = input.job.competency_requirements
    .slice(0, 8)
    .map((req, i) => ({
      competency_id: req.competency_id,
      priority: i + 1,
      question_type:
        req.competency_id.startsWith("prof_") ? "knowledge" : "behavioral",
      max_questions: req.priority === "must" ? 2 : 1,
    }));

  return {
    phase_plan: [
      { phase: "self_intro", duration_min: 4 },
      { phase: "resume_deep_dive", duration_min: 12 },
      { phase: "competency_assessment", duration_min: 14 },
      { phase: "candidate_questions", duration_min: 4 },
    ],
    competency_exam_plan,
    scenario_variables: {
      company_name: input.companyName,
      job_title: input.jobTitle,
      core_problem: input.job.job_profile.core_problem,
      key_metrics: [],
      stakeholders: [],
    },
    estimated_duration_min: input.estimatedDurationMin,
  };
}
