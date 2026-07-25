"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface AnalysisStatus {
  status: string;
  progressPercent: number;
  currentStep: { step: string; label: string } | null;
  tasks: Array<{ step: string; label: string; status: string }>;
  matchLevelPreview: string | null;
  matchSummary: string | null;
  competencyPreview: Array<{
    id: string;
    name: string;
    priority: string;
    matchStatus: string;
  }>;
  ready: boolean;
  companyName: string;
  jobTitle: string;
}

const MATCH_LABELS: Record<string, string> = {
  HIGH: "高度匹配",
  MEDIUM: "中等匹配",
  LOW: "部分匹配",
  MISMATCHED: "方向差异",
};

const MATCH_STATUS_LABELS: Record<string, string> = {
  matched: "已覆盖",
  partial: "部分覆盖",
  unverified: "待验证",
  missing: "待展示",
};

export function PreparePageClient({ accessToken }: { accessToken: string }) {
  const router = useRouter();
  const [data, setData] = useState<AnalysisStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(`/api/sessions/${accessToken}/analysis`);
      if (!res.ok) {
        setError("无法加载分析状态");
        return;
      }
      const json = (await res.json()) as AnalysisStatus;
      setData(json);
    } catch {
      setError("网络错误");
    }
  }, [accessToken]);

  useEffect(() => {
    void fetchStatus();
    const timer = setInterval(() => {
      void fetchStatus();
    }, 2000);
    return () => clearInterval(timer);
  }, [fetchStatus]);

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <div className="h-4 w-24 animate-shimmer rounded-lg" />
          <div className="h-6 w-48 animate-shimmer rounded-lg" />
        </div>
        <div className="space-y-4 rounded-2xl border border-slate-200 p-6">
          <div className="h-2 w-full animate-shimmer rounded-full" />
          <div className="h-4 w-2/3 animate-shimmer rounded-lg" />
          <div className="grid grid-cols-2 gap-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-5 animate-shimmer rounded-lg" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  const isReady = data.ready || data.status === "READY";

  const matchContent = data.matchSummary && (
    <div className="space-y-3">
      <h3 className="text-base font-medium text-slate-800">匹配预览</h3>
      {data.matchLevelPreview && (
        <Badge variant="outline">
          {MATCH_LABELS[data.matchLevelPreview] ?? data.matchLevelPreview}
        </Badge>
      )}
      <p className="text-sm leading-relaxed text-slate-600">{data.matchSummary}</p>
    </div>
  );

  const competencyContent = data.competencyPreview.length > 0 && (
    <div className="space-y-3">
      <h3 className="text-base font-medium text-slate-800">核心能力考察点</h3>
      <div className="flex flex-wrap gap-2">
        {data.competencyPreview.map((c) => (
          <Badge
            key={c.id}
            variant={c.matchStatus === "matched" ? "default" : "outline"}
          >
            {c.name}
            <span className="ml-1 opacity-60">
              · {MATCH_STATUS_LABELS[c.matchStatus] ?? c.matchStatus}
            </span>
          </Badge>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-sm text-muted-foreground">准备阶段</p>
        <h1 className="text-2xl font-semibold tracking-tight">
          {data.companyName} · {data.jobTitle}
        </h1>
      </header>

      {!isReady && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-medium">
              正在分析你的材料…
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Progress value={data.progressPercent} />
            <p className="text-sm text-muted-foreground">
              {data.currentStep
                ? `当前：${data.currentStep.label}`
                : "排队中…"}
              {" · "}
              {data.progressPercent}%
            </p>

            <ul className="grid gap-2 sm:grid-cols-2">
              {data.tasks.map((t) => (
                <li
                  key={t.step}
                  className="flex items-center gap-2 text-sm text-muted-foreground"
                >
                  <span
                    className={
                      t.status === "COMPLETED"
                        ? "text-success"
                        : t.status === "RUNNING"
                          ? "text-primary"
                          : t.status === "FAILED"
                            ? "text-red-600"
                            : ""
                    }
                  >
                    {t.status === "COMPLETED"
                      ? "✓"
                      : t.status === "RUNNING"
                        ? "●"
                        : t.status === "FAILED"
                          ? "✗"
                          : "○"}
                  </span>
                  {t.label}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {isReady ? (
        <div className="animate-fade-in-up overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 bg-brand-50/50 px-6 py-4">
            <div className="flex items-center gap-2">
              <span className="text-lg">✅</span>
              <span className="text-sm font-semibold text-brand-700">
                分析完成
              </span>
            </div>
          </div>
          <div className="space-y-6 px-6 py-5">
            {matchContent}
            {competencyContent}
          </div>
        </div>
      ) : (
        <>
          {matchContent && (
            <Card>
              <CardContent className="space-y-3 pt-6">{matchContent}</CardContent>
            </Card>
          )}
          {competencyContent && (
            <Card>
              <CardContent className="pt-6">{competencyContent}</CardContent>
            </Card>
          )}
        </>
      )}

      <Button
        size="lg"
        className="animate-breathe h-12 w-full rounded-xl bg-accent-500 font-semibold text-white hover:bg-accent-600"
        disabled={!isReady}
        onClick={() => router.push(`/session/${accessToken}/interview`)}
      >
        {isReady ? "开始模拟面试" : "分析中，请稍候…"}
      </Button>
    </div>
  );
}
