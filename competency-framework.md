# 能力映射工作流与使用指南

> **版本**：2.0.0  
> **依赖**：`competency_tags.yaml`（能力标签唯一权威来源）、`ai-pipeline.md` Step 1-3  
> **适用范围**：全行业全岗位

---

## 一、概述

### 1.1 本文档的定位

`competency-framework.md` **不再定义能力标签本身**。能力标签的完整定义（名称、描述、问题类型、评估要点、关键词映射规则）均在 **`competency_tags.yaml`** 中维护。

本文档描述的是**如何使用**该词汇表，完成：

```
JD 原始文本 ──→ competency_id 列表（Step 2）
简历原始文本 ──→ 经历 + 标签 + 证据强度（Step 1）
两者合并 ──→ 匹配矩阵与面试策略输入（Step 3）
```

### 1.2 与相关文件的分工

| 文件 | 角色 |
|------|------|
| `competency_tags.yaml` | **What**：30 个 `competency_id`、5 个职能维度、keyword_mapping_rules、消歧规则 |
| `competency-framework.md`（本文） | **How**：拆解流程、证据提取、评分公式、兜底策略 |
| `ai-pipeline.md` Step 1-3 | **When**：触发时机、输入/输出数据结构、异常处理 |
| `SKILL.md` | **UX**：面向 Agent 的四阶段交互规范 |

### 1.3 能力标签层级结构（引用，不重复定义）

标签体系为**三层**，全部以 `competency_tags.yaml` 为准：

```
第一层：职能维度（dimension）
  management | communication | analysis | execution | professional

第二层：具体能力标签（competency_id）
  例：mgmt_team_leadership、anal_problem_diagnosis、prof_domain_knowledge …
  共 30 个，行业中立命名

第三层：标签属性（每个 competency 下）
  question_types[]     → 出题类型与 template_hint
  evaluation_points    → 面试评估正/负向信号
  industry_examples[]  → 仅作理解参考，不参与映射逻辑
```

**引用规则**：代码与文档中只使用 `competency_id` 字符串；展示给用户时可附带 `name`（中文名）。

---

## 二、JD 拆解流程（Step 2）

> Pipeline 产出：`JobAnalysis.competency_requirements[]`  
> 每条要求对应一个或多个 `{ competency_id, priority, mapping_confidence, source_sentences }`

### 2.1 流程总览

```
JD 原始文本
  │
  ├─ 2.1 预处理：分句、去噪、识别 org_type
  │
  ├─ 2.2 规则引擎：keyword_mapping_rules 精确/模糊匹配
  │
  ├─ 2.3 LLM 兜底：未匹配句 → llm_classify
  │
  ├─ 2.4 消歧：competency_disambiguation（成对标签）
  │
  ├─ 2.5 priority 打分与合并
  │
  └─ 2.6 生成岗位画像（ideal_candidate_summary）
```

### 2.2 预处理：提取「要求句」

**输入**：`JobInput.responsibilities[]` + `JobInput.requirements[]`（Step 0 标准化后）

**操作**：

1. 每条职责/要求拆为独立句子或短语（保留原文）
2. 识别 priority 信号词（见 2.5）
3. 标注 `org_type`（enterprise / institution / government / unknown），**不**据此过滤标签——仅影响 Step 4 调研策略

**输出**：`RequirementSentence[]`：`{ text, section: "responsibility"|"requirement", line_index }`

### 2.3 规则引擎：精确匹配

读取 `competency_tags.yaml` → `keyword_mapping_rules`：

```
for each sentence in RequirementSentence[]:
  for each rule in keyword_mapping_rules:
    if sentence contains any rule.keywords[]:
      emit CompetencyRequirement {
        competency_id: rule.maps_to,
        mapping_confidence: rule.weight,
        source_sentences: [sentence.text]
      }
```

**匹配模式**：

- 精确包含：关键词完整出现在句中
- 模糊匹配（可选）：同义词表 / 编辑距离 ≤ 1（仅中文 2-4 字词）

