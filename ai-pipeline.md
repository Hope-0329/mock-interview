# AI Pipeline 数据结构定义

> 版本: 1.0.1 | 更新: 2026-07-24  
> 用途: 将模拟面试全流程转化为可开发的 AI 调用链路  
> 依赖: `competency_tags.yaml`（能力标签词汇表）

---

## 一、Pipeline 总览

```mermaid
flowchart TD
    A[用户输入] --> B[Step 0: 输入校验与预处理]
    B --> C[Step 1: 简历解析]
    B --> D[Step 2: JD 拆解]
    C --> E[Step 3: 能力匹配]
    D --> E
    B --> F[Step 4: 公司/组织调研]
    F --> G[Step 5: 面试策略生成]
    E --> G
    G --> W[Step 5.5: 面试热身]
    W --> H[Step 6: 面试执行 Loop]
    H --> I[Step 6a: 问题生成]
    I --> J[Step 6b: 用户回答]
    J --> K[Step 6c: 追问决策]
    K -->|继续追问| I
    K -->|切换话题| I
    K -->|阶段结束| L{全部阶段完成?}
    L -->|否| I
    L -->|是| M[Step 7: 评估报告生成]
    M --> M2[Step 7b: 报告人性化]
    M2 --> N[输出报告 + 后续行动]

    style B fill:#e1f5fe
    style E fill:#fff3e0
    style G fill:#fff3e0
    style H fill:#f3e5f5
    style M fill:#e8f5e9
```

### 调用时序

| 阶段 | Step | 触发时机 | 是否 Loop | 并行 |
|------|------|---------|----------|------|
| 预处理 | 0 | 用户提交后 | 否 | — |
| 分析 | 1, 2, 4 | 预处理通过后 | 否 | 1∥2∥4 并行 |
| 匹配 | 3 | 1+2 完成后 | 否 | — |
| 策略 | 5 | 3+4 完成后 | 否 | — |
| 热身 | 5.5 | 用户确认开始后 | 否 | — |
| 面试 | 6a→6b→6c | 5.5 完成后 | 是 | — |
| 报告 | 7 → 7b | 面试结束 | 否 | — |

---

## 二、全局数据结构

### 2.1 InterviewSession（会话根对象）

```typescript
interface InterviewSession {
  session_id: string;              // UUID
  user_id: string;
  status: SessionStatus;
  created_at: string;                // ISO 8601
  updated_at: string;
  language: "zh" | "en" | "bilingual";
  preferences: InterviewPreferences;
  input: SessionInput;
  analysis: SessionAnalysis | null;
  interview: InterviewState | null;
  report: EvaluationReport | null;
}

type SessionStatus =
  | "input_pending"      // 等待用户输入
  | "input_invalid"      // 输入校验失败
  | "analyzing"          // 后台分析中
  | "ready"              // 分析完成，等待用户确认开始
  | "in_progress"        // 面试进行中
  | "paused"             // 用户暂停/中途退出
  | "completed"          // 面试完成，报告已生成
  | "abandoned";         // 用户放弃

interface InterviewPreferences {
  interviewer_style: "coach" | "formal" | "stress" | "structured";
  estimated_duration_min: number;    // 默认 35
  focus_areas?: string[];            // 用户指定重点，可选
}
```

### 2.2 SessionInput（用户输入）

```typescript
interface SessionInput {
  job: JobInput;
  resume: ResumeInput;
  supplements?: SupplementInput;
}

interface JobInput {
  company_name: string;
  department?: string;
  job_title: string;
  responsibilities: string[];        // 逐条职责
  requirements: string[];            // 逐条要求
  raw_text?: string;                 // 原始 JD 全文（解析备用）
  org_type?: "enterprise" | "institution" | "government" | "unknown";
}

interface ResumeInput {
  file_ref?: string;                 // 文件存储路径/ID
  file_type?: "pdf" | "docx";
  parsed_text?: string;              // 解析后的纯文本
  fallback_text?: string;            // 用户手动粘贴的纯文本
}

interface SupplementInput {
  project_details?: string;
  extra_skills?: string[];
  other?: string;
}
```

---

## 三、逐步调用定义

---

### Step 0: 输入校验与预处理

| 属性 | 值 |
|------|---|
| **触发** | 用户提交 JD + 简历 |
| **模型** | 规则引擎（无 LLM）+ 可选 LLM 辅助 JD 格式识别 |
| **并行** | 否 |

#### 输入

```typescript
interface Step0Input {
  job: JobInput;
  resume: ResumeInput;
  supplements?: SupplementInput;
}
```

来源: 用户直接提供

#### 输出

```typescript
interface Step0Output {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  normalized_input: SessionInput;     // 标准化后的输入
  resume_text: string;                // 提取的简历纯文本
}

interface ValidationError {
  field: string;                      // e.g. "job.requirements"
  code: "missing" | "parse_failed" | "unsupported_format" | "empty";
  message: string;                    // 用户可读提示
  recoverable: boolean;
}

interface ValidationWarning {
  field: string;
  code: "incomplete_jd" | "short_resume" | "language_mismatch";
  message: string;
}
```

