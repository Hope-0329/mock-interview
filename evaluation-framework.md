# 评估报告人性化润色指南

> **版本**：2.0.0  
> **依赖**：`competency_tags.yaml`（`competency_id` 词汇表）、`ai-pipeline.md` Step 7b  
> **适用范围**：全行业全岗位

---

## 一、概述

### 1.1 本文档的定位

`evaluation-framework.md` 是 **Step 7b（报告人性化润色）的语气转换规则书**。

```
Step 7a：生成 EvaluationReportDraft
  ├── dimensions[].band          ← 用户不可见
  ├── internal_scores            ← 用户不可见
  └── improvement_areas[]      ← 含 competency_id + 结构化观察

Step 7b：读取本文档规则
  └── 输出 EvaluationReport     ← 仅自然语言，无 band/score/ranking
```

**核心职责**：将 Step 7a 的结构化结论转化为**温和、具体、可行动**的用户报告；**不暴露**内部分级字段。

### 1.2 与相关文件的分工

| 文件 | 角色 |
|------|------|
| `ai-pipeline.md` Step 7a | 产出 draft、evidence 引用、internal_scores |
| `evaluation-framework.md`（本文） | band → 自然语言、语气红线、段落模板 |
| `competency_tags.yaml` | 待提升领域用 `competency_id` / `name` 指代能力 |
| `SKILL.md` 阶段四 | 用户可见的报告章节结构 |

### 1.3 三条铁律

1. **不用分数、等级、ranking**（不对用户说 strong/adequate/7 分/中等偏上）
2. **不与其他候选人比较**
3. **不预测面试结果**（不说「一定能过」「过不了」）

---

## 二、六维度评估标准

每个维度对应 Step 7a 的 `dimension_key`。评估时关联 `competency_tags.yaml` 中的标签，**不按岗位类型**写死标准。

---

### 2.1 job_match（岗位匹配度）

**关联 competency**：JD `must` 级全部标签；重点看 `prof_domain_knowledge`、`exec_project_delivery` 及 JD 映射的其他 id。

#### 高质量表现 → 用户报告正面措辞

| 内部信号 | 转化为用户可见表述 |
|---------|-------------------|
| must 级标签多数有面试例证 | 「你在 {competency_name} 方面的经历与岗位要求高度契合，尤其在谈到 {experience} 时展现得较为充分」 |
| 能清醒描述差距 | 「你对自身与岗位的差距有清晰认识，这有助于你有针对性地准备」 |
| 跨行业但有可迁移能力 | 「虽然行业背景不同，但你在 {competency_id 如 exec_adaptability_resilience} 上展现了可迁移的优势」 |

**跨行业示例（正面）**：

- 护士应聘专科岗：「你在 `exec_compliance_standard` 相关的规范执行经历与岗位高度相关…」
- 基金经理应聘研究岗：「你在 `anal_data_metrics` 与 `prof_domain_knowledge` 上的实践与 JD 核心要求较为匹配…」
- 教师应聘教研岗：「你在 `anal_creative_thinking` 与 `mgmt_coaching_knowledge` 上的经验对当前岗位很有价值…」

#### 待提升表现 → 建设性建议措辞

| 内部信号 | 转化为用户可见表述 |
|---------|-------------------|
| must 级标签缺失 | 「目前你在 {competency_name} 方面的直接经验还比较有限，建议在准备中重点补充相关案例」 |
| 经历相关但展示不足 | 「你可能是具备 {competency_name} 能力的，但在面试中展示得不够充分，建议用 STAR 结构重新组织」 |
| 整体不对口 | 「现阶段与 JD 核心要求的重合度不高，建议优先突出可迁移能力，并坦诚说明学习转化计划」 |

#### 用户不可见的内部信号（仅 Step 7a）

- `MatchAnalysis.overall_match_level`：high / medium / low / mismatched
- must 级 `match_matrix` 中 matched 占比
- `transferable_strengths[]` 列表

---

### 2.2 authenticity（经验真实性）

**关联 competency**：简历深挖阶段所有经历；与 `red_flags`（vague_ownership、data_without_context 等）强相关。

#### 高质量表现 → 正面措辞

- 「在 {experience} 的深挖中，你能提供具体的时间、做法和结果，前后描述一致」
- 「你能客观谈到项目的不足与局限，这种坦诚增加了回答的可信度」
- 「对功劳归属表述清晰，能准确说明『我』与『我们』的分工」

**跨行业示例**：