**一词多标签**：一句可触发多条 rule，分别 emit，在 2.5 合并。

### 2.4 LLM 兜底分类

**触发**：某句在规则引擎中零匹配。

**输入**：未匹配句 + `competency_tags.yaml` 中全部 `competency_id` 与 `name` + `description`（摘要）

**输出**：

```typescript
{
  competency_id: string;
  mapping_confidence: number;  // 0-1，LLM 自评
}
```

**阈值**（与 yaml 中 `unmatched_keyword_fallback` 一致）：

- `confidence >= 0.6` → 正常写入 `competency_requirements[]`
- `confidence < 0.6` → 标记为 `custom_requirement`，Step 6 生成专属考察题，**不强行映射**到最近标签

### 2.5 消歧

读取 `competency_tags.yaml` → `competency_disambiguation` 及标签级 `distinction_note`。

**当前成对消歧**：

| 标签对 | 判定规则 |
|--------|---------|
| `anal_risk_decision` vs `prof_judgment_decision` | 句含「风险/止损/隐患/合规红线/避免损失」→ 前者；含「择优/方案比选/最优/专业判断/达成目标」→ 后者 |
| 兜底 | LLM 二次分类，取 confidence 较高者 |

> **可扩展**：此表并非穷尽。发现新的标签混淆对时，在 `competency_tags.yaml` 的 `competency_disambiguation` 中追加规则，并同步更新本节表格。

**禁止**：因 JD 来自某行业而默认映射到该行业专属标签——yaml 中不存在行业专属标签。

### 2.6 priority 打分与合并

**单句 priority 信号**：

| JD 表述 | priority | priority_score |
|---------|----------|----------------|
| 「必须」「必备」「硬性要求」 | `must` | 3 |
| 明确写出的要求（无特殊词） | `important` | 2 |
| 「优先」「加分」「了解即可」 | `nice_to_have` | 1 |

**合并规则**（同一 `competency_id` 多次命中）：

```
priority_score_final = sum(各句 priority_score)
priority_final =
  score >= 6 → must
  score >= 3 → important
  else       → nice_to_have
mapping_confidence_final = max(各次 confidence)
source_sentences_final = union(各次 source_sentences)
assessment_methods = 从 yaml 该标签的 question_types[].type 去重
```

### 2.7 生成岗位画像

汇总 `competency_requirements[]` 后，LLM 生成（结构化输出）：

- `job_profile.core_problem`：该岗位要解决的核心问题
- `job_profile.role_level` / `role_type`
- `ideal_candidate_summary`：1 段话，**仅引用已映射的 competency_id 名称**

### 2.8 跨行业映射示例

以下示例展示**同一套流程**在不同 JD 上的输出，标签均来自 yaml。

**示例 A：护士岗 JD**

| JD 原文 | competency_id | priority |
|---------|---------------|----------|
| 「严格执行护理操作规程和感染控制标准」 | `exec_compliance_standard` | must |
| 「良好的患者沟通与家属解释能力」 | `comm_customer_service` | must |
| 「带教新护士，参与护理质量改进」 | `mgmt_coaching_knowledge` | important |
| 「应急情况下的快速判断与处理」 | `exec_emergency_response` | must |

**示例 B：基金经理岗 JD**

| JD 原文 | competency_id | priority |
|---------|---------------|----------|
| 「独立开展行业与公司研究」 | `prof_domain_knowledge`、`anal_business_insight` | must |
| 「运用数据分析支持投资决策」 | `anal_data_metrics` | must |
| 「评估投资风险，控制下行」 | `anal_risk_decision` | must |
| 「在信息不完整时给出投资建议」 | `prof_judgment_decision` | important |

**示例 C：建筑工程师岗 JD**

| JD 原文 | competency_id | priority |
|---------|---------------|----------|
| 「按图纸与规范组织现场施工」 | `exec_project_delivery`、`exec_compliance_standard` | must |
| 「质量验收与整改闭环管理」 | `exec_quality_control` | must |
| 「协调各工种与分包单位」 | `comm_cross_functional` | must |
| 「识别施工安全隐患并督促整改」 | `anal_risk_decision` | must |