用途: 决定是否进入分析阶段；错误时返回用户引导

#### 校验规则

| 检查项 | 失败 code | 处理 |
|--------|----------|------|
| 岗位名称缺失 | `missing` | 阻断，追问 |
| 职责/要求均为空 | `missing` | 阻断，追问 |
| 职责+要求 < 2 条 | `incomplete_jd` | 警告，继续但标记 |
| 简历文件解析失败 | `parse_failed` | 阻断，引导纯文本降级 |
| 文件格式非 pdf/docx | `unsupported_format` | 阻断，引导换格式或纯文本 |
| 简历文本 < 100 字 | `short_resume` | 警告，继续 |

#### 异常处理

| 异常 | 处理 |
|------|------|
| 文件损坏 | `recoverable=true`，引导重新上传或粘贴 |
| JD 格式非标准 | 调用 LLM 辅助提取 `responsibilities[]` 和 `requirements[]` |
| 简历与 JD 语言不一致 | `warning`，后续 Pipeline 按 JD 语言出题 |

---

### Step 1: 简历解析

| 属性 | 值 |
|------|---|
| **触发** | Step 0 通过后 |
| **模型** | `gpt-4o` / 等价多模态 LLM（结构化输出模式） |
| **并行** | 与 Step 2、Step 4 并行 |

#### 输入

```typescript
interface Step1Input {
  resume_text: string;                // Step 0 输出
  job_title: string;                  // 用于上下文
  supplements?: SupplementInput;
}
```

#### 输出

```typescript
interface ResumeAnalysis {
  experiences: Experience[];          // 按时间倒序
  skills_claimed: string[];             // 简历自述技能
  education: Education[];
  highlights: string[];                 // 整体亮点摘要
  red_flags: RedFlag[];              // 需深挖的信号
  parse_confidence: number;           // 0-1
}

interface Experience {
  id: string;                         // exp_001
  company: string;
  title: string;
  start_date: string;                 // YYYY-MM
  end_date: string | "present";
  duration_months: number;
  description: string;
  star_extract: {
    situation?: string;
    task?: string;
    action?: string;
    result?: string;
  };
  competency_tags: TaggedCompetency[]; // 从 competency_tags.yaml 映射
  evidence_strength: "strong" | "medium" | "weak";
  evidence_score: number;             // 0-9, 见 competency-framework 公式
}

interface TaggedCompetency {
  competency_id: string;              // 引用 competency_tags.yaml
  confidence: number;                 // 0-1
  evidence_snippet: string;           // 简历原文片段
}

interface RedFlag {
  type: "vague_ownership" | "timeline_gap" | "data_without_context"
      | "skill_without_evidence" | "contradiction";
  related_experience_id?: string;
  description: string;
  interview_action: "deep_dive" | "verify" | "note_only";
}

interface Education {
  school: string;
  degree: string;
  major: string;
  end_date: string;
}
```

用途: 供 Step 3 匹配、Step 6 选题和深挖

#### Prompt 输出约束

```json
{
  "response_format": { "type": "json_schema", "schema": "ResumeAnalysis" }
}
```

#### 异常处理

| 异常 | 处理 |
|------|------|
| LLM 返回非 JSON | 重试 1 次；仍失败则降级为纯文本摘要 |
| `parse_confidence < 0.5` | 标记 `warning`，Step 3 降低匹配权重 |
| 无法识别任何经历 | 阻断分析，引导用户补充 `supplements.project_details` |
| 经历 > 10 段 | 取最近/最相关的 5 段，其余存 archive |

---

### Step 2: JD 拆解

| 属性 | 值 |
|------|---|
| **触发** | Step 0 通过后 |
| **模型** | `gpt-4o`（结构化输出）+ `competency_tags.yaml` 规则引擎 |
| **并行** | 与 Step 1、Step 4 并行 |

#### 输入

```typescript
interface Step2Input {
  job: JobInput;
  competency_tags_ref: string;        // competency_tags.yaml 路径/版本
}
```

#### 输出

```typescript
interface JobAnalysis {
  job_profile: JobProfile;
  competency_requirements: CompetencyRequirement[];
  implicit_requirements: string[];      // JD 未明说但推断的需求
  ideal_candidate_summary: string;      // 1 段话岗位画像
  parse_warnings: string[];
}

interface JobProfile {
  core_problem: string;               // 该岗位要解决的核心业务问题
  role_level: "entry" | "mid" | "senior" | "lead" | "executive" | "unknown";
  role_type: "individual_contributor" | "manager" | "mixed";
  org_context: string;                // 岗位在组织中的位置
}

interface CompetencyRequirement {
  competency_id: string;              // 引用 competency_tags.yaml
  dimension: string;                  // management | communication | ...
  name: string;
  priority: "must" | "important" | "nice_to_have";
  priority_score: number;             // 1-3 (⭐-⭐⭐⭐)
  source_sentences: string[];         // 来自 JD 的原文
  mapping_confidence: number;         // 0-1
  assessment_methods: string[];       // behavioral | situational | knowledge
}
```

