# 数据库 Schema 设计说明

> 对齐 `prisma/schema.prisma` 与 `ai-pipeline.md`  
> MVP：无用户表，通过 token 访问会话与分享报告

## 实体关系

```
Session 1 ──* AnalysisTask   （分析串行队列）
Session 1 ──* Message        （面试聊天记录）
Session 1 ──* AnswerRecord   （Step 6b，供 Step 7 evidence）
```

## Session 表

| 字段组 | 用途 | Pipeline |
|--------|------|----------|
| `accessToken` | 无登录访问 `/session/[token]` | — |
| `shareToken` | 脱敏报告 `/report/[shareToken]` | Step 7b |
| `status` | 状态机 | 全程 |
| 岗位/JD 字段 | 标准化输入 | Step 0 |
| `resumeText` | 解析后纯文本 | Step 0/1 |
| `*Analysis` JSON | 各步产物 | Step 1-5 |
| `interviewState` JSON | Loop 状态 | Step 6 |
| `reportDraft` | 7a 内部 | Step 7a |
| `report` | 7b 用户可见 | Step 7b |
| `reportInternal` | band/score，API 不返回 | Step 7a |

### 状态流转

```
INPUT_PENDING → ANALYZING → READY → IN_PROGRESS → COMPLETED
                    ↓           ↓
              INPUT_INVALID    PAUSED → IN_PROGRESS
                                    ↓
                               ABANDONED
```

## AnalysisTask 表（串行队列）

| step | sortOrder | 说明 |
|------|-----------|------|
| STEP_1_RESUME | 1 | 简历 → ResumeAnalysis |
| STEP_2_JD | 2 | JD → JobAnalysis |
| STEP_4_COMPANY | 3 | 组织 → CompanyProfile |
| STEP_3_MATCH | 4 | 匹配 → MatchAnalysis |
| STEP_5_STRATEGY | 5 | 策略 → InterviewStrategy |

Worker 每次只处理一条 `status=PENDING` 且前序已 `COMPLETED` 的任务。

## Message 表

- `role`: INTERVIEWER | USER | SYSTEM
- `metadata`: questionId, templateId, phase, depthLayer, competencyIds

## AnswerRecord 表

对齐 `ai-pipeline.md` AnswerRecord，供 Step 7 `EvidenceRef` 引用。

## JSON 字段约定

分析/报告 JSON 结构与 `ai-pipeline.md` TypeScript interface 一致，便于直接 `JSON.parse` 后传给 LLM Pipeline。

## 索引

- `Session(accessToken)` — 会话访问
- `Session(shareToken)` — 报告分享
- `Session(status, createdAt)` — 队列 worker 扫描
- `Message(sessionId, createdAt)` — 聊天顺序
- `AnswerRecord(sessionId, createdAt)` — 报告 evidence

## 迁移

```bash
npm run db:push        # MVP 开发
npm run db:migrate     # 生产建议 migrate dev
```
