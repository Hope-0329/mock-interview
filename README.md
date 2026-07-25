# AI 模拟面试 SaaS — MVP

全行业通用的 AI 模拟面试工具。用户上传 JD + 简历，经串行分析队列后进入模拟面试，最终生成可分享的评估报告。

## 技术栈

- **Next.js 15** App Router + TypeScript
- **Tailwind CSS 4** + shadcn/ui（教练陪伴视觉）
- **PostgreSQL** + **Prisma**
- **LLM**：DeepSeek V3（主力）/ 通义千问 Turbo（备选）
- **实时**：SSE（面试流式输出）
- **部署**：腾讯云轻量 2核2G

## 设计文档

| 文件 | 说明 |
|------|------|
| `SKILL.md` | 四阶段交互规范 |
| `ai-pipeline.md` | Step 0-7b 数据结构 |
| `competency_tags.yaml` | 30 个能力标签 |
| `question_bank.yaml` | 31 个问题模板（代码读取） |
| `question-bank.md` | 模板库人类可读版 |
| `docs/DATABASE.md` | 数据库 Schema 说明 |

## 快速开始

```bash
cp .env.example .env
# 编辑 DATABASE_URL 与 LLM API Key

npm install
npm run db:push
npm run dev
```

访问 http://localhost:3000

## 分析队列（串行）

Step 0 同步完成 → 队列顺序：

```
STEP_1_RESUME → STEP_2_JD → STEP_4_COMPANY → STEP_3_MATCH → STEP_5_STRATEGY
```

不并行 LLM 调用，适配 2G 内存部署。见 `src/lib/analysis/queue.ts`。

## 项目结构

```
src/
  app/                 # 页面与 API Routes
  components/          # UI 组件（shadcn）
  lib/
    analysis/          # 分析队列
    data/              # YAML 加载
    prisma.ts
  types/
prisma/schema.prisma
competency_tags.yaml
question_bank.yaml
```

## MVP 范围

- ✅ 桌面优先
- ✅ 无登录（accessToken / shareToken）
- ⬜ 首页 JD 粘贴 + 拆解确认
- ⬜ 面试 SSE
- ⬜ 报告分享（脱敏）