用途: 供 Step 3 匹配、Step 5 策略、Step 6 出题

#### 映射算法

```
1. 规则引擎: JD 每条要求句 → keyword_mapping_rules 精确/模糊匹配
2. LLM 兜底: 未匹配句 → llm_classify → competency_id + confidence
3. confidence < 0.6 → 标记为 custom_requirement，生成专属考察题
4. 优先级: "必须/必备" → must(3), 明确提及 → important(2), "优先/加分" → nice_to_have(1)
5. 同标签多次出现 → priority_score 累加
```

#### 异常处理

| 异常 | 处理 |
|------|------|
| JD 仅 1-2 条要求 | 继续，但 `parse_warnings` 标记；Step 5 增加通用能力考察 |
| 所有句子 mapping_confidence < 0.6 | 启用 LLM 全文推断模式 |
| 映射结果为空 | 使用 `role_type` 默认标签集（见下方兜底） |
| JD 语言为英文 | 先翻译为中文再映射，保留原文在 `source_sentences` |

**默认标签集兜底**（按 role_type）:
- `individual_contributor`: exec_project_delivery, prof_domain_knowledge, comm_structured_expression
- `manager`: mgmt_team_leadership, mgmt_goal_performance, comm_cross_functional
- `mixed`: 上述合并

---

### Step 3: 能力匹配

| 属性 | 值 |
|------|---|
| **触发** | Step 1 + Step 2 均完成 |
| **模型** | 规则引擎 + `gpt-4o`（生成匹配分析文本） |
| **并行** | 否 |

#### 输入

```typescript
interface Step3Input {
  resume_analysis: ResumeAnalysis;    // Step 1 输出
  job_analysis: JobAnalysis;          // Step 2 输出
}
```

#### 输出

```typescript
interface MatchAnalysis {
  overall_match_level: "high" | "medium" | "low" | "mismatched";
  overall_match_summary: string;      // 3-5 句概括
  match_matrix: MatchCell[];
  deep_dive_targets: DeepDiveTarget[]; // 简历深挖目标
  gap_areas: GapArea[];               // 能力缺口
  transferable_strengths: string[];   // 可迁移优势（跨行业场景）
}

interface MatchCell {
  competency_id: string;
  competency_name: string;
  jd_priority: "must" | "important" | "nice_to_have";
  resume_evidence: "full" | "partial" | "none" | "needs_verification";
  related_experience_ids: string[];
  match_status: "matched" | "partial" | "unverified" | "missing";
}

interface DeepDiveTarget {
  experience_id: string;
  reason: "high_relevance" | "needs_verification" | "red_flag" | "highlight";
  suggested_layers: ("L1" | "L2" | "L3" | "L4")[];
  related_competency_ids: string[];
}

interface GapArea {
  competency_id: string;
  gap_description: string;
  interview_strategy: "direct_assess" | "behavioral_probe" | "situational_test";
}
```

用途: 供 Step 5 策略制定、Step 6 选题优先级、Step 7 报告「匹配度」维度

#### 匹配规则

```
for each competency_requirement in job_analysis:
  if resume 有 strong/medium 证据 → matched
  if resume 有 weak 证据 → partial
  if red_flag.interview_action == "deep_dive" → needs_verification
  else → missing

overall_match_level:
  must 级 matched >= 60% → high
  must 级 matched >= 30% → medium
  must 级 matched < 30% 且有 transferable → low
  无相关经历且跨行业 → mismatched
```

#### 异常处理

| 异常 | 处理 |
|------|------|
| 简历与 JD 完全不对口 | `overall_match_level=mismatched`，继续流程，聚焦 transferable_strengths |
| Step 1/2 任一 confidence 低 | 在 summary 中标注「分析置信度有限」 |
| 匹配矩阵全为 missing | 切换为「潜力评估模式」，侧重 soft skills + 学习能力 |

---

### Step 4: 公司/组织调研

| 属性 | 值 |
|------|---|
| **触发** | Step 0 通过后 |
| **模型** | Web Search API + `gpt-4o`（信息整合） |
| **并行** | 与 Step 1、Step 2 并行 |

#### 输入

```typescript
interface Step4Input {
  company_name: string;
  job_title: string;
  org_type?: string;
}
```

#### 输出

```typescript
interface CompanyProfile {
  name: string;
  org_type: "enterprise" | "institution" | "government" | "unknown";
  industry: string;                   // 自由文本，不预设行业枚举
  core_business: string;
  stage?: string;                     // 发展阶段（如适用）
  recent_updates: string[];           // 近期动态
  culture_keywords: string[];
  interview_style_hints: string[];    // 搜索到的面经线索
  data_source: "web" | "inferred" | "user_provided";
  confidence: number;                 // 0-1
}
```

