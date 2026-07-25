"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PHASE_LABELS } from "@/lib/interview/phase-map";
import type { ChatMessageDTO } from "@/lib/interview/types";

interface InterviewSnapshot {
  status: string;
  currentPhase: string | null;
  companyName: string;
  jobTitle: string;
  estimatedDurationMin: number;
  messages: ChatMessageDTO[];
  interviewState: {
    waiting_for_answer: boolean;
    current_phase: string;
    warmup_sent: boolean;
  };
}

interface StreamingMessage {
  id: string;
  role: "INTERVIEWER";
  content: string;
  streaming: boolean;
}

type DisplayMessage = ChatMessageDTO | StreamingMessage;

function isStreaming(msg: DisplayMessage): msg is StreamingMessage {
  return "streaming" in msg;
}

export function InterviewPageClient({ accessToken }: { accessToken: string }) {
  const router = useRouter();
  const bottomRef = useRef<HTMLDivElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  const [snapshot, setSnapshot] = useState<InterviewSnapshot | null>(null);
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [waitingForAnswer, setWaitingForAnswer] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ended, setEnded] = useState(false);
  const [phase, setPhase] = useState<string>("self_intro");

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  const loadSnapshot = useCallback(async () => {
    const res = await fetch(`/api/sessions/${accessToken}/interview`);
    if (!res.ok) throw new Error("无法加载面试会话");
    const data = (await res.json()) as InterviewSnapshot;
    setSnapshot(data);
    setMessages(data.messages);
    setWaitingForAnswer(data.interviewState.waiting_for_answer);
    setPhase(data.interviewState.current_phase);
    setEnded(["COMPLETED", "PAUSED"].includes(data.status) && data.messages.length > 0);
    return data;
  }, [accessToken]);

  const connectSse = useCallback(
    (turn: "warmup" | "next") => {
      eventSourceRef.current?.close();

      const es = new EventSource(
        `/api/sessions/${accessToken}/chat?turn=${turn}`,
      );
      eventSourceRef.current = es;

      let currentStreamId: string | null = null;

      es.addEventListener("warmup_start", () => {
        setLoading(true);
      });

      es.addEventListener("status", (e) => {
        const data = JSON.parse(e.data) as { phase: string };
        setPhase(data.phase);
      });

      es.addEventListener("encouragement", (e) => {
        const data = JSON.parse(e.data) as { text: string };
        setMessages((prev) => [
          ...prev,
          {
            id: `enc_${Date.now()}`,
            role: "INTERVIEWER" as const,
            content: data.text,
            streaming: false,
          },
        ]);
        scrollToBottom();
      });

      es.addEventListener("message_delta", (e) => {
        const data = JSON.parse(e.data) as {
          message_id: string;
          delta: string;
        };
        if (!currentStreamId) {
          currentStreamId = data.message_id;
          setStreamingId(data.message_id);
          setMessages((prev) => [
            ...prev,
            {
              id: data.message_id,
              role: "INTERVIEWER",
              content: data.delta,
              streaming: true,
            },
          ]);
        } else {
          setMessages((prev) =>
            prev.map((m) =>
              isStreaming(m) && m.id === data.message_id
                ? { ...m, content: m.content + data.delta }
                : m,
            ),
          );
        }
        scrollToBottom();
      });

      es.addEventListener("message_complete", (e) => {
        const data = JSON.parse(e.data) as {
          message_id: string;
          content: string;
          phase?: string;
        };
        setMessages((prev) =>
          prev.map((m) =>
            isStreaming(m) && m.id === data.message_id
              ? { ...m, content: data.content, streaming: false }
              : m,
          ),
        );
        setStreamingId(null);
        currentStreamId = null;
        if (data.phase) setPhase(data.phase);
        scrollToBottom();
      });

      es.addEventListener("waiting_for_answer", () => {
        setWaitingForAnswer(true);
        setLoading(false);
        es.close();
        scrollToBottom();
      });

      es.addEventListener("interview_end", () => {
        setEnded(true);
        setWaitingForAnswer(false);
        setLoading(false);
        es.close();
      });

      es.addEventListener("error", (e) => {
        const msg =
          e instanceof MessageEvent
            ? (JSON.parse(e.data) as { message?: string }).message
            : "连接中断";
        setError(msg ?? "SSE 连接错误");
        setLoading(false);
        es.close();
      });

      es.onerror = () => {
        if (es.readyState === EventSource.CLOSED) return;
        setLoading(false);
      };
    },
    [accessToken, scrollToBottom],
  );

  // 初始化
  useEffect(() => {
    void (async () => {
      try {
        const data = await loadSnapshot();

        if (data.status === "READY" && !data.interviewState.warmup_sent) {
          connectSse("warmup");
        } else if (
          data.status === "IN_PROGRESS" &&
          !data.interviewState.waiting_for_answer &&
          data.messages.length > 0
        ) {
          connectSse("next");
        }
      } catch {
        setError("加载失败");
      }
    })();

    return () => eventSourceRef.current?.close();
  }, [loadSnapshot, connectSse]);

  async function handleSubmit() {
    if (!answer.trim() || loading) return;
    setLoading(true);
    setError(null);
    setWaitingForAnswer(false);

    const userMsg: ChatMessageDTO = {
      id: `user_${Date.now()}`,
      role: "USER",
      content: answer.trim(),
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setAnswer("");
    scrollToBottom();

    try {
      const res = await fetch(
        `/api/sessions/${accessToken}/chat/answer`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answer: userMsg.content }),
        },
      );
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "提交失败");
        setWaitingForAnswer(true);
        setLoading(false);
        return;
      }

      if (data.ended) {
        setEnded(true);
        setLoading(false);
        return;
      }

      // 触发下一题 SSE
      connectSse("next");
    } catch {
      setError("网络错误");
      setWaitingForAnswer(true);
      setLoading(false);
    }
  }

  if (!snapshot && !error) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <p className="text-sm text-muted-foreground">加载面试会话…</p>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col">
      {/* 顶栏 */}
      <header className="flex items-center justify-between border-b border-border px-1 py-3">
        <div>
          <p className="text-xs text-muted-foreground">模拟面试进行中</p>
          <h1 className="text-sm font-medium">
            {snapshot?.companyName} · {snapshot?.jobTitle}
          </h1>
        </div>
        <Badge variant="outline">
          {PHASE_LABELS[phase as keyof typeof PHASE_LABELS] ?? phase}
        </Badge>
      </header>

      {error && (
        <Alert variant="destructive" className="mx-1 mt-3">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* 消息区 */}
      <div className="flex-1 overflow-y-auto px-1 py-4 space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === "USER" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                msg.role === "USER"
                  ? "bg-primary text-primary-foreground"
                  : "bg-card border border-border"
              }`}
            >
              {msg.content}
              {isStreaming(msg) && msg.streaming && (
                <span className="ml-1 inline-block h-4 w-1 animate-pulse bg-primary/60" />
              )}
            </div>
          </div>
        ))}

        {loading && !streamingId && (
          <div className="flex justify-start">
            <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
              面试官正在输入…
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* 输入区 */}
      {ended ? (
        <div className="border-t border-border p-4 space-y-3">
          <p className="text-center text-sm text-muted-foreground">
            本次模拟面试已结束，感谢参与！
          </p>
          <Button
            className="w-full"
            onClick={() =>
              router.push(`/session/${accessToken}/report?generate=1`)
            }
          >
            查看评估报告
          </Button>
          <Button
            variant="outline"
            className="w-full"
            onClick={() => router.push(`/session/${accessToken}/prepare`)}
          >
            返回准备页
          </Button>
        </div>
      ) : (
        <div className="border-t border-border p-4 space-y-3">
          <Textarea
            placeholder={
              waitingForAnswer
                ? "输入你的回答…"
                : "等待面试官发言…"
            }
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            disabled={!waitingForAnswer || loading}
            className="min-h-[100px] resize-none"
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                void handleSubmit();
              }
            }}
          />
          <div className="flex gap-2">
            <Button
              className="flex-1"
              disabled={!waitingForAnswer || loading || !answer.trim()}
              onClick={() => void handleSubmit()}
            >
              发送回答
            </Button>
            <Button
              variant="outline"
              disabled={loading}
              onClick={() => {
                setAnswer("退出");
                void handleSubmit();
              }}
            >
              结束
            </Button>
          </div>
          <p className="text-xs text-muted-foreground text-center">
            Ctrl+Enter 发送 · 预计 {snapshot?.estimatedDurationMin ?? 35} 分钟
          </p>
        </div>
      )}
    </div>
  );
}
