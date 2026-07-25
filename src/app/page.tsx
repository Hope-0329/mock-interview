import { SessionForm } from "@/components/session-form";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col px-6 py-16">
      <header className="mb-10 space-y-3">
        <p className="text-sm font-medium text-primary">AI 模拟面试</p>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
          上传 JD 与简历，开始一次真实的模拟面试
        </h1>
        <p className="text-muted-foreground leading-relaxed">
          全行业通用。约 30–40 分钟一对一模拟，结束后获得温和、可行动的评估报告。
        </p>
      </header>

      <SessionForm />

      <footer className="mt-auto pt-12 text-xs text-muted-foreground">
        无需注册 · 桌面端优先 · 数据仅用于本次会话
      </footer>
    </main>
  );
}
