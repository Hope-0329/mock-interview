/**
 * JD 文本拆解 — Step 0 辅助
 * 支持企业/事业/政府常见段落标题
 */

const RESPONSIBILITY_HEADERS = [
  "工作内容",
  "岗位职责",
  "职责描述",
  "职位描述",
  "主要工作",
];

const REQUIREMENT_HEADERS = [
  "任职要求",
  "任职资格",
  "岗位要求",
  "职位要求",
  "招聘条件",
  "基本要求",
];

export interface ParsedJd {
  responsibilities: string[];
  requirements: string[];
  orgTypeHint: "enterprise" | "institution" | "government" | "unknown";
}

function extractBullets(block: string): string[] {
  return block
    .split(/\n+/)
    .map((line) =>
      line
        .replace(/^[\s\d]+[.、)）]\s*/, "")
        .replace(/^[-•*·]\s*/, "")
        .trim(),
    )
    .filter((line) => line.length >= 4);
}

function splitByHeader(text: string, headers: string[]): string[] {
  for (const header of headers) {
    const regex = new RegExp(
      `(?:^|\\n)\\s*【?${header}】?\\s*[:：]?\\s*\\n`,
      "i",
    );
    const match = text.match(regex);
    if (match?.index !== undefined) {
      const start = match.index + match[0].length;
      let end = text.length;
      for (const other of [...RESPONSIBILITY_HEADERS, ...REQUIREMENT_HEADERS]) {
        if (other === header) continue;
        const next = text.slice(start).search(
          new RegExp(`\\n\\s*【?${other}】?`, "i"),
        );
        if (next >= 0) end = Math.min(end, start + next);
      }
      return extractBullets(text.slice(start, end));
    }
  }
  return [];
}

function inferOrgType(text: string): ParsedJd["orgTypeHint"] {
  if (/公务员|事业单位|编制|科级|处级|政府/.test(text)) return "government";
  if (/医院|学校|大学|研究院|事业单位/.test(text)) return "institution";
  if (/有限公司|股份|集团|互联网|融资/.test(text)) return "enterprise";
  return "unknown";
}

export function parseJdRawText(jdRawText: string): ParsedJd {
  let responsibilities = splitByHeader(jdRawText, RESPONSIBILITY_HEADERS);
  let requirements = splitByHeader(jdRawText, REQUIREMENT_HEADERS);

  // 未能按标题拆分：按空行分两段或整段作为职责
  if (responsibilities.length === 0 && requirements.length === 0) {
    const parts = jdRawText.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      responsibilities = extractBullets(parts[0]!);
      requirements = extractBullets(parts.slice(1).join("\n"));
    } else {
      responsibilities = extractBullets(jdRawText);
    }
  }

  if (requirements.length === 0 && responsibilities.length > 4) {
    const mid = Math.ceil(responsibilities.length / 2);
    requirements = responsibilities.slice(mid);
    responsibilities = responsibilities.slice(0, mid);
  }

  return {
    responsibilities,
    requirements,
    orgTypeHint: inferOrgType(jdRawText),
  };
}

export function validateStep0(input: {
  companyName: string;
  jobTitle: string;
  jdRawText: string;
  resumeText: string;
}): {
  valid: boolean;
  errors: Array<{ field: string; message: string }>;
  warnings: Array<{ field: string; message: string }>;
  responsibilities: string[];
  requirements: string[];
} {
  const errors: Array<{ field: string; message: string }> = [];
  const warnings: Array<{ field: string; message: string }> = [];

  if (!input.companyName.trim()) {
    errors.push({ field: "companyName", message: "请填写公司或单位名称" });
  }
  if (!input.jobTitle.trim()) {
    errors.push({ field: "jobTitle", message: "请填写岗位名称" });
  }

  const parsed = parseJdRawText(input.jdRawText);
  const resp = parsed.responsibilities;
  const req = parsed.requirements;

  if (resp.length + req.length === 0) {
    errors.push({
      field: "jdRawText",
      message: "无法从 JD 中识别职责或要求，请检查内容或手动补充",
    });
  } else if (resp.length + req.length < 2) {
    warnings.push({
      field: "jdRawText",
      message: "JD 信息较少，分析结果可能不够精确",
    });
  }

  if (!input.resumeText || input.resumeText.trim().length < 50) {
    errors.push({
      field: "resume",
      message: "请上传简历或粘贴至少 50 字的简历文本",
    });
  } else if (input.resumeText.trim().length < 100) {
    warnings.push({
      field: "resume",
      message: "简历内容较短，建议补充更多经历细节",
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    responsibilities: resp,
    requirements: req,
  };
}