**示例 D：教师岗 JD（补充第三行业）**

| JD 原文 | competency_id | priority |
|---------|---------------|----------|
| 「扎实的学科专业知识」 | `prof_domain_knowledge` | must |
| 「设计符合学生特点的教学方案」 | `anal_creative_thinking` | important |
| 「与家长沟通学生表现」 | `comm_customer_service` | important |
| 「持续学习新课标与教学方法」 | `prof_continuous_learning` | must |

---

## 三、简历证据提取（Step 1）

> Pipeline 产出：`ResumeAnalysis.experiences[]`  
> 每段经历含 `competency_tags[]`、`evidence_strength`、`evidence_score`、`red_flags[]`

### 3.1 流程总览

```
简历文本
  │
  ├─ 3.1 分段：按时间线切分 Experience
  │
  ├─ 3.2 STAR 拆解：situation / task / action / result
  │
  ├─ 3.3 competency_id 标记：规则 + LLM
  │
  ├─ 3.4 evidence_score 计算 → evidence_strength
  │
  └─ 3.5 red_flags 检测
```

### 3.2 经历 → STAR 拆解

对每段 `Experience`，提取：

| 字段 | 说明 |
|------|------|
| **Situation** | 背景、组织、场景 |
| **Task** | 目标、职责、要解决的问题 |
| **Action** | 具体做法、方法、工具 |
| **Result** | 量化或定性成果 |

**转换规则**（经历 → 能力证据）：

1. **做了什么**（Action）→ 行为证据
2. **怎么做**（方法/工具）→ 关联 `prof_technical_operation` 或分析类标签
3. **结果是什么**（Result）→ 量化维度输入
4. **体现什么能力** → 一个或多个 `competency_id`

### 3.3 competency_id 标记

**两步**：

1. **规则**：经历描述中命中 `keyword_mapping_rules`（与 JD 共用同一规则表）
2. **LLM**：根据 STAR 全文，从 30 个标签中选 1-5 个最相关项，附 `confidence`

**输出结构**（每段经历）：

```typescript
TaggedCompetency {
  competency_id: string;
  confidence: number;       // 0-1
  evidence_snippet: string; // 简历原文支撑片段
}
```

仅保留 `confidence >= 0.5` 的标记；低于阈值的写入 `parse_warnings`，不进入匹配矩阵。

### 3.4 跨行业 evidence 示例

| 行业 | 简历片段（摘要） | competency_id | evidence_strength |
|------|-----------------|---------------|-------------------|
| 护士 | 「通过标准化交接流程，科室护理不良事件下降 15%」 | `exec_compliance_standard`、`exec_quality_control` | strong |
| 基金经理 | 「建立行业比较框架，覆盖 20+ 家公司，支持组合调仓」 | `anal_data_metrics`、`prof_domain_knowledge` | strong |
| 建筑工程师 | 「负责 XX 楼栋结构施工，按期交付并通过验收」 | `exec_project_delivery` | medium |
| 教师 | 「参与编写校本课程，完成 3 个单元教学设计」 | `anal_creative_thinking`、`prof_domain_knowledge` | medium |

---

## 四、evidence_strength 评分公式

### 4.1 evidence_score（0-9 分制）

对每个 `(Experience, competency_id)` 组合计算：

```
evidence_score = quantified + method_specificity + relevance_to_jd
```

每项 **0-3 分**，满分 **9 分**。

| 维度 | 0 分 | 1 分 | 2 分 | 3 分 |
|------|------|------|------|------|
| **quantified**（量化/可验证结果） | 无结果描述 | 定性结果（「效果良好」） | 单指标无量化基准 | 有数字+基准/范围（「从 A 到 B」「下降 15%」） |
| **method_specificity**（方法具体性） | 仅职责标题 | 泛化动词（「负责」「参与」） | 有方法名/流程名 | 有具体步骤、工具、规范名 |
| **relevance_to_jd**（与 JD 标签相关度） | 与目标 tag 无关 | 间接相关 | 直接相关但非核心 | 直接支撑 JD must 级同一 tag |