用途: 供 Step 5 策略（场景题贴近组织）、Step 5.5 热身、Step 6 场景题变量填充

#### 按 org_type 区分的搜索策略

| org_type | 主要数据源 | 搜索/query 策略 | interview_style_hints 来源 |
|----------|-----------|----------------|---------------------------|
| `enterprise` | Web Search + 面经 | 搜索：公司业务、产品/服务、融资/阶段、竞品、「{公司名} 面试 面经」 | 面经帖 + 公司公开信息 |
| `institution` | JD 文本推断为主 | 不依赖融资/产品矩阵；从 JD 提取：服务范围、职能定位、资质要求；可选搜索机构简介 | JD 职责动词（管理/服务/研究/教学）+ 组织类型默认风格 |
| `government` | JD 文本推断为主 | 搜索：单位职能、政策背景、招考/遴选特点；避免商业面经 query | JD 中的政策/程序/服务关键词 + 结构化/综合考察风格 |
| `unknown` | 混合策略 | 先尝试 Web Search；结果不足则降级为 JD 推断；`confidence` 取两者较高者 | Web 面经（若有）+ JD 推断（兜底） |

**institution / government 的 culture_keywords 提取规则**（来自 JD，非 Web）：
- 职责句中的高频动词（管理、服务、研究、执行、协调）
- 要求句中的价值观词（责任、严谨、奉献、创新、合规）
- 特殊约束（基层经历、轮岗、保密、加班强度）

#### 异常处理

| 异常 | 处理 |
|------|------|
| Web Search 无结果 | `data_source=inferred`，基于 JD 和行业常识推断 |
| 公司名称模糊/重名 | 返回 top 3 候选，请用户确认（阻断 Step 5 直到确认） |
| confidence < 0.3 | 跳过公司定制，场景题使用通用 `{company_name}` 变量 |

---

### Step 5: 面试策略生成

| 属性 | 值 |
|------|---|
| **触发** | Step 3 + Step 4 完成 |
| **模型** | `gpt-4o`（结构化输出） |
| **并行** | 否 |

#### 输入

```typescript
interface Step5Input {
  match_analysis: MatchAnalysis;
  company_profile: CompanyProfile;
  job_analysis: JobAnalysis;
  preferences: InterviewPreferences;
}
```

#### 输出

```typescript
interface InterviewStrategy {
  interview_style_profile: InterviewStyleProfile;
  phase_plan: PhasePlan[];
  competency_exam_plan: CompetencyExamPlan[];
  scenario_variables: ScenarioVariables;
  estimated_duration_min: number;
}

interface InterviewStyleProfile {
  tone: "coach" | "formal" | "stress" | "structured";
  pacing: "relaxed" | "standard" | "intense";
  follow_up_depth: "shallow" | "standard" | "deep";
  rationale: string;
}

interface PhasePlan {
  phase: "self_intro" | "resume_deep_dive" | "competency_assessment"
       | "candidate_questions";
  duration_min: number;
  objectives: string[];
}

interface CompetencyExamPlan {
  competency_id: string;
  priority: number;                   // 1 = 最高
  question_type: "behavioral" | "situational" | "knowledge" | "open";
  source: "resume_deep_dive" | "direct_question";
  related_experience_id?: string;
  max_questions: number;
}

interface ScenarioVariables {
  company_name: string;
  job_title: string;
  core_business: string;
  core_problem: string;
  key_metrics: string[];              // 从 JD 提取或推断
  stakeholders: string[];               // 从 JD/组织类型推断
}
```

用途: 驱动整个 Step 6 面试 Loop 的「剧本」

#### 异常处理

| 异常 | 处理 |
|------|------|
| 匹配度低 | 调整 phase_plan：减少 resume_deep_dive，增加 competency_assessment 中 soft skills |
| 时长不足 | 按 priority 裁剪 competency_exam_plan，保证 must 级全覆盖 |
| 用户指定 focus_areas | 提升对应 competency 的 priority |

---

### Step 5.5: 面试热身

| 属性 | 值 |
|------|---|
| **触发** | 用户确认开始面试（`status: ready → in_progress`） |
| **模型** | 模板引擎 + 可选 `gpt-4o`（润色开场白） |
| **并行** | 否 |

#### 输入

```typescript
interface Step55Input {
  strategy: InterviewStrategy;          // Step 5 输出
  preferences: InterviewPreferences;    // 含 interviewer_style
  company_profile: CompanyProfile;
  job_analysis: JobAnalysis;
}
```

来源: Step 5 输出 + 用户偏好

#### 输出

```typescript
interface WarmupOutput {
  opening_script: string;               // 面试官开场白（发送给用户）
  interviewer_style: "coach" | "formal" | "stress" | "structured";
  estimated_duration_min: number;
  phase_overview: string[];             // 各阶段一句话说明
  first_question_hint: "self_intro";    // 固定：引导自我介绍
}
```

