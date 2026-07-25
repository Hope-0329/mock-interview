import type { JobAnalysis, CompetencyRequirement } from "@/lib/analysis/types";
import {
  getCompetencyName,
  mapSentenceToCompetencies,
} from "@/lib/analysis/keyword-mapper";
import { chatJson, isLlmAvailable } from "@/lib/llm/client";

function priorityFromSentence(s: string): CompetencyRequirement["priority"] {
  if (/必须|必备|硬性/.test(s)) return "must";
  if (/优先|加分|了解/.test(s)) return "nice_to_have";
  return "important";
}

function priorityScore(p: CompetencyRequirement["priority"]): number {
  if (p === "must") return 3;
  if (p === "important") return 2;
  return 1;
}

export async function runStep2Jd(input: {
  jobTitle: string;
  responsibilities: string[];
  requirements: string[];
  jdRawText: string;
}): Promise<JobAnalysis> {
  const sentences = [...input.responsibilities, ...input.requirements];
  const merged = new Map<string, CompetencyRequirement>();

  for (const sentence of sentences) {
    const tags = await mapSentenceToCompetencies(sentence);
    const priority = priorityFromSentence(sentence);
    for (const tag of tags) {
      const existing = merged.get(tag.competency_id);
      const score = priorityScore(priority);
      if (existing) {
        existing.priority_score += score;
        existing.source_sentences.push(sentence);
        existing.mapping_confidence = Math.max(
          existing.mapping_confidence,
          tag.confidence,
        );
      } else {
        merged.set(tag.competency_id, {
          competency_id: tag.competency_id,
          name: tag.name,
          priority,
          priority_score: score,
          source_sentences: [sentence],
          mapping_confidence: tag.confidence,
        });
      }
    }
  }

  // 无映射时使用默认标签
  if (merged.size === 0) {
    for (const id of [
      "exec_project_delivery",
      "prof_domain_knowledge",
      "comm_structured_expression",
    ]) {
      merged.set(id, {
        competency_id: id,
        name: await getCompetencyName(id),
        priority: "important",
        priority_score: 2,
        source_sentences: [input.jobTitle],
        mapping_confidence: 0.5,
      });
    }
  }

  const competency_requirements = [...merged.values()].map((r) => ({
    ...r,
    priority:
      r.priority_score >= 6
        ? ("must" as const)
        : r.priority_score >= 3
          ? ("important" as const)
          : ("nice_to_have" as const),
  }));

  competency_requirements.sort((a, b) => b.priority_score - a.priority_score);

  if (isLlmAvailable()) {
    try {
      const llm = await chatJson<{ ideal_candidate_summary: string; core_problem: string }>([
        {
          role: "system",
          content: "输出 JSON：ideal_candidate_summary（1段话）, core_problem（1句）",
        },
        {
          role: "user",
          content: `岗位：${input.jobTitle}\nJD：\n${input.jdRawText.slice(0, 3000)}`,
        },
      ]);
      return {
        job_profile: {
          core_problem: llm.core_problem,
          role_level: "unknown",
          role_type: "individual_contributor",
        },
        competency_requirements,
        ideal_candidate_summary: llm.ideal_candidate_summary,
      };
    } catch {
      // fallback below
    }
  }

  return {
    job_profile: {
      core_problem: `胜任 ${input.jobTitle} 的核心工作挑战`,
      role_level: "unknown",
      role_type: "individual_contributor",
    },
    competency_requirements,
    ideal_candidate_summary: `该岗位需要具备 ${competency_requirements
      .slice(0, 3)
      .map((c) => c.name)
      .join("、")} 等能力的候选人。`,
  };
}