**relevance_to_jd** 在 Step 1 单独算简历时：用经历自洽的相关度（该 tag 是否与 STAR 强相关）；Step 3 匹配时可叠加 JD 侧 priority 加权。

### 4.2 evidence_strength 映射

| evidence_score | evidence_strength | 含义 | 匹配矩阵中的 resume_evidence |
|----------------|-------------------|------|------------------------------|
| 7-9 | `strong` | 强证据，可浅挖或作亮点 | `full` |
| 4-6 | `medium` | 中等，面试需 L1-L2 验证 | `partial` |
| 0-3 | `weak` | 弱，仅职责描述或含糊表述 | `needs_verification` 或 `none` |

### 4.3 定性示例对照（跨行业）

| 证据类型 | evidence_score | evidence_strength | 示例 |
|---------|----------------|-------------------|------|
| 量化 + 具体方法 + 高相关 | 8-9 | strong | 「采用 FMEA 排查产线瓶颈，良率从 92% 提升至 97%」（`anal_process_optimization`） |
| 量化但方法模糊 | 5-6 | medium | 「负责区域销售，业绩同比增长 30%」（`mgmt_goal_performance`） |
| 有方法但无量化 | 4-5 | medium | 「通过家访与个别辅导改善学困生参与率」（`comm_customer_service`） |
| 纯职责描述 | 0-3 | weak | 「协助完成日常护理工作」（`exec_project_delivery`） |

### 4.4 需要深挖的信号（red_flags）

以下信号写入 `ResumeAnalysis.red_flags[]`，并影响 Step 3 `deep_dive_targets`：

| type | 描述 | interview_action |
|------|------|------------------|
| `vague_ownership` | 「参与/协助/支持」占比高，功劳不清 | `deep_dive` |
| `timeline_gap` | 经历 < 6 个月或明显空窗 | `verify` |
| `data_without_context` | 亮眼数据无基准、时间、归因 | `deep_dive` |
| `skill_without_evidence` | 技能栏有 tag 关键词但经历中无应用 | `verify` |
| `contradiction` | 时间线或职责前后矛盾 | `verify` |

---

## 五、能力匹配（Step 3）

> 输入：`ResumeAnalysis` + `JobAnalysis`  
> 输出：`MatchAnalysis.match_matrix[]`、`deep_dive_targets[]`、`gap_areas[]`

### 5.1 匹配规则

对每个 `JobAnalysis.competency_requirements[]` 中的 `competency_id`：

```
if 简历存在 strong/medium 证据且 confidence >= 0.5:
  match_status = matched
  resume_evidence = full | partial
elif 存在 weak 证据或 red_flag 指向该 tag:
  match_status = unverified
  resume_evidence = needs_verification
else:
  match_status = missing
  resume_evidence = none
```

### 5.2 overall_match_level

| 条件 | level |
|------|-------|
| must 级 matched ≥ 60% | `high` |
| must 级 matched ≥ 30% | `medium` |
| must 级 matched < 30% 且有 transferable | `low` |
| 无相关经历且跨行业 | `mismatched` |

`mismatched` 时：输出 `transferable_strengths[]`，Step 5 切换「潜力评估模式」，**不**强行用 JD 行业标签贬低用户。

---

## 六、行业无关性保证

映射过程**不得**引入行业偏见，通过以下机制保障：

### 6.1 标签层

- 30 个 `competency_id` 均为**职能/能力**命名，无「互联网」「金融专属」标签
- `industry_examples` 仅存在于 yaml 中供人类理解，**不参与**规则引擎匹配

### 6.2 规则层