- 建筑工程师：「关于 {标段} 验收经历，你能说清验收标准、时间节点与个人职责…」
- 护士：「关于 {护理改进} 项目，你能具体说明操作步骤与效果依据…」
- 公务人员：「关于 {调研任务}，你能还原过程细节与文稿形成逻辑…」

#### 待提升表现 → 建设性建议

- 「在聊到 {experience} 时，部分细节描述比较概括，建议准备时补充更多可验证的信息（时间、标准、结果）」
- 「建议提前梳理关键经历的『我』的具体贡献，避免过多使用『参与』『协助』而缺少个人动作」
- 「部分数据描述缺少基准或背景，建议补充分母、周期或对比参照」

#### 内部信号（仅 Step 7a）

- `AnswerRecord.contradictions[]` 非空
- `ResumeAnalysis.red_flags[]` 类型与 `interview_action`
- L1-L2 追问后 `quality_signals.overall_quality` 分布

---

### 2.3 professional_depth（专业深度）

**关联 competency**：`prof_*` 维度标签（如 `prof_domain_knowledge`、`prof_technical_operation`、`prof_regulation_compliance`、`prof_judgment_decision`）。

#### 高质量表现 → 正面措辞

- 「你对 {core_concept} 的理解比较到位，能用自己的话解释并结合 {experience} 举例」
- 「在 {competency_name} 相关问题上，你展现了独立判断，而非仅复述概念」
- 「你知道知识的边界，对不确定部分能诚实说明需要查阅或请教」

**跨行业示例**：

- 护士 + `prof_domain_knowledge`：「你对标准预防核心要点的理解准确，并能联系临床场景…」
- 基金 + `anal_data_metrics`：「你能说清关注指标的定义与分析逻辑…」
- 建筑 + `prof_regulation_compliance`：「你对 {规范名称} 的关键条款理解清晰…」

#### 待提升表现 → 建设性建议

- 「目前你对 {competency_name} 的认知偏基础层面，建议结合岗位 JD 深化 {core_concept} 的系统学习」
- 「回答较多停留在概念层，建议每个观点配一个实际工作/学习中的例子」
- 「对 {regulation_type} 的了解还可以更具体，建议梳理与岗位直接相关的 3-5 条核心要求」

#### 内部信号（仅 Step 7a）

- knowledge 类题 `demonstrated_competencies[].strength`
- `prof_*` 标签在 `AnswerRecord` 中的 weak / not_demonstrated 计数

---

### 2.4 problem_solving（问题解决）

**关联 competency**：`anal_*` 与 `mgmt_*` 决策类标签（如 `anal_problem_diagnosis`、`mgmt_resource_priority`、`anal_risk_decision`、`prof_judgment_decision`）。

#### 高质量表现 → 正面措辞

- 「在案例题中，你先界定了问题范围再给出方案，逻辑链条完整」
- 「你考虑了 {constraint}（时间/资源/合规）等约束，方案具有落地感」
- 「你能主动提出备选方案或风险缓释措施，思考较为周全」

**跨行业示例**：

- 生产 + `anal_problem_diagnosis`：「良率异常排查时，你的假设顺序和验证思路清晰…」
- 医院 + `mgmt_resource_priority`：「在资源有限下的优先级判断有明确标准…」
- 政务 + `anal_process_optimization`：「流程改进建议从现状瓶颈入手，有可执行性…」

#### 待提升表现 → 建设性建议

- 「建议在案例题中先确认背景与约束，再展开方案，会让回答更有说服力」
- 「目前方案偏理想化，建议补充『谁来做、何时做、如何验收』等落地细节」
- 「思路略显单一，建议练习『至少两个可选方案 + 比较维度』的表达方式」

#### 内部信号（仅 Step 7a）

- situational 题 `structure_score`、`has_specific_example`
- `FollowUpDecision` 中同题 follow_up 次数与最终 depth

---

### 2.5 communication（沟通表达）

**关联 competency**：`comm_structured_expression`、`comm_written_documentation` 等；贯穿全程 `AnswerQualitySignals`。

#### 高质量表现 → 正面措辞

- 「你的表达整体清晰有条理，在 {question_topic} 的回答中结构完整」
- 「你能用简练语言说明复杂问题，举例恰当」
- 「回答长度适中，核心观点突出」

**跨行业示例**：

- 教师：「在描述教学案例时，背景-行动-结果层次分明…」
- 销售：「在说明客户沟通经历时，重点突出、节奏得当…」
- 工程师：「向非专业人士解释技术方案时，类比运用得当…」

