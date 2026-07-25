import { z } from "zod";

export const interviewerStyleSchema = z.enum([
  "COACH",
  "FORMAL",
  "STRESS",
  "STRUCTURED",
]);

export const createSessionSchema = z.object({
  companyName: z.string().min(1, "请填写公司或单位名称"),
  jobTitle: z.string().min(1, "请填写岗位名称"),
  department: z.string().optional(),
  jdRawText: z.string().min(20, "JD 内容过短，请粘贴完整岗位描述"),
  resumeText: z.string().optional(),
  interviewerStyle: interviewerStyleSchema.default("COACH"),
  estimatedDurationMin: z.coerce.number().int().min(25).max(45).default(35),
});

export type CreateSessionInput = z.infer<typeof createSessionSchema>;

export interface Step0Result {
  valid: boolean;
  errors: Array<{ field: string; message: string }>;
  warnings: Array<{ field: string; message: string }>;
  responsibilities: string[];
  requirements: string[];
  resumeText: string;
}
