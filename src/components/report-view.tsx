"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { EvaluationReport } from "@/lib/report/types";

const MATCH_COLORS: Record<string, string> = {
  high: "#059669",
  medium: "#2563eb",
  low: "#d97706",
  mismatched: "#dc2626",
};
const MATCH_PERCENTS: Record<string, number> = {
  high: 85,
  medium: 60,
  low: 35,
  mismatched: 15,
};
const MATCH_LABELS: Record<string, string> = {
  high: "高",
  medium: "中",
  low: "低",
  mismatched: "低",
};

const BAND_STYLE: Record<string, { bg: string; label: string; width: string }> = {
  strong: { bg: "bg-emerald-50 text-emerald-700", label: "优秀", width: "85%" },
  adequate: { bg: "bg-blue-50 text-blue-700", label: "良好", width: "60%" },
  needs_work: { bg: "bg-amber-50 text-amber-700", label: "待提升", width: "35%" },
};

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
  const [openPanels, setOpenPanels] = useState<Record<string, boolean>>({});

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
          <div className="print-hidden flex gap-2">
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
        <CardContent className="flex flex-col items-center gap-6 pt-6 sm:flex-row">
          <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="10"
              />
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke={
                  MATCH_COLORS[report.overall_match.level] ?? "#64748b"
                }
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={`${(MATCH_PERCENTS[report.overall_match.level] ?? 50) * 2.64} 264`}
              />
            </svg>
            <span className="absolute text-xl font-bold text-slate-800">
              {MATCH_LABELS[report.overall_match.level] ??
                report.overall_match.level}
            </span>
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-800">
              整体匹配度
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {report.overall_match.summary}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 六维度 */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-800">六维度评估</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {report.dimensions.map((d) => (
            <Card key={d.dimension_key}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">
                  {d.dimension_name}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm leading-relaxed text-slate-600">
                  {d.summary}
                </p>
                <div className="h-1.5 w-full rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: BAND_STYLE[d.band ?? ""]?.width ?? "50%",
                      backgroundColor:
                        d.band === "strong"
                          ? "#059669"
                          : d.band === "adequate"
                            ? "#2563eb"
                            : "#d97706",
                    }}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* 亮点 */}
      {report.highlights.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-slate-800">亮点优势</h2>
          {report.highlights.map((h, i) => (
            <Card key={i} className="border-l-4 border-l-emerald-400">
              <CardContent className="pt-4">
                <p className="text-sm font-medium text-slate-800">
                  ✦ {h.title}
                </p>
                <p className="mt-1 text-sm text-slate-600">{h.description}</p>
              </CardContent>
            </Card>
          ))}
        </section>
      )}

      {/* 待提升 */}
      {report.improvement_areas.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-slate-800">待提升领域</h2>
          {report.improvement_areas.map((a) => (
            <div
              key={a.competency_id}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
            >
              <button
                type="button"
                onClick={() =>
                  setOpenPanels((p) => ({
                    ...p,
                    [a.competency_id]: !p[a.competency_id],
                  }))
                }
                className="flex w-full items-center justify-between px-5 py-4 text-left transition-colors hover:bg-slate-50"
              >
                <span className="text-sm font-medium text-slate-700">
                  {a.competency_name}
                </span>
                <span
                  className={`text-slate-400 transition-transform ${openPanels[a.competency_id] ? "rotate-180" : ""}`}
                >
                  ▾
                </span>
              </button>
              {openPanels[a.competency_id] && (
                <div className="space-y-3 border-t border-slate-100 bg-slate-50/50 px-5 py-4">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                      当前表现
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      {a.current_observation}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                      期望表现
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      {a.expected_performance}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                      改进建议
                    </p>
                    <ul className="mt-1 space-y-1.5">
                      {a.suggestions.map((s, si) => (
                        <li
                          key={si}
                          className="flex items-start gap-2 text-sm text-slate-600"
                        >
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-400" />
                          {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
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
            <ul className="list-disc space-y-1 pl-4 text-sm text-muted-foreground">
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
            <ul className="list-disc space-y-1 pl-4 text-sm text-muted-foreground">
              {report.interview_tips.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* 学习资源 */}
      {report.learning_resources?.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-slate-800">
            推荐学习资源
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {report.learning_resources.map((r, i) => (
              <div
                key={i}
                className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <span className="mt-0.5 text-lg">
                  {r.resource_type === "book"
                    ? "📚"
                    : r.resource_type === "course"
                      ? "🎓"
                      : r.resource_type === "practice"
                        ? "💪"
                        : "📜"}
                </span>
                <div>
                  <p className="text-sm font-medium text-slate-700">
                    {r.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{r.reason}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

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
                  <Badge
                    className={`shrink-0 rounded-full text-[11px] font-medium ${
                      a.priority === "high"
                        ? "border-red-200 bg-red-50 text-red-700"
                        : a.priority === "medium"
                          ? "border-amber-200 bg-amber-50 text-amber-700"
                          : "border-slate-200 bg-slate-100 text-slate-500"
                    }`}
                  >
                    {a.priority === "high"
                      ? "🔴 优先"
                      : a.priority === "medium"
                        ? "🟡 建议"
                        : "⚪ 可选"}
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