#### 待提升表现 → 建设性建议

- 「建议在回答前先想好 2-3 个关键点，再按顺序展开，会让表达更精炼」
- 「部分回答跳跃性较强，建议使用『首先-其次-最后』或 STAR 结构组织」
- 「核心观点出现较晚，建议先给结论再展开细节」

#### 内部信号（仅 Step 7a）

- 全程 `structure_score` 均值
- `word_count` 异常（过短/过长）占比
- 口头禅密度（LLM 标注，不对用户展示）

---

### 2.6 self_awareness（自我认知）

**关联 competency**：`prof_continuous_learning`、`exec_adaptability_resilience`、`prof_ethics_integrity`；含 `candidate_questions` 质量。

#### 高质量表现 → 正面措辞

- 「你能客观说出优劣势，并给出具体例子，自我认知较为清晰」
- 「你对 {job_title} 的理解与职业规划有内在逻辑，不是空泛口号」
- 「反向提问展现了你对岗位真实关切（如 {topic}），思考有一定深度」

**跨行业示例**：

- 护士：「能坦诚谈到短期需要加强的 `{competency_name}`，并给出改进方向…」
- 基金：「职业规划与投研能力积累路径一致…」
- 建筑：「能反思项目中的不足而非仅强调成绩…」

#### 待提升表现 → 建设性建议

- 「劣势描述略显笼统，建议用具体情境代替『太追求完美』等泛化表述」
- 「职业规划可以进一步回答『你想解决什么问题、创造什么价值』」
- 「反向提问较常规，建议准备 2-3 个针对 {company_name} 或 {job_title} 的具体问题」

#### 内部信号（仅 Step 7a）

- 失败/挫折类 behavioral 题是否有真实例证
- `candidate_questions[]` 数量与深度标注
- 变相自夸模式检测（LLM 内部 flag）

---

## 三、语气转换规则：band → 自然语言

Step 7b **不得**将左列词汇写入用户可见字段。

| 内部 band（7a） | 用户报告转换策略 | 示例句式 |
|----------------|-----------------|---------|
| `strong` | 具体例证 + 能力名 | 「在 {question} 的回答中，你展现了较强的 {competency_name}…」 |
| `adequate` | 肯定基础 + 微调建议 | 「{competency_name} 有一定基础，若能在 {aspect} 上更具体会更出色」 |
| `needs_work` | 「目前/现阶段」+ 差距 + 建议 | 「目前你在 {competency_name} 方面…，建议通过 {action} 提升」 |

| 内部字段 | 处理方式 |
|---------|---------|
| `internal_scores` | 仅存 `_internal`，API 默认不返回 |
| `DimensionEvaluation.band` | 7b 输出前剥离，仅保留 `summary` |
| `overall_match_level: mismatched` | 转为「重合度不高」+ 可迁移能力强调，不说「不适合」 |
| `encouragement_draft` | 润色为具体、真诚、不承诺结果的收尾 |

**区分「面试表现」与「实际能力」**（7b 必用句式）：

> 「你可能是具备 {competency_name} 能力的，但在本次面试中展示得不够充分，建议在 {preparation_action} 上多做准备。」

---

## 四、评估用语 10 条红线

以下表达**禁止**出现在用户可见报告中（Step 7b 后处理须扫描拦截）：

| # | 禁止表达 | 应改为 |
|---|---------|--------|
| 1 | 「给你打 X 分」 | 删除；用具体观察代替 |
| 2 | 「中等偏上/下游/前 XX%」 | 删除 ranking 表述 |
| 3 | 「比大多数候选人…」 | 仅描述用户自身表现 |
| 4 | 「你不适合这个岗位」 | 「目前与 JD 核心要求的重合度…」 |
| 5 | 「这回答很差/不行」 | 「这部分还有提升空间…」 |
| 6 | 「肯定/一定能通过面试」 | 「做好 {action} 后会有更充分准备」 |
| 7 | 「strong / adequate / needs_work」 | 转为自然中文描述 |
| 8 | 空洞「整体表现很好」 | 必须配 1 条以上 evidence 例证 |
| 9 | 「作为 {岗位} 你必须…」（居高临下） | 「该岗位通常希望看到…」 |
| 10 | 未经验证的指控（「你编造经历」） | 「细节建议进一步补充，以便更有说服力」 |

---

## 五、报告段落模板

以下模板供 Step 7b 组装 `EvaluationReport` 各章节。`{…}` 须替换为 evidence 引用或 competency 名称。

