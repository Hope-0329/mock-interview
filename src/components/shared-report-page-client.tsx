"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { SharedReport } from "@/lib/report/types";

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
const MATCH_RING_LABELS: Record<string, string> = {
  high: "高",
  medium: "中",
  low: "低",
  mismatched: "低",
};

/** 分享页 level 可能为中文标签，统一映射到 ring 键 */
const LEVEL_TO_KEY: Record<string, string> = {
  high: "high",
  medium: "medium",
  low: "low",
  mismatched: "mismatched",
  高度匹配: "high",
  中等匹配: "medium",
  部分匹配: "low",
  方向有差异: "mismatched",
  方向差异: "mismatched",
};

function resolveMatchKey(level: string): string {
  return LEVEL_TO_KEY[level] ?? level.toLowerCase();
}

export function SharedReportPageClient({ shareToken }: { shareToken: string }) {
  const [data, setData] = useState<(SharedReport & { disclaimer?: string }) | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [openPanels, setOpenPanels] = useState<Record<string, boolean>>({});

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch(`/api/report/${shareToken}`);
        if (!res.ok) {
          setError("报告不存在或链接无效");
          return;
        }
        setData(await res.json());
      } catch {
        setError("加载失败");
      }
    })();
  }, [shareToken]);

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <p className="text-sm text-muted-foreground">加载报告…</p>
      </div>
    );
  }

  const matchKey = resolveMatchKey(data.overall_match.level);

  return (
    <div className="watermark space-y-8 pb-12">
      <header className="space-y-2">
        <p className="text-sm text-muted-foreground">模拟面试评估 · 分享版</p>
        <h1 className="text-2xl font-semibold tracking-tight">
          {data.job_title_masked} 岗位
        </h1>
        {data.is_partial && (
          <Badge variant="outline">阶段性简报</Badge>
        )}
      </header>

      <Alert>
        <AlertDescription className="text-xs">{data.disclaimer}</AlertDescription>
      </Alert>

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
                stroke={MATCH_COLORS[matchKey] ?? "#64748b"}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={`${(MATCH_PERCENTS[matchKey] ?? 50) * 2.64} 264`}
              />
            </svg>
            <span className="absolute text-xl font-bold text-slate-800">
              {MATCH_RING_LABELS[matchKey] ?? data.overall_match.level}
            </span>
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-800">整体匹配度</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {data.overall_match.summary}
            </p>
          </div>
        </CardContent>
      </Card>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-800">六维度评估</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {data.dimensions.map((d, i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">{d.dimension_name}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-slate-600">
                  {d.summary}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {data.highlights.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-slate-800">亮点优势</h2>
          {data.highlights.map((h, i) => (
            <Card key={i} className="border-l-4 border-l-emerald-400">
              <CardContent className="pt-4">
                <p className="text-sm font-medium text-slate-800">✦ {h.title}</p>
                <p className="mt-1 text-sm text-slate-600">{h.description}</p>
              </CardContent>
            </Card>
          ))}
        </section>
      )}

      {data.improvement_areas.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-slate-800">待提升领域</h2>
          {data.improvement_areas.map((a, i) => {
            const panelKey = `area_${i}`;
            return (
              <div
                key={panelKey}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
              >
                <button
                  type="button"
                  onClick={() =>
                    setOpenPanels((p) => ({ ...p, [panelKey]: !p[panelKey] }))
                  }
                  className="flex w-full items-center justify-between px-5 py-4 text-left transition-colors hover:bg-slate-50"
                >
                  <span className="text-sm font-medium text-slate-700">
                    {a.competency_name}
                  </span>
                  <span
                    className={`text-slate-400 transition-transform ${openPanels[panelKey] ? "rotate-180" : ""}`}
                  >
                    ▾
                  </span>
                </button>
                {openPanels[panelKey] && (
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
            );
          })}
        </section>
      )}

      {data.learning_resources?.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-slate-800">推荐学习资源</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {data.learning_resources.map((r, i) => (
              <div
                key={i}
                className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <span className="mt-0.5 text-lg">📚</span>
                <div>
                  <p className="text-sm font-medium text-slate-700">{r.title}</p>
                  <p className="mt-1 text-xs text-slate-500">{r.reason}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {data.next_actions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">建议下一步</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {data.next_actions.map((a, i) => (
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

      <div className="rounded-2xl border border-brand-200 bg-gradient-to-br from-brand-50 to-white p-6">
        <p className="text-sm leading-relaxed text-slate-700">
          {data.encouragement}
        </p>
      </div>

      <footer className="text-center text-xs text-slate-400">
        🤖 由 AI 模拟面试生成 · 个人练习参考 · 非正式评估
      </footer>
    </div>
  );
}
