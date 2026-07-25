"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface FieldError {
  field: string;
  message: string;
}

const fieldClass =
  "rounded-lg border-slate-300 focus:border-brand-500 focus:ring-1 focus:ring-brand-500";

const cardClass = "border-slate-200 shadow-none rounded-xl";

export function SessionForm() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [warnings, setWarnings] = useState<FieldError[]>([]);

  const [companyName, setCompanyName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [department, setDepartment] = useState("");
  const [jdRawText, setJdRawText] = useState("");
  const [resumeText, setResumeText] = useState("");
  const [interviewerStyle, setInterviewerStyle] = useState("COACH");
  const [estimatedDurationMin, setEstimatedDurationMin] = useState("35");
  const [resumeFileName, setResumeFileName] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrors([]);
    setWarnings([]);

    const formData = new FormData();
    formData.set("companyName", companyName);
    formData.set("jobTitle", jobTitle);
    formData.set("department", department);
    formData.set("jdRawText", jdRawText);
    formData.set("resumeText", resumeText);
    formData.set("interviewerStyle", interviewerStyle);
    formData.set("estimatedDurationMin", estimatedDurationMin);

    const file = fileRef.current?.files?.[0];
    if (file) formData.set("resume", file);

    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        setErrors(data.errors ?? [{ field: "_", message: data.error }]);
        setWarnings(data.warnings ?? []);
        return;
      }

      if (data.warnings?.length) setWarnings(data.warnings);
      router.push(data.redirectUrl);
    } catch {
      setErrors([{ field: "_", message: "网络错误，请稍后重试" }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <form onSubmit={handleSubmit} className="space-y-6">
        {errors.length > 0 && (
          <Alert className="border-red-200 bg-red-50 text-red-700">
            <AlertDescription>
              <ul className="list-disc space-y-1 pl-4">
                {errors.map((e, i) => (
                  <li key={i}>{e.message}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        {warnings.length > 0 && (
          <Alert className="border-amber-200 bg-amber-50 text-amber-700">
            <AlertDescription>
              <ul className="list-disc space-y-1 pl-4">
                {warnings.map((w, i) => (
                  <li key={i}>{w.message}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        <Card className={cardClass}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-slate-700">
              岗位信息
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="companyName">公司 / 单位名称</Label>
                <Input
                  id="companyName"
                  className={fieldClass}
                  placeholder="例：某科技有限公司"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="jobTitle">岗位名称</Label>
                <Input
                  id="jobTitle"
                  className={fieldClass}
                  placeholder="例：产品经理"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="department">部门（可选）</Label>
              <Input
                id="department"
                className={fieldClass}
                placeholder="例：产品部"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="jdRawText">岗位描述（JD）</Label>
              <Textarea
                id="jdRawText"
                placeholder="粘贴完整 JD，包含工作内容与任职要求…"
                className={`min-h-[200px] font-mono text-sm ${fieldClass}`}
                value={jdRawText}
                onChange={(e) => setJdRawText(e.target.value)}
                required
              />
            </div>
          </CardContent>
        </Card>

        <Card className={cardClass}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-slate-700">
              你的简历
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="resume">上传简历（PDF / DOCX）</Label>
              <Input
                id="resume"
                ref={fileRef}
                type="file"
                accept=".pdf,.docx"
                className={fieldClass}
                onChange={(e) =>
                  setResumeFileName(e.target.files?.[0]?.name ?? null)
                }
              />
              {resumeFileName && (
                <p className="text-xs text-muted-foreground">
                  已选择：{resumeFileName}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="resumeText">或直接粘贴简历文本</Label>
              <Textarea
                id="resumeText"
                placeholder="若无文件，可粘贴简历全文…"
                className={`min-h-[120px] text-sm ${fieldClass}`}
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card className={cardClass}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-slate-700">
              面试偏好
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>面试官风格</Label>
              <Select
                value={interviewerStyle}
                onValueChange={setInterviewerStyle}
              >
                <SelectTrigger className={fieldClass}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="COACH">教练型（温和引导）</SelectItem>
                  <SelectItem value="FORMAL">正式型</SelectItem>
                  <SelectItem value="STRUCTURED">结构化</SelectItem>
                  <SelectItem value="STRESS">压力型</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>预计时长</Label>
              <Select
                value={estimatedDurationMin}
                onValueChange={setEstimatedDurationMin}
              >
                <SelectTrigger className={fieldClass}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="25">约 25 分钟</SelectItem>
                  <SelectItem value="35">约 35 分钟</SelectItem>
                  <SelectItem value="45">约 45 分钟</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Button
          type="submit"
          size="lg"
          className="h-12 w-full rounded-xl bg-accent-500 text-base font-semibold text-white transition-all duration-200 hover:bg-accent-600"
          disabled={loading}
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              正在提交…
            </span>
          ) : (
            "开始分析，准备面试"
          )}
        </Button>
      </form>
    </div>
  );
}