- `keyword_mapping_rules` 使用跨行业通用词（「协调」「合规」「带教」「风险」等）
- 禁止在规则中写死行业词 → 单一 tag 的映射（如「Python→某互联网标签」）
- **工具与分析类关键词的分工**（与 `competency_tags.yaml` keyword_mapping_rules 一致）：
  - `SQL`、`Excel`、`表格`、`透视表` → `prof_technical_operation`（工具操作能力）
  - `数据分析`、`数据驱动`、`BI`、`统计`、`统计学`、`概率` → `anal_data_metrics`（数据分析与指标解读）

### 6.3 推理层

- LLM 兜底 prompt 必须附带**完整 30 标签列表**，要求「选最贴切 tag，不得自创新 tag」
- 消歧仅使用 yaml 定义的 `competency_disambiguation`，不用「岗位所属行业」作消歧依据

### 6.4 验证层

- 映射结果审计：若 > 50% 的 must 标签来自 `custom_requirement`，触发 `parse_warnings`，建议用户补充 JD
- 跨行业场景：`mismatched` 不降低 soft skill 标签权重，避免「行业不对口 = 能力不行」的偏见

---

## 七、兜底策略

### 7.1 低 confidence 处理

| 场景 | confidence | 处理 |
|------|------------|------|
| JD 句 LLM 分类 | < 0.6 | → `custom_requirement`，专属面试题 |
| 简历 tag 标记 | < 0.5 | 丢弃该标记，写入 warning |
| 整份 JD 映射 | 全部 < 0.6 | LLM 全文推断模式重跑 Step 2 |
| 整份简历解析 | `parse_confidence` < 0.5 | Step 3 降低简历侧权重，加重面试验证 |

### 7.2 完全未匹配

| 场景 | 处理 |
|------|------|
| JD 映射结果为空 | 按 `job_profile.role_type` 启用默认标签集（见下） |
| JD 仅 1-2 条要求 | 继续 + `parse_warnings`；Step 5 增加通用 soft skills |
| 简历零经历 | 阻断 Step 3，引导 `supplements` 补充 |
| 简历与 JD 零交集 | `mismatched` + 潜力评估模式 |

**默认标签集**（`role_type` 兜底，来自 `ai-pipeline.md` Step 2）：

| role_type | 默认 competency_id |
|-----------|-------------------|
| `individual_contributor` | `exec_project_delivery`, `prof_domain_knowledge`, `comm_structured_expression` |
| `manager` | `mgmt_team_leadership`, `mgmt_goal_performance`, `comm_cross_functional` |
| `mixed` | 上述合并去重 |

### 7.3 custom_requirement 生命周期

```
JD 句 confidence < 0.6
  → custom_requirement { text, generated_question_hint }
  → Step 5 纳入 competency_exam_plan（priority = important）
  → Step 6 生成一次性 situational / knowledge 题
  → Step 7 报告单独列出「JD 特殊要求」评估，不强行并入现有 tag
```

---

## 八、快速参考

### 8.1 Pipeline 步骤对照

| 步骤 | 本文档章节 | 核心产出 |
|------|-----------|---------|
| Step 1 | 三、四 | `ResumeAnalysis` |
| Step 2 | 二 | `JobAnalysis.competency_requirements[]` |
| Step 3 | 五 | `MatchAnalysis` |

### 8.2 开发者检查清单

- [ ] 所有 tag 引用是否来自 `competency_tags.yaml` 的 `competency_id`？
- [ ] 规则引擎是否先跑、LLM 是否仅兜底？
- [ ] `anal_risk_decision` / `prof_judgment_decision` 是否走消歧？
- [ ] evidence_score 是否三项分别打分再求和？
- [ ] 低 confidence 是否进入 `custom_requirement` 而非强行映射？
- [ ] `mismatched` 是否输出 transferable，而非直接判「不适合」？

---

## 参考文件

| 文件 | 用途 |
|------|------|
| `competency_tags.yaml` | 标签定义、keyword_mapping_rules、消歧规则 |
| `ai-pipeline.md` | Step 1-3 数据结构、异常处理、API 调用 |
| `SKILL.md` | 面向用户的四阶段流程与交互规范 |