用途: 作为 Step 6 的第一条面试官消息；建立预期、降低紧张感

#### 开场语气模板（按 interviewer_style）

| style | 语气特征 | 开场示例要点 |
|-------|---------|-------------|
| `coach` | 温和、鼓励、强调「这是练习」 | 「放轻松，按你的节奏来…」 |
| `formal` | 简洁、专业、中性 | 「本次面试约 {N} 分钟，流程如下…」 |
| `stress` | 高效、直接、略紧凑（非刁难） | 「时间有限，我们开始。首先…」 |
| `structured` | 条理清晰、逐步说明 | 「面试分四部分，第一部分…」 |

**固定包含信息**（所有 style 均需）：
1. 本次预计时长（来自 `strategy.estimated_duration_min`）
2. 流程概览：自我介绍 → 经历深挖 → 能力考察 → 候选人提问
3. 引导用户做 2-3 分钟自我介绍

#### 异常处理

| 异常 | 处理 |
|------|------|
| 用户未设置 interviewer_style | 默认 `coach` |
| 用户跳过热身直接答题 | 允许，但补发精简版 opening_script |
| 续面（paused → in_progress） | 跳过完整热身，仅发「欢迎回来，我们从 {phase} 继续」 |

---

### Step 6: 面试执行 Loop

面试阶段由三个子步骤循环组成：**6a 问题生成 → 6b 用户回答 → 6c 追问决策**

---

#### Step 6a: 问题生成

| 属性 | 值 |
|------|---|
| **触发** | 阶段开始 / 6c 决策为「下一题」 |
| **模型** | `gpt-4o` |
| **并行** | 否 |

##### 输入

```typescript
interface Step6aInput {
  strategy: InterviewStrategy;
  match_analysis: MatchAnalysis;
  resume_analysis: ResumeAnalysis;
  job_analysis: JobAnalysis;
  company_profile: CompanyProfile;
  interview_state: InterviewState;
  decision: FollowUpDecision | null;  // 6c 的输出（首轮为 null）
}
```

##### 输出

```typescript
interface GeneratedQuestion {
  question_id: string;
  phase: string;
  competency_ids: string[];
  question_type: "behavioral" | "situational" | "knowledge" | "open" | "follow_up";
  depth_layer: "L0" | "L1" | "L2" | "L3" | "L4";  // L0=主问题
  question_text: string;              // 面试官口吻的最终问题
  template_id?: string;               // 来源模板（question-bank 引用）
  variables_used: Record<string, string>;
  related_experience_id?: string;
  estimated_answer_min: number;
}
```

##### 生成规则

```
1. 按 phase_plan 顺序推进
2. 当前 phase 内，按 competency_exam_plan.priority 取未问标签
3. 从 competency_tags.yaml 取 question_types.template_hint
4. 填充 scenario_variables + resume experience 变量
5. 检查 asked_question_ids 去重
6. 如果是 follow_up，基于 decision.follow_up_angle 生成
```

##### 异常处理

| 异常 | 处理 |
|------|------|
| 所有计划题已问完但阶段未完 | 从 nice_to_have 标签补充 |
| 生成问题与已问重复 | 重新生成，最多 3 次 |
| 当前 phase 时间耗尽 | 6c 强制切换 phase |

---

#### Step 6b: 用户回答

| 属性 | 值 |
|------|---|
| **触发** | 6a 输出问题后，用户发送回答 |
| **模型** | 无（用户输入） |
| **并行** | 否 |

##### 输入

```typescript
interface Step6bInput {
  question: GeneratedQuestion;
  user_answer: string;                // 用户原始回答文本
  answer_timestamp: string;
}
```

##### 输出

```typescript
interface AnswerRecord {
  record_id: string;
  question_id: string;
  question_text: string;
  user_answer_raw: string;
  answer_summary: string;             // LLM 在 6c 中提取
  answer_duration_sec?: number;
  demonstrated_competencies: DemonstratedCompetency[];
  gaps: string[];
  quality_signals: AnswerQualitySignals;
  depth_reached: "L0" | "L1" | "L2" | "L3" | "L4";
  contradictions: string[];
}

interface DemonstratedCompetency {
  competency_id: string;
  strength: "strong" | "adequate" | "weak" | "not_demonstrated";
  evidence_quote: string;
}

interface AnswerQualitySignals {
  word_count: number;
  has_specific_example: boolean;
  has_quantified_result: boolean;
  addresses_question: boolean;        // 是否回应了问题核心
  structure_score: number;            // 0-3
  overall_quality: "strong" | "adequate" | "weak" | "insufficient";
}
```

---

#### Step 6c: 追问决策

| 属性 | 值 |
|------|---|
| **触发** | 6b 用户回答后 |
| **模型** | `gpt-4o-mini`（快速评估）或 `gpt-4o` |
| **并行** | 否 |

##### 输入

