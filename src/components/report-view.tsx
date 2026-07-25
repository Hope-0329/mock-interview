"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { EvaluationReport } from "@/lib/report/types";

interface ReportViewProps {
  accessToken: string;
  autoGenerate?: boolean;
}

export function ReportView({ accessToken, autoGenerate = false }: ReportViewProps) {
  const [report, setReport] = useState<EvaluationReport | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadReport = useCallback(async () => {
    const res = await fetch(`/api/sessions/${accessToken}/report/generate`);
    if (res.ok) {
      const data = await res.json();
      setReport(data.report);
      setShareUrl(data.shareUrl);
      return true;
    }
    return false;
  }, [accessToken]);

  const generate = useCallback(async () => {
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/sessions/${accessToken}/report/generate`,
        { method: "POST" },
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "生成失败");
        return;
      }
      setReport(data.report);
      setShareUrl(data.shareUrl);
    } catch {
      setError("网络错误");
    } finally {
      setGenerating(false);
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void (async () => {
      const exists = await loadReport();
      if (!exists && autoGenerate) {
        await generate();
      } else {
        setLoading(false);
        if (!exists) setError(null);
      }
    })();
  }, [loadReport, generate, autoGenerate]);

  async function copyShareLink() {
    if (!shareUrl) return;
    const full = `${window.location.origin}${shareUrl}`;
    await navigator.clipboard.writeText(full);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (loading || generating) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3">
        <p className="text-sm text-muted-foreground">
          {generating ? "正在生成评估报告…" : "加载中…"}
        </p>
        <p className="text-xs text-muted-foreground">
          Step 7a 结构化分析 → Step 7b 人性化润色
        </p>
      </div>
    );
  }

  if (error && !report) {
    return (
      <div className="space-y-4">
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button onClick={() => void generate()}>重新生成</Button>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-muted-foreground">报告尚未生成</p>
        <Button onClick={() => void generate()}>生成评估报告</Button>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      <header className="space-y-3">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-primary">评估报告</p>
          {report.is_partial && (
            <Badge variant="outline">阶段性简报</Badge>
          )}
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">
          模拟面试评估报告
        </h1>
        {shareUrl && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => void copyShareLink()}>
              {copied ? "已复制" : "复制分享链接"}
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link href={shareUrl} target="_blank">
                预览分享页
              </Link>
            </Button>
          </div>
        )}
      </header>

      {/* 整体匹配 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">整体匹配度</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed">{report.overall_match.summary}</p>
        </CardContent>
      </Card>

      {/* 六维度 */}
      <section className="space-y-3">
        <h2 className="text-base font-medium">六维度评估</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {report.dimensions.map((d) => (
            <Card key={d.dimension_key}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">
                  {d.dimension_name}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {d.summary}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* 亮点 */}
      {report.highlights.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-medium">亮点优势</h2>
          {report.highlights.map((h, i) => (
            <Card key={i}>
              <CardContent className="pt-4">
                <p className="text-sm font-medium">{h.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{h.description}</p>
              </CardContent>
            </Card>
          ))}
        </section>
      )}

      {/* 待提升 */}
      {report.improvement_areas.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-medium">待提升领域</h2>
          {report.improvement_areas.map((a) => (
            <Card key={a.competency_id}>
              <CardContent className="pt-4 space-y-2">
                <p className="text-sm font-medium">{a.competency_name}</p>
                <p className="text-sm text-muted-foreground">
                  {a.current_observation}
                </p>
                <p className="text-sm text-muted-foreground">
                  {a.expected_performance}
                </p>
                <ul className="list-disc pl-4 text-sm text-muted-foreground space-y-1">
                  {a.suggestions.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </section>
      )}

      {/* 建议 */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">简历优化建议</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc pl-4 text-sm text-muted-foreground space-y-1">
              {report.resume_suggestions.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">面试策略建议</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc pl-4 text-sm text-muted-foreground space-y-1">
              {report.interview_tips.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* 下一步 */}
      {report.next_actions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">建议下一步</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {report.next_actions.map((a, i) => (
                <li key={i} className="flex items-start gap-2 text-sm">
                  <Badge variant="outline" className="shrink-0 text-xs">
                    {a.priority === "high" ? "优先" : a.priority === "medium" ? "建议" : "可选"}
                  </Badge>
                  <span className="text-muted-foreground">{a.action}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* 鼓励语 */}
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="pt-6">
          <p className="text-sm leading-relaxed">{report.encouragement}</p>
        </CardContent>
      </Card>
    </div>
  );
}
