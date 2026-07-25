import type { AnalysisTaskStep } from "@prisma/client";

/**
 * 分析阶段串行队列顺序（不并行 LLM，省 2G 内存）
 * Step 0 在创建 session API 同步完成
 */
export const ANALYSIS_PIPELINE: AnalysisTaskStep[] = [
  "STEP_1_RESUME",
  "STEP_2_JD",
  "STEP_4_COMPANY",
  "STEP_3_MATCH",
  "STEP_5_STRATEGY",
];

export const ANALYSIS_STEP_LABELS: Record<AnalysisTaskStep, string> = {
  STEP_0_VALIDATE: "输入校验",
  STEP_1_RESUME: "简历解析",
  STEP_2_JD: "岗位能力拆解",
  STEP_4_COMPANY: "组织调研",
  STEP_3_MATCH: "能力匹配",
  STEP_5_STRATEGY: "面试策略",
};

export function analysisStepSortOrder(step: AnalysisTaskStep): number {
  const order: AnalysisTaskStep[] = [
    "STEP_0_VALIDATE",
    ...ANALYSIS_PIPELINE,
  ];
  return order.indexOf(step);
}
