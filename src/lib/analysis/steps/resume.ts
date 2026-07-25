import type { ResumeAnalysis } from "@/lib/analysis/types";
import { mapSentenceToCompetencies } from "@/lib/analysis/keyword-mapper";
import { chatJson, isLlmAvailable } from "@/lib/llm/client";

function splitExperiences(text: string): ResumeAnalysis["experiences"] {
  const blocks = text.split(/\n(?=[\u4e00-\u9fa5a-zA-Z].{0,20?(?:公司|集团|银行|医院|学校|大学|研究院|中心|局|厂|店|所))/);
  const experiences: ResumeAnalysis["experiences"] = [];

  blocks.forEach((block, i) => {
    const lines = block.trim().split("\n").filter(Boolean);
    if (lines.length < 2) return;

    const header = lines[0]!;
    const description = lines.slice(1).join(" ");
    if (description.length < 15) return;

    const titleMatch = header.match(
      /(.+?(?:公司|集团|银行|医院|学校|大学|研究院|中心|局|厂|店|所))\s*[-|｜|/]?\s*(.+)/,
    );

    experiences.push({
      id: `exp_${String(i + 1).padStart(3, "0")}`,
      company: titleMatch?.[1]?.trim() ?? header.slice(0, 30),
      title: titleMatch?.[2]?.trim() ?? "未识别职位",
      description,
      competency_tags: [],
      evidence_strength: description.length > 120 ? "medium" : "weak",
    });
  });

  if (experiences.length === 0) {
    experiences.push({
      id: "exp_001",
      company: "未识别",
      title: "综合经历",
      description: text.slice(0, 800),
      competency_tags: [],
      evidence_strength: "weak",
    });
  }

  return experiences.slice(0, 5);
}

export async function runStep1Resume(
  resumeText: string,
  jobTitle: string,
): Promise<ResumeAnalysis> {
  if (isLlmAvailable()) {
    try {
      const result = await chatJson<ResumeAnalysis>([
        {
          role: "system",
          content:
            "你是简历解析器。输出 JSON：experiences[](id,company,title,description,competency_tags[],evidence_strength,parse_confidence),skills_claimed[],highlights[]。competency_id 使用 snake_case 通用能力标签。",
        },
        {
          role: "user",
          content: `岗位：${jobTitle}\n\n简历：\n${resumeText.slice(0, 6000)}`,
        },
      ]);
      return { ...result, parse_confidence: result.parse_confidence ?? 0.8 };
    } catch {
      // 降级规则引擎
    }
  }

  const experiences = splitExperiences(resumeText);
  for (const exp of experiences) {
    const tags = await mapSentenceToCompetencies(exp.description);
    exp.competency_tags = tags.map((t) => ({
      competency_id: t.competency_id,
      confidence: t.confidence,
    }));
  }

  const allText = resumeText.slice(0, 2000);
  const globalTags = await mapSentenceToCompetencies(allText);

  return {
    experiences,
    skills_claimed: globalTags.map((t) => t.name),
    highlights: experiences.slice(0, 2).map((e) => `${e.company} - ${e.title}`),
    parse_confidence: experiences.length > 1 ? 0.65 : 0.5,
  };
}
