import type { CompanyProfile } from "@/lib/analysis/types";
import type { OrgType } from "@prisma/client";

export async function runStep4Company(input: {
  companyName: string;
  jobTitle: string;
  jdRawText: string;
  orgType: OrgType;
}): Promise<CompanyProfile> {
  const orgMap: Record<OrgType, string> = {
    ENTERPRISE: "enterprise",
    INSTITUTION: "institution",
    GOVERNMENT: "government",
    UNKNOWN: "unknown",
  };

  const cultureKeywords: string[] = [];
  if (/创新/.test(input.jdRawText)) cultureKeywords.push("创新");
  if (/团队|协作/.test(input.jdRawText)) cultureKeywords.push("协作");
  if (/责任|严谨|规范/.test(input.jdRawText)) cultureKeywords.push("严谨");

  return {
    name: input.companyName,
    org_type: orgMap[input.orgType],
    industry: "待补充",
    core_business: `${input.companyName} 相关业务`,
    culture_keywords: cultureKeywords.length ? cultureKeywords : ["专业", "务实"],
    interview_style_hints:
      input.orgType === "GOVERNMENT" || input.orgType === "INSTITUTION"
        ? ["结构化考察", "综合面谈"]
        : ["行为面试", "岗位能力考察"],
    data_source: "inferred",
    confidence: 0.5,
  };
}
