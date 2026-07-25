import mammoth from "mammoth";

export async function parseResumeFile(
  buffer: Buffer,
  fileType: "pdf" | "docx",
): Promise<string> {
  if (fileType === "docx") {
    const result = await mammoth.extractRawText({ buffer });
    return result.value.trim();
  }

  // pdf-parse 仅服务端动态加载
  const pdfParse = (await import("pdf-parse")).default;
  const data = await pdfParse(buffer);
  return data.text.trim();
}

export function detectResumeFileType(
  filename: string,
): "pdf" | "docx" | null {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".pdf")) return "pdf";
  if (lower.endsWith(".docx")) return "docx";
  return null;
}
