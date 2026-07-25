/** Step 7b 后处理 — 扫描并移除禁止词汇 */

const FORBIDDEN_PATTERNS: Array<[RegExp, string]> = [
  [/\bstrong\b/gi, "较好"],
  [/\badequate\b/gi, "基础"],
  [/\bneeds_work\b/gi, "待加强"],
  [/\binsufficient\b/gi, "待完善"],
  [/\bweak\b/gi, "有提升空间"],
  [/给你打\s*\d+\s*分/g, ""],
  [/中等偏上|下游|前\s*\d+\s*%/g, ""],
  [/比大多数候选人/g, ""],
  [/你不适合这个岗位/g, "目前与 JD 核心要求的重合度还有差距"],
  [/肯定.*通过面试|一定能过/g, "做好针对性准备后会更有把握"],
  [/这回答很差|不行/g, "这部分还有提升空间"],
];

export function sanitizeUserText(text: string): string {
  let result = text;
  for (const [pattern, replacement] of FORBIDDEN_PATTERNS) {
    result = result.replace(pattern, replacement);
  }
  return result.replace(/\s{2,}/g, " ").trim();
}

export function sanitizeReportText<T extends Record<string, unknown>>(
  obj: T,
): T {
  const json = JSON.stringify(obj);
  return JSON.parse(sanitizeUserText(json)) as T;
}
