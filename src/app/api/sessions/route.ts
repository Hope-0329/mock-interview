import { NextRequest, NextResponse } from "next/server";
import type { OrgType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { validateStep0 } from "@/lib/jd/parse";
import {
  detectResumeFileType,
  parseResumeFile,
} from "@/lib/resume/parse";
import {
  enqueueAnalysisTasks,
  triggerAnalysisWorker,
} from "@/lib/analysis/worker";
import { interviewerStyleSchema } from "@/lib/validation/session";

function mapOrgType(
  hint: "enterprise" | "institution" | "government" | "unknown",
): OrgType {
  const map: Record<typeof hint, OrgType> = {
    enterprise: "ENTERPRISE",
    institution: "INSTITUTION",
    government: "GOVERNMENT",
    unknown: "UNKNOWN",
  };
  return map[hint];
}

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();

    const companyName = String(form.get("companyName") ?? "").trim();
    const jobTitle = String(form.get("jobTitle") ?? "").trim();
    const department = String(form.get("department") ?? "").trim() || null;
    const jdRawText = String(form.get("jdRawText") ?? "").trim();
    let resumeText = String(form.get("resumeText") ?? "").trim();

    const styleRaw = String(form.get("interviewerStyle") ?? "COACH");
    const durationRaw = String(form.get("estimatedDurationMin") ?? "35");

    const styleResult = interviewerStyleSchema.safeParse(styleRaw);
    const interviewerStyle = styleResult.success ? styleResult.data : "COACH";
    const estimatedDurationMin = Math.min(
      45,
      Math.max(25, parseInt(durationRaw, 10) || 35),
    );

    // 简历文件解析
    let resumeFileName: string | null = null;
    let resumeFileType: string | null = null;
    const resumeFile = form.get("resume");

    if (resumeFile instanceof File && resumeFile.size > 0) {
      const fileType = detectResumeFileType(resumeFile.name);
      if (!fileType) {
        return NextResponse.json(
          { error: "仅支持 PDF 或 DOCX 格式简历" },
          { status: 400 },
        );
      }
      const buffer = Buffer.from(await resumeFile.arrayBuffer());
      resumeText = await parseResumeFile(buffer, fileType);
      resumeFileName = resumeFile.name;
      resumeFileType = fileType;
    }

    const step0 = validateStep0({
      companyName,
      jobTitle,
      jdRawText,
      resumeText,
    });

    if (!step0.valid) {
      return NextResponse.json(
        {
          error: "输入校验未通过",
          errors: step0.errors,
          warnings: step0.warnings,
        },
        { status: 422 },
      );
    }

    const { parseJdRawText } = await import("@/lib/jd/parse");
    const parsedJd = parseJdRawText(jdRawText);

    const session = await prisma.session.create({
      data: {
        status: "ANALYZING",
        companyName,
        department,
        jobTitle,
        responsibilities: step0.responsibilities,
        requirements: step0.requirements,
        jdRawText,
        orgType: mapOrgType(parsedJd.orgTypeHint),
        resumeFileName,
        resumeFileType,
        resumeText,
        interviewerStyle,
        estimatedDurationMin,
      },
    });

    // Step 0 记录为已完成
    await prisma.analysisTask.create({
      data: {
        sessionId: session.id,
        step: "STEP_0_VALIDATE",
        sortOrder: 0,
        status: "COMPLETED",
        result: {
          warnings: step0.warnings,
          responsibilities: step0.responsibilities,
          requirements: step0.requirements,
        },
        startedAt: new Date(),
        completedAt: new Date(),
      },
    });

    await enqueueAnalysisTasks(session.id);
    triggerAnalysisWorker(session.id);

    return NextResponse.json(
      {
        accessToken: session.accessToken,
        status: session.status,
        warnings: step0.warnings,
        redirectUrl: `/session/${session.accessToken}/prepare`,
      },
      { status: 201 },
    );
  } catch (err) {
    console.error("[POST /api/sessions]", err);
    return NextResponse.json(
      { error: "创建会话失败，请稍后重试" },
      { status: 500 },
    );
  }
}
