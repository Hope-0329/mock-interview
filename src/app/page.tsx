import { SessionForm } from "@/components/session-form";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col px-4 py-12 sm:px-6">
      <header className="mb-12 text-center animate-fade-in-up">
        <span className="inline-block rounded-full bg-accent-50 px-4 py-1.5 text-xs font-medium text-accent-700 ring-1 ring-accent-200">
          AI 模拟面试
        </span>
        <h1 className="mt-6 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          上传 JD 与简历
          <span className="text-brand-600">开始一次真实的模拟面试</span>
        </h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-slate-500">
          全行业通用 · 30-40 分钟一对一模拟 · 面试结束后获得温和、可行动的评估报告
        </p>
        <div className="mx-auto mt-8 h-px w-16 bg-gradient-to-r from-transparent via-slate-300 to-transparent" />
      </header>

      <section
        className="mb-12 grid gap-4 sm:grid-cols-3 animate-fade-in-up"
        style={{ animationDelay: "0.1s" }}
      >
        {[
          {
            icon: "📋",
            title: "智能岗位分析",
            desc: "自动解析 JD，提取核心能力要求",
          },
          {
            icon: "🎯",
            title: "个性化提问",
            desc: "基于简历匹配，追问真实经历",
          },
          {
            icon: "📊",
            title: "结构化评估",
            desc: "六维度打分 + 改进建议 + 学习资源",
          },
        ].map((card, i) => (
          <div
            key={i}
            className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm transition-shadow hover:shadow-md"
          >
            <div className="text-3xl">{card.icon}</div>
            <h3 className="mt-3 text-sm font-semibold text-slate-800">
              {card.title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              {card.desc}
            </p>
          </div>
        ))}
      </section>

      <div className="animate-fade-in-up" style={{ animationDelay: "0.2s" }}>
        <SessionForm />
      </div>

      <footer className="mt-16 text-center text-xs text-slate-400">
        无需注册 · 桌面端优先 · 数据仅用于本次会话
      </footer>
    </main>
  );
}