```typescript
interface Step6cInput {
  question: GeneratedQuestion;
  answer: string;
  answer_records: AnswerRecord[];     // 本次经历已有记录
  strategy: InterviewStrategy;
  interview_state: InterviewState;
}
```

##### 输出

```typescript
interface FollowUpDecision {
  action: "follow_up" | "next_topic" | "next_phase" | "end_interview"
      | "encourage_and_simplify";      // 情绪安抚 + 切换更简单题型
  reason: string;
  follow_up_angle?: string;           // action=follow_up 时
  next_depth_layer?: "L1" | "L2" | "L3" | "L4";
  encouragement?: string;             // 安抚/鼓励话术（对用户可见）
  simplify_question_type?: "behavioral" | "open";  // encourage_and_simplify 时
  max_follow_up_depth_override?: "L1" | "L2";       // 情绪模式下深度上限
}
```

##### 决策规则（自动化，非人工判断）

```
# ── 情绪感知（优先于常规规则）──
emotion_signals = ["紧张", "不知道说什么", "放弃", "太难了", "脑子空白", "我不行"]

if user_answer contains any emotion_signals:
  action = "encourage_and_simplify"
  encouragement = 按 interviewer_style 选取安抚话术
  max_follow_up_depth_override = "L1"
  simplify_question_type = "behavioral"  # 切换为更熟悉的经历题
  → 更新 interview_state.emotional_support_mode = true

if interview_state.consecutive_insufficient >= 3:
  action = "encourage_and_simplify"
  encouragement = "没关系，我们换一个问题试试…"
  simplify_question_type = "behavioral"
  interview_state.consecutive_insufficient = 0  # 重置计数

if interview_state.emotional_support_mode && answer.quality >= "adequate":
  interview_state.emotional_support_mode = false  # 恢复常规深度

# ── 常规决策 ──
if answer.quality == "insufficient" && same_layer_retries < 2:
  action = "follow_up", 换角度同层追问
  interview_state.consecutive_insufficient += 1
elif answer.quality == "insufficient":
  interview_state.consecutive_insufficient += 1
elif answer.quality >= "weak":
  interview_state.consecutive_insufficient = 0

if answer.quality == "weak" && depth < L2:
  action = "follow_up", next_depth_layer = current + 1
elif answer.quality >= "adequate" && depth < L3 && time_remaining > 50%:
  action = "follow_up", next_depth_layer = current + 1
elif same_direction_follow_ups >= 3:
  action = "next_topic"
elif phase_time_exceeded:
  action = "next_phase"
elif all_phases_complete:
  action = "end_interview"
else:
  action = "next_topic"

特殊:
- 检测到 contradictions → follow_up 验证
- 用户回答 "跳过"/"不知道" → next_topic（记录 gap）；consecutive_insufficient += 1
- 用户中途说 "结束"/"退出" → end_interview + status=paused
- emotional_support_mode 下 follow_up 深度不超过 max_follow_up_depth_override
```

**安抚话术示例**（写入 `encouragement`，按 style 选用）：

| style | 示例 |
|-------|------|
| `coach` | 「不用紧张，这就是一次练习。我们换个你更熟悉的方向聊聊。」 |
| `formal` | 「没关系，可以先想想。我换一个相关的问题。」 |
| `stress` | 「好的。下一题。」（简短，不施压） |
| `structured` | 「这部分可以跳过。进入下一个环节：…」 |

##### 异常处理

| 异常 | 处理 |
|------|------|
| 用户回答为空 | 追问一次「你可以先想想，不着急」；仍空则 next_topic |
| 用户回答极长（>2000字） | 正常处理，answer_summary 截断 |
| 用户要求跳过阶段 | 允许，`action=next_phase`，记录 skipped_phase |
| 检测到敏感/不当内容 | 礼貌引导回正题，不阻断 |

---

#### InterviewState（面试进行中状态）

```typescript
interface InterviewState {
  current_phase: "self_intro" | "resume_deep_dive" | "competency_assessment"
               | "candidate_questions";
  current_experience_id?: string;
  asked_question_ids: string[];
  answer_records: AnswerRecord[];
  phase_start_times: Record<string, string>;
  elapsed_min: number;
  skipped_phases: string[];
  candidate_questions: string[];      // 用户反向提问记录
  consecutive_insufficient: number;   // 连续 insufficient 计数（用于 6c 情绪感知）
  emotional_support_mode: boolean;    // 是否处于安抚/降难度模式
}
```

---

### Step 7: 评估报告生成

| 属性 | 值 |
|------|---|
| **触发** | Step 6c 决策 `end_interview` |
| **模型** | `gpt-4o`（结构化输出） |
| **并行** | 否 |

Step 7 分为两个子步骤：**7a 结构化生成** → **7b 人性化润色**

---

#### Step 7a: 结构化报告生成

##### 输入

