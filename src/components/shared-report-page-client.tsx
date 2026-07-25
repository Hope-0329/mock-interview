"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { SharedReport } from "@/lib/report/types";

export function SharedReportPageClient({ shareToken }: { shareToken: string }) {
  const [data, setData] = useState<(SharedReport & { disclaimer?: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div className="space-y-8 pb-12">
      <header className="space-y-2">
        <p className="text-sm text-muted-foreground">模拟面试评估 · 分享版</p>
        <h1 className="text-2xl font-semibold tracking-tight">
          {data.job_title_masked} 岗位
        </h1>
        <div className="flex gap-2">
          <Badge variant="outline">{data.overall_match.level}</Badge>
          {data.is_partial && <Badge variant="outline">阶段性简报</Badge>}
        </div>
      </header>

      <Alert>
        <AlertDescription className="text-xs">{data.disclaimer}</AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">整体评估</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed">{data.overall_match.summary}</p>
        </CardContent>
      </Card>

      <section className="space-y-3">
        <h2 className="text-base font-medium">六维度评估</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {data.dimensions.map((d, i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">{d.dimension_name}</CardTitle>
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

      {data.highlights.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-medium">亮点</h2>
          {data.highlights.map((h, i) => (
            <Card key={i}>
              <CardContent className="pt-4">
                <p className="text-sm font-medium">{h.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{h.description}</p>
              </CardContent>
            </Card>
          ))}
        </section>
      )}

      {data.improvement_areas.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-medium">待提升领域</h2>
          {data.improvement_areas.map((a, i) => (
            <Card key={i}>
              <CardContent className="pt-4 space-y-2">
                <p className="text-sm font-medium">{a.competency_name}</p>
                <p className="text-sm text-muted-foreground">{a.current_observation}</p>
                <ul className="list-disc pl-4 text-sm text-muted-foreground">
                  {a.suggestions.map((s, j) => (
                    <li key={j}>{s}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </section>
      )}

      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="pt-6">
          <p className="text-sm leading-relaxed">{data.encouragement}</p>
        </CardContent>
      </Card>

      <footer className="text-center text-xs text-muted-foreground">
        由 AI 模拟面试生成 · 个人练习参考
      </footer>
    </div>
  );
}
