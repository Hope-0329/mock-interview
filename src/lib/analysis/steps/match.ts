import type {
  JobAnalysis,
  MatchAnalysis,
  ResumeAnalysis,
} from "@/lib/analysis/types";

export function runStep3Match(
  resume: ResumeAnalysis,
  job: JobAnalysis,
): MatchAnalysis {
  const resumeTagSet = new Set<string>();
  for (const exp of resume.experiences) {
    for (const t of exp.competency_tags) {
      if (t.confidence >= 0.5) resumeTagSet.add(t.competency_id);
    }
  }

  const mustReqs = job.competency_requirements.filter(
    (r) => r.priority === "must" || r.priority_score >= 4,
  );
  const checkList =
    mustReqs.length > 0 ? mustReqs : job.competency_requirements.slice(0, 5);

  let matched = 0;
  const match_matrix = checkList.map((req) => {
    const hit = resumeTagSet.has(req.competency_id);
    if (hit) matched++;
    return {
      competency_id: req.competency_id,
      match_status: hit
        ? ("matched" as const)
        : ("missing" as const),
    };
  });

  const ratio = checkList.length ? matched / checkList.length : 0;
  let overall_match_level: MatchAnalysis["overall_match_level"] = "medium";
  if (ratio >= 0.6) overall_match_level = "high";
  else if (ratio >= 0.3) overall_match_level = "medium";
  else if (ratio > 0) overall_match_level = "low";
  else overall_match_level = "mismatched";

  const summaries: Record<MatchAnalysis["overall_match_level"], string> = {
    high: "你的经历与岗位核心能力要求重合度较高，具备较好的匹配基础。",
    medium: "你与岗位有一定匹配基础，部分核心能力需要在面试中进一步展示。",
    low: "你与岗位的直接重合度有限，建议重点呈现可迁移能力。",
    mismatched:
      "当前经历与岗位方向差异较大，本次面试将侧重可迁移能力与学习潜力。",
  };

  return {
    overall_match_level,
    overall_match_summary: summaries[overall_match_level],
    match_matrix,
    transferable_strengths: resume.experiences
      .flatMap((e) => e.competency_tags.map((t) => t.competency_id))
      .slice(0, 3),
  };
}