```typescript
interface Step7Input {
  session: InterviewSession;          // 完整会话快照
  match_analysis: MatchAnalysis;
  job_analysis: JobAnalysis;
  resume_analysis: ResumeAnalysis;
  company_profile: CompanyProfile;
  interview_state: InterviewState;
}
```

来源: 完整会话快照

##### 输出（中间结构，含内部分级）

```typescript
interface EvaluationReportDraft {
  report_id: string;
  session_id: string;
  generated_at: string;
  language: "zh" | "en";

  overall_match: {
    level: "high" | "medium" | "low" | "mismatched";
    summary: string;
  };
  highlights: ReportHighlight[];
  improvement_areas: ImprovementArea[];
  resume_suggestions: string[];
  interview_tips: string[];
  learning_resources: LearningResource[];
  dimensions: DimensionEvaluation[];
  internal_scores: Record<string, "strong" | "adequate" | "needs_work">;
  next_actions: NextAction[];
  encouragement_draft: string;        // 7b 润色前的鼓励语草稿
}
```

用途: 作为 Step 7b 的输入；`internal_scores` 和 `band` **不进入用户可见文本**

---

#### Step 7b: 报告人性化润色

| 属性 | 值 |
|------|---|
| **触发** | Step 7a 完成后 |
| **模型** | `gpt-4o` |
| **并行** | 否 |
| **参考** | `evaluation-framework.md`（语气指南 DO/DON'T） |

##### 输入

```typescript
interface Step7bInput {
  draft: EvaluationReportDraft;
  evaluation_framework_ref: "evaluation-framework.md";
}
```

##### 输出（用户最终可见）

```typescript
interface EvaluationReport {
  report_id: string;
  session_id: string;
  generated_at: string;
  language: "zh" | "en";

  overall_match: { level: string; summary: string };
  highlights: ReportHighlight[];
  improvement_areas: ImprovementArea[];  // 含 current_observation / expected / suggestions
  resume_suggestions: string[];
  interview_tips: string[];
  learning_resources: LearningResource[];
  encouragement: string;
  dimensions: DimensionEvaluation[];     // 仅 summary 自然语言，无 band/score
  next_actions: NextAction[];

  // 以下字段仅存库，API 响应默认不返回
  _internal?: {
    scores: Record<string, "strong" | "adequate" | "needs_work">;
    bands: Record<string, string>;
  };
}
```

##### 人性化转换规则（引用 evaluation-framework.md）

| 内部字段 | 转化规则 | 禁止输出 |
|---------|---------|---------|
| `band: "needs_work"` | →「目前你在这方面…」+ 具体建议 | 「你不行」「不适合」 |
| `band: "strong"` | → 具体例证 + 「在 XX 回答中体现了…」 | 空洞「表现很好」 |
| `internal_scores` | 不写入用户可见字段 | 任何分数、排名、百分位 |
| `improvement_areas` | 每条按「当前观察 → 期望表现 → 具体建议」结构 | 攻击性批评 |
| `encouragement_draft` | 润色为真诚鼓励，用「目前/现阶段」 | 承诺「一定能过」 |

**Prompt 约束**（7b 必须注入）：
- 遵循 evaluation-framework.md 第二节 DO/DON'T
- 每个观点配 `EvidenceRef` 中的 answer 引用
- 区分「面试表现」与「实际能力」：「你可能是具备的，但展示不够充分」

##### 异常处理

| 异常 | 处理 |
|------|------|
| 7b 润色失败 | 使用 7a draft 降级输出，去除 `_internal` 字段后直出 |
| draft 含 band 泄露到 summary | 后处理正则扫描 `strong/adequate/needs_work/分`，强制重写 |

##### 共享数据结构

```typescript
interface ReportHighlight {
  title: string;
  description: string;
  evidence: EvidenceRef;
}

interface ImprovementArea {
  competency_id: string;
  competency_name: string;
  current_observation: string;
  expected_performance: string;
  suggestions: string[];
}

interface DimensionEvaluation {
  dimension_key: "job_match" | "authenticity" | "professional_depth"
               | "problem_solving" | "communication" | "self_awareness";
  dimension_name: string;
  summary: string;                    // 7b 输出：仅自然语言
  band?: "strong" | "adequate" | "needs_work";  // 仅 7a draft 含，7b 剥离
  evidence: EvidenceRef[];
}

interface EvidenceRef {
  answer_record_id: string;
  quote: string;
  context: string;
}

interface LearningResource {
  competency_id: string;
  resource_type: "book" | "course" | "practice" | "certification";
  title: string;
  reason: string;
}

interface NextAction {
  action: string;
  priority: "high" | "medium" | "low";
  type: "practice" | "study" | "resume_edit" | "retry_interview";
}
```

用途: 用户阅读、导出 PDF、历史对比、专项练习推荐

---

#### Step 7 维度映射与异常（7a 阶段）