### 5.1 整体匹配度（3-5 句）

```
【开头】先给总体判断（匹配 / 部分匹配 / 需加强准备），语气中性专业。
【中段】点出 1-2 个最相关的 competency 匹配或缺口。
【跨行业】若 mismatched，说明可迁移优势而非否定。
【收尾】一句面向准备方向的展望，不承诺结果。
```

**示例**（基金经理岗）：

> 整体来看，你在研究分析与数据解读方面的积累与岗位核心要求较为契合，尤其在谈到行业比较框架时展现较为充分。目前在风险缓释表述的系统性上还有加强空间。若针对 JD 中的合规与风控要求做定向准备，你的现有基础可以更好地呈现。

### 5.2 亮点优势（每条 1-2 句）

```
【competency_name】+ 具体表现 + EvidenceRef（在哪题/哪段经历中体现）
```

**示例**：

> **跨部门协作（comm_cross_functional）**：在描述与 {stakeholder} 对接的经历时，你能清晰说明各方诉求与对齐过程，展现了良好的协同意识。

### 5.3 待提升领域（每条三段式）

```
【competency_id / competency_name】
→ 当前观察：{objective_observation}（引用 interview 中的具体表现）
→ 期望表现：{job_title} 通常希望看到 {expected_behavior}
→ 具体建议：1-3 条可执行 action
```

**跨行业示例**（护士，`exec_quality_control`）：

> **质量管控与细节管理（exec_quality_control）**  
> → 当前观察：谈到护理质控经历时，对质量标准的描述偏概括，缺少可验证细节。  
> → 期望表现：相关岗位通常希望听到明确的标准、检查方式与改进闭环。  
> → 具体建议：① 准备 1 个含指标/检查清单的完整案例；② 说明发现偏差后的上报与跟进流程。

### 5.4 简历优化建议（2-4 条 bullet）

```
- 针对 {competency_id}：建议在 {experience_section} 补充 {missing_evidence}
- 将「{vague_phrase}」改为含 {action + result} 的表述
- 若 {red_flag_type} 存在，建议补充 {context}
```

### 5.5 面试策略建议（2-4 条 bullet）

```
- 针对 {company_name} / {org_type}：准备 {interview_style_hint} 类问题
- 重点练习 {competency_id} 相关的 behavioral / situational 题
- 表达上：回答前先列 2-3 要点；案例题先澄清约束再答
- 反向提问准备：{suggested_question_topic}
```

### 5.6 学习资源推荐（按 competency_id）

不对用户展示「书单清单式堆砌」；每条说明**与哪个 competency 相关、为什么推荐**。

```
【competency_name】推荐方向：{resource_type} — {title_or_channel}
理由：针对你在 {observation} 上的缺口
```

**跨行业示例**：

| competency_id | 推荐方向（示例） |
|---------------|----------------|
| `prof_regulation_compliance` | 岗位相关法规汇编 / 行业主管部门公开指南 |
| `anal_data_metrics` | 与岗位相关的统计分析入门课程或业务指标手册 |
| `comm_structured_expression` | STAR 结构刻意练习、模拟面试复述录音 |

### 5.7 鼓励收尾（1-2 句）

```
肯定 1 个具体优势 + 1 个可操作的下一步，不空泛、不承诺录取。
```

**示例**：

> 你有扎实的 {competency_name} 基础，接下来若在 {focus_area} 上各准备 1-2 个完整案例，面试中的表现会更加充分。

---

## 六、Step 7b 执行检查清单

润色完成后，逐项确认：

- [ ] 用户可见文本中无 band / score / ranking / 百分比
- [ ] 每个亮点至少有 1 条 `EvidenceRef` 支撑
- [ ] 每个待提升项含「当前观察 → 期望 → 建议」三段
- [ ] 待提升项使用 `competency_id` 或 yaml 中的 `name`，非岗位黑话
- [ ] 未与其他候选人比较，未预测面试结果
- [ ] `mismatched` 场景已强调可迁移能力
- [ ] 扫描通过「10 条红线」
- [ ] `_internal` 字段未泄露至 API 默认响应

---

## 参考文件

| 文件 | 用途 |
|------|------|
| `ai-pipeline.md` Step 7a-7b | Draft 结构、7b 输入输出、后处理规则 |
| `competency_tags.yaml` | competency_id、name、evaluation_points |
| `SKILL.md` 阶段四 | 用户可见报告章节与复盘机制 |