| 评估维度 | 主要数据来源 |
|---------|------------|
| job_match | MatchAnalysis + competency_assessment 回答 |
| authenticity | resume_deep_dive 的 L1-L2 回答 + contradictions |
| professional_depth | knowledge 类问题 + prof_* 标签表现 |
| problem_solving | situational 类问题表现 |
| communication | 全程 AnswerQualitySignals.structure_score |
| self_awareness | 自我认知相关行为题 + 反向提问质量 |

#### 异常处理

| 异常 | 处理 |
|------|------|
| 面试提前退出（phase 未全完成） | 生成「阶段性简报」，标注 `{completed_phases}` 覆盖范围 |
| answer_records < 5 条 | 报告标注「样本有限」，降低 confidence |
| LLM 生成失败 | 重试 2 次；仍失败则基于规则引擎生成简版报告 |
| 用户语言为英文 | 报告全英文输出 |

---

## 四、API 调用汇总

| Step | API / 工具 | 模型 | 预估 Token | 调用次数/会话 |
|------|-----------|------|-----------|-------------|
| 0 | 文件解析服务 | — | — | 1 |
| 1 | Chat Completions | gpt-4o | ~4K in, ~2K out | 1 |
| 2 | Chat Completions + 规则引擎 | gpt-4o | ~3K in, ~1.5K out | 1 |
| 3 | 规则引擎 + Chat Completions | gpt-4o | ~2K in, ~1K out | 1 |
| 4 | Web Search + Chat Completions | gpt-4o | ~2K in, ~1K out | 1 |
| 5 | Chat Completions | gpt-4o | ~3K in, ~1K out | 1 |
| 5.5 | 模板 + 可选 gpt-4o | gpt-4o | ~500 in, ~300 out | 1 |
| 6a | Chat Completions | gpt-4o | ~2K in, ~500 out | 8-15 |
| 6c | Chat Completions | gpt-4o-mini | ~1.5K in, ~300 out | 8-15 |
| 7a | Chat Completions | gpt-4o | ~8K in, ~2K out | 1 |
| 7b | Chat Completions | gpt-4o | ~4K in, ~2K out | 1 |

**单会话预估总 Token**: ~60K-100K（含 Loop）

---

## 五、会话状态机

```mermaid
stateDiagram-v2
    [*] --> input_pending
    input_pending --> input_invalid: 校验失败
    input_invalid --> input_pending: 用户修正
    input_pending --> analyzing: 校验通过
    analyzing --> ready: 分析完成
    ready --> in_progress: 用户确认开始
    in_progress --> paused: 用户退出/断线
    paused --> in_progress: 用户续面
    paused --> completed: 用户要求生成阶段性报告
    in_progress --> completed: 面试正常结束
    in_progress --> abandoned: 用户放弃
    completed --> [*]
    abandoned --> [*]
```

### 中途退出处理

| 退出时机 | status | 可用操作 |
|---------|--------|---------|
| 分析阶段 | input_pending | 重新提交 |
| 面试 < 10 分钟 | paused | 续面 / 阶段性简报 / 放弃 |
| 面试 ≥ 10 分钟 | paused | 续面 / 完整报告（标注不完整）/ 放弃 |
| 用户明确放弃 | abandoned | 无 |

---

## 六、数据持久化

```typescript
// 数据库表建议
interface DBSchema {
  sessions: InterviewSession;
  answer_records: AnswerRecord;       // 按 session_id 索引
  reports: EvaluationReport;          // 按 session_id 1:1
  user_profiles: { user_id, preferences, interview_count };
}
```

### 关键索引

- `sessions(user_id, created_at DESC)` — 历史列表
- `sessions(status)` — 进行中会话恢复
- `answer_records(session_id, record_id)` — 报告 evidence 引用

---

## 七、与现有文档的映射关系

| 现有文档 | 对应 Pipeline Step | 关联数据结构 |
|---------|-------------------|-------------|
| SKILL.md 阶段一 | Step 0 | SessionInput, Step0Output |
| SKILL.md 阶段二 | Step 1-5 | ResumeAnalysis, JobAnalysis, MatchAnalysis, InterviewStrategy |
| SKILL.md 阶段三 | Step 5.5, 6a-6c | WarmupOutput, GeneratedQuestion, AnswerRecord, FollowUpDecision |
| SKILL.md 阶段四 | Step 7a-7b | EvaluationReportDraft, EvaluationReport |
| competency-framework.md | Step 2, 3 | CompetencyRequirement, MatchCell |
| competency_tags.yaml | Step 2, 6a | competency_id 全局引用 |
| question-bank.md | Step 6a | template_id, template_hint |
| evaluation-framework.md | Step 7b | 语气指南、DimensionEvaluation 人性化规则 |

---

## 八、下一步

确认本 Pipeline 定义后，将据此改写 `SKILL.md`（主流程文档），使其：
1. 每个阶段引用对应 Step 编号和数据结构
2. 去除行业偏见，改用 `competency_tags.yaml` 引用
3. 边界情况与状态机对齐
4. 面试 Loop 使用 6a/6b/6c 决策规则替代「人工判断」描述
