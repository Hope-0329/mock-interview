# 行业中立问题模板库

> **版本**：2.0.0  
> **依赖**：`competency_tags.yaml`（`competency_id` 与 `question_types.template_hint`）、`ai-pipeline.md` Step 6a  
> **代码读取**：`question_bank.yaml`（与本文档同步，供 Step 6a 程序加载）

---

## 一、概述

### 1.1 定位

本文档是 **Step 6a（问题生成）的模板种子库**，不是可直接照搬的固定题库。

```
InterviewStrategy.competency_exam_plan[]
  + competency_tags.yaml（template_hint）
  + 本文档（结构化模板 + 变量定义）
  + scenario_variables / ResumeAnalysis
        ↓
  GeneratedQuestion.question_text
```

### 1.2 使用原则

1. **绝不直接照搬**：生成时必须填充 `{变量}`，并结合 JD、简历、组织信息改编措辞
2. **competency_id 驱动**：每题锚定 1-3 个 yaml 中的标签，不按岗位分类选题
3. **行业中立**：模板文本不暗示特定职业；行业差异仅通过**变量填充**体现
4. **去重**：写入 `asked_question_ids`，同一 session 不重复同一 `template_id`

### 1.3 模板元数据结构

每个模板在生成时映射为：

```typescript
interface QuestionTemplate {
  template_id: string;              // 本文档内的唯一 ID，如 "beh_001"
  question_type: "behavioral" | "situational" | "knowledge" | "open";
  competency_ids: string[];         // 引用 competency_tags.yaml
  template_text: string;            // 含 {变量} 的题干
  variables: VariableDef[];         // 变量说明
  follow_up_hints: {                // L1-L3 追问角度建议
    L1?: string;
    L2?: string;
    L3?: string;
  };
  estimated_answer_min: number;
}
```

---

## 二、模板分类总览

| question_type | 用途 | 典型 depth_layer |
|---------------|------|------------------|
| `open` | 自我介绍及开放追问 | L0 |
| `behavioral` | 过去行为验证（STAR） | L0 → L1-L3 深挖 |
| `situational` | 假设场景，考察思维与决策 | L0 |
| `knowledge` | 领域知识、规范、概念理解 | L0 |

---

## 三、open 类模板

> 主要用于 Phase `self_intro`；锚定 `comm_structured_expression` 等

### open_001 — 亮点展开

| 字段 | 内容 |
|------|------|
| **competency_ids** | `comm_structured_expression` |
| **template_text** | 你提到你最自豪的是 {highlight_item}，能展开说说你在其中的核心贡献吗？ |
| **estimated_answer_min** | 2 |

| 变量 | 来源 | 说明 |
|------|------|------|
| `{highlight_item}` | 用户自我介绍原文 | 用户提到的项目/经历/成就 |

**行业填充示例**：

| 行业 | `{highlight_item}` 示例 |
|------|------------------------|
| 医疗 | 「降低科室不良事件的那项改进」 |
| 金融 | 「独立完成的那次行业深度研究」 |

**追问角度**：L1 角色与职责 → L2 具体做法与结果 → L3 经验对 `{job_title}` 的关联

---

### open_002 — 优势例证

| 字段 | 内容 |
|------|------|
| **competency_ids** | `comm_structured_expression` |
| **template_text** | 你说自己的优势是 {self_claimed_strength}，能不能给一个具体的例子？ |

| 变量 | 来源 |
|------|------|
| `{self_claimed_strength}` | 用户自我介绍中的自我评价 |

**行业填充示例**：

| 行业 | 示例 |
|------|------|
| 教育 | 「擅长因材施教」 |
| 制造 | 「善于现场协调与问题排查」 |

---

### open_003 — 经历与岗位关联

| 字段 | 内容 |
|------|------|
| **competency_ids** | `exec_adaptability_resilience` |
| **template_text** | 你提到了 {past_experience}，它和现在的 {job_title} 有什么关联？ |

**行业填充示例**：

| 行业 | `{past_experience}` |
|------|---------------------|
| 零售 | 「连锁门店督导经历」 |
| 公务 | 「基层调研项目经历」 |

---

## 四、behavioral 类模板

> 设计思路：用**过去真实行为**验证 `competency_id`；回答期望 STAR 结构

### beh_001 — 团队带领

| 字段 | 内容 |
|------|------|
| **competency_ids** | `mgmt_team_leadership` |
| **template_text** | 请描述一次你带领 {team_context} 完成 {challenging_goal} 的经历，你具体做了什么？ |
| **estimated_answer_min** | 3 |

| 变量 | 来源 | 说明 |
|------|------|------|
| `{team_context}` | `scenario_variables.stakeholders` 或简历 | 团队/班组/科室等 |
| `{challenging_goal}` | JD `core_problem` | 挑战性目标 |

**行业填充示例**：

| 行业 | `{team_context}` | `{challenging_goal}` |
|------|------------------|----------------------|
| 医疗 | 护理小组 | 高峰期保障患者安全与流转效率 |
| 建筑 | 施工班组 | 在工期压力下完成主体封顶 |

**追问 hints**：L1 团队规模与分工 → L2 最大困难与应对 → L3 若重来会改变什么决策

---

### beh_002 — 跨部门协作

| 字段 | 内容 |
|------|------|
| **competency_ids** | `comm_cross_functional` |
| **template_text** | 请描述一次最复杂的跨{org_unit}协作，涉及哪些方？你如何推动事项落地？ |

| 变量 | 说明 |
|------|------|
| `{org_unit}` | 部门/科室/工种/外部单位，中性词 |

**行业填充示例**：

| 行业 | `{org_unit}` |
|------|-------------|
| 医院 | 科室 |
| 供应链 | 部门 |

---

### beh_003 — 高压多任务

| 字段 | 内容 |
|------|------|
| **competency_ids** | `exec_time_pressure` |
| **template_text** | 描述一次你在 {pressure_context} 下同时处理多项紧急任务的经历，你如何排序和推进？ |

**行业填充示例**：

| 行业 | `{pressure_context}` |
|------|---------------------|
| 急诊医疗 | 高峰时段 |
| 月末财务 | 结账期 |

---

### beh_004 — 持续学习

| 字段 | 内容 |
|------|------|
| **competency_ids** | `prof_continuous_learning` |
| **template_text** | 最近一年你自学或进修的 {skill_or_knowledge} 是什么？怎么学的？用在哪里了？ |

**行业填充示例**：

| 行业 | `{skill_or_knowledge}` |
|------|------------------------|
| 护士 | 新护理指南或新设备操作 |
| 工程师 | 新规范或新材料标准 |

---

### beh_005 — 适应变化

| 字段 | 内容 |
|------|------|
| **competency_ids** | `exec_adaptability_resilience` |
| **template_text** | 描述一次你面临 {change_type} 并成功适应的经历，最难的是什么？ |

| 变量 | 说明 |
|------|------|
| `{change_type}` | 组织调整/职责变化/业务转型等 |

**行业填充示例**：

| 行业 | `{change_type}` |
|------|----------------|
| 并购整合期企业 | 组织架构合并 |
| 学校 | 新课标推行 |

---

### beh_006 — 辅导与传承

| 字段 | 内容 |
|------|------|
| **competency_ids** | `mgmt_coaching_knowledge` |
| **template_text** | 请举例说明你如何辅导 {trainee_role} 或沉淀 {knowledge_asset}，效果如何？ |

**行业填充示例**：

| 行业 | `{trainee_role}` | `{knowledge_asset}` |
|------|------------------|---------------------|
| 制造 | 新入职技工 | 作业指导书 |
| 律所 | 实习同事 | 案件复盘模板 |

---

### beh_007 — 冲突协调

| 字段 | 内容 |
|------|------|
| **competency_ids** | `mgmt_conflict_resolution` |
| **template_text** | 请描述一次你处理 {conflict_parties} 之间分歧的经历，结果如何？ |

**行业填充示例**：

| 行业 | `{conflict_parties}` |
|------|---------------------|
| 物业 | 业主与施工方 |
| 采购 | 生产部门与供应商 |

---

### beh_008 — 失败与反思

| 字段 | 内容 |
|------|------|
| **competency_ids** | `exec_adaptability_resilience`、`prof_ethics_integrity` |
| **template_text** | 讲讲你经历过的一次 { setback_type }，当时怎么想的？后来怎么走出来的？ |

**行业填充示例**：

| 行业 | `{setback_type}` |
|------|-----------------|
| 销售 | 重要项目未中标 |
| 科研 | 实验方案失败 |

---

### beh_009 — 目标与绩效管理

| 字段 | 内容 |
|------|------|
| **competency_ids** | `mgmt_goal_performance` |
| **template_text** | 请举例说明你如何将 {overall_goal} 分解到 {execution_unit}，并跟踪达成情况？未达目标时你怎么处理？ |
| **estimated_answer_min** | 3 |

| 变量 | 来源 | 说明 |
|------|------|------|
| `{overall_goal}` | JD / `scenario_variables` | 上级或组织层面的目标 |
| `{execution_unit}` | 简历 / JD | 个人/班组/科室/团队等执行单元 |

**行业填充示例**：

| 行业 | `{overall_goal}` | `{execution_unit}` |
|------|------------------|---------------------|
| 零售 | 季度区域营业额提升 15% | 各门店及店员 |
| 事业单位 | 年度公共服务满意度达标 | 本科室成员 |

**追问 hints**：L1 分解方法与指标 → L2 跟踪节奏与数据依据 → L3 未达标时的调整动作

---

### beh_010 — 书面表达与信息记录

| 字段 | 内容 |
|------|------|
| **competency_ids** | `comm_written_documentation` |
| **template_text** | 请介绍你写过最重要的一份 {document_type}，你如何组织内容、确保准确，读者是谁？ |
| **estimated_answer_min** | 2 |

| 变量 | 说明 |
|------|------|
| `{document_type}` | 报告/记录/方案/公文/SOP 等，从 JD 推断 |

**行业填充示例**：

| 行业 | `{document_type}` |
|------|-------------------|
| 医疗 | 护理交接记录或质控报告 |
| 工程咨询 | 可行性分析报告 |

**追问 hints**：L1 文档结构与目的 → L2 如何保证信息准确 → L3 读者反馈与修订过程

---

### beh_011 — 谈判或影响决策

| 字段 | 内容 |
|------|------|
| **competency_ids** | `comm_negotiation_influence` |
| **template_text** | 描述一次你需要说服 {counterparty} 接受 {proposal} 的经历，对方的顾虑是什么？你如何回应？ |
| **estimated_answer_min** | 3 |

| 变量 | 说明 |
|------|------|
| `{counterparty}` | 对方角色：客户/供应商/上级/协作部门等 |
| `{proposal}` | 你推动的方案、条件或决策 |

**行业填充示例**：

| 行业 | `{counterparty}` | `{proposal}` |
|------|-----------------|--------------|
| 采购 | 供应商 | 降价 5% 且保持交付质量 |
| 社区工作 | 居民代表 | 调整公共空间使用方案 |

**追问 hints**：L1 对方核心诉求 → L2 你的论据与让步空间 → L3 最终结果与复盘

---

### beh_012 — 合规标准执行

| 字段 | 内容 |
|------|------|
| **competency_ids** | `exec_compliance_standard` |
| **template_text** | 描述一次你在 {compliance_context} 下严格执行 {standard_or_procedure} 的经历，有没有面临赶进度或变通的压力？ |
| **estimated_answer_min** | 3 |

| 变量 | 说明 |
|------|------|
| `{compliance_context}` | 工作场景 |
| `{standard_or_procedure}` | 规范、制度、操作规程名称 |

**行业填充示例**：

| 行业 | `{standard_or_procedure}` |
|------|---------------------------|
| 护士 | 无菌操作与感染控制流程 |
| 银行柜员 | 现金业务双人复核制度 |

**追问 hints**：L1 规范内容与重要性 → L2 压力来源与应对 → L3 若变通会带来什么后果

---

### beh_013 — 质量控制与改进

| 字段 | 内容 |
|------|------|
| **competency_ids** | `exec_quality_control` |
| **template_text** | 请描述一次你发现 {quality_issue} 并推动改进的经历，你用什么标准判断质量？效果如何？ |
| **estimated_answer_min** | 3 |

| 变量 | 说明 |
|------|------|
| `{quality_issue}` | 质量问题、偏差或风险点 |

**行业填充示例**：

| 行业 | `{quality_issue}` |
|------|-------------------|
| 药品生产 | 批次检验数据异常 |
| 编辑出版 | 稿件事实性错误 |

**追问 hints**：L1 发现方式与标准 → L2 纠正与跟进闭环 → L3 预防再发的机制

---

## 五、situational 类模板

> 设计思路：给**假设场景**，考察分析、决策、执行路径；变量来自 `scenario_variables`

### sit_001 — 异常诊断

| 字段 | 内容 |
|------|------|
| **competency_ids** | `anal_problem_diagnosis` |
| **template_text** | 假设你负责的 {business_object} 出现 {anomaly}，你的排查思路是什么？ |
| **estimated_answer_min** | 4 |

| 变量 | 来源 |
|------|------|
| `{business_object}` | 岗位负责的业务/产线/班级/ portfolio 等 |
| `{anomaly}` | JD 或行业常见的异常现象 |

**行业填充示例**：

| 行业 | `{business_object}` | `{anomaly}` |
|------|---------------------|-------------|
| 生产 | 3 号产线 | 良率连续三天下降 |
| 基金 | 某行业组合 | 回撤超出预警线 |

**追问 hints**：L1 先确认指标定义 → L2 排除假设的顺序 → L3 根因确认与改进动作

---

### sit_002 — 资源冲突决策

| 字段 | 内容 |
|------|------|
| **competency_ids** | `mgmt_resource_priority` |
| **template_text** | 目前有 {task_count} 项任务同时推进，资源只够完成 {resource_limit} 项，你如何决策？请说明标准。 |

**行业填充示例**：

| 行业 | `{task_count}` / 背景 |
|------|----------------------|
| 医院 | 5 项护理质量改进倡议 |
| 政务 | 5 个并行民生项目 |

---

### sit_003 — 时间冲突

| 字段 | 内容 |
|------|------|
| **competency_ids** | `mgmt_change_driving`、`exec_project_delivery` |
| **template_text** | {authority_role} 要求 {deadline_short} 内完成 {task}，执行方评估需要 {deadline_long}，你怎么处理？ |

| 变量 | 说明 |
|------|------|
| `{authority_role}` | 上级/主管部门/甲方，从 JD 推断 |
| `{deadline_short}` / `{deadline_long}` | 具体时间或相对时间 |

**行业填充示例**：

| 行业 | 场景 |
|------|------|
| 建筑 | 业主方要求 2 周完成分部验收，项目部评估需 4 周 |
| 活动执行 | 领导要求 1 周内完成场地布置，团队评估需 2 周 |

---

### sit_004 — 风险与合规

| 字段 | 内容 |
|------|------|
| **competency_ids** | `anal_risk_decision`、`prof_regulation_compliance` |
| **template_text** | 如果推进 {initiative} 可能存在 {risk_type}，你会如何识别风险并控制损失？ |

**行业填充示例**：

| 行业 | `{initiative}` | `{risk_type}` |
|------|---------------|---------------|
| 金融 | 新产品上线 | 合规与声誉风险 |
| 化工 | 工艺变更 | 安全与环保风险 |

---

### sit_005 — 方案择优

| 字段 | 内容 |
|------|------|
| **competency_ids** | `prof_judgment_decision` |
| **template_text** | 在 {professional_context} 中，有 {option_count} 种可行方案，你会如何比较并选出较优解？ |

**行业填充示例**：

| 行业 | `{professional_context}` |
|------|--------------------------|
| 临床 | 多种治疗方案选择 |
| 结构设计 | 两种结构方案比选 |

---

### sit_006 — 服务对象沟通

| 字段 | 内容 |
|------|------|
| **competency_ids** | `comm_customer_service` |
| **template_text** | 如果 {stakeholder} 对 {service_outcome} 非常不满且情绪激烈，你会怎么应对？ |

**行业填充示例**：

| 行业 | `{stakeholder}` | `{service_outcome}` |
|------|-----------------|---------------------|
| 医疗 | 患者家属 | 等候时间过长 |
| 银行 | 客户 | 理财产品亏损 |

---

### sit_007 — 创新方案

| 字段 | 内容 |
|------|------|
| **competency_ids** | `anal_creative_thinking` |
| **template_text** | 如果需要在 {constraint} 下为 {target_audience} 提出一个新颖的 {deliverable} 方案，你会如何思考？ |

**行业填充示例**：

| 行业 | `{deliverable}` |
|------|----------------|
| 营销 | 传播活动方案 |
| 研发 | 技术改进方案 |

---

### sit_008 — 流程优化

| 字段 | 内容 |
|------|------|
| **competency_ids** | `anal_process_optimization` |
| **template_text** | 如果发现 {process_name} 效率低下，你会从哪入手分析？如何验证改进有效？ |

**行业填充示例**：

| 行业 | `{process_name}` |
|------|-----------------|
| 医院 | 患者入院流程 |
| 仓储 | 出入库流程 |

---

### sit_009 — 应急第一步

| 字段 | 内容 |
|------|------|
| **competency_ids** | `exec_emergency_response` |
| **template_text** | 如果工作中突然发生 {emergency_event}，你的第一步是什么？为什么？ |

**行业填充示例**：

| 行业 | `{emergency_event}` |
|------|---------------------|
| 工厂 | 设备异常停机 |
| 门店 | 大规模客户投诉 |

---

### sit_010 — 长期规划与战略拆解

| 字段 | 内容 |
|------|------|
| **competency_ids** | `mgmt_strategic_planning` |
| **template_text** | 如果让你为 {planning_scope} 制定未来 {planning_horizon} 的工作重点，你会如何分析现状、设定目标并拆解路径？ |
| **estimated_answer_min** | 4 |

| 变量 | 来源 | 说明 |
|------|------|------|
| `{planning_scope}` | JD / `scenario_variables` | 业务单元、科室、区域、产线等 |
| `{planning_horizon}` | 场景设定 | 一年 / 一个学年 / 一个施工季等 |

**行业填充示例**：

| 行业 | `{planning_scope}` | `{planning_horizon}` |
|------|--------------------|----------------------|
| 医院科室 | 某临床科室 | 一年 |
| 制造工厂 | 单条产线 | 一个生产年度 |
| 学校 | 年级组教学管理 | 一个学年 |

**追问 hints**：L1 环境分析与约束 → L2 目标与里程碑 → L3 关键风险与资源假设

---

## 六、knowledge 类模板

> 设计思路：验证 `prof_*` 与 `anal_*` 知识理解；避免纯记忆题，要求结合实践

### know_001 — 核心概念理解

| 字段 | 内容 |
|------|------|
| **competency_ids** | `prof_domain_knowledge` |
| **template_text** | 请谈谈你对 {core_concept} 的理解，能结合你的实践举例吗？ |

| 变量 | 来源 |
|------|------|
| `{core_concept}` | JD must 级专业要求或 yaml 标签关联概念 |

**行业填充示例**：

| 行业 | `{core_concept}` |
|------|-----------------|
| 护士 | 标准预防与感染控制 |
| 教师 | 以学生为中心的教学设计 |

---

### know_002 — 法规与标准

| 字段 | 内容 |
|------|------|
| **competency_ids** | `prof_regulation_compliance` |
| **template_text** | 你认为 {job_title} 需要重点关注哪些 {regulation_type}？违反会带来什么后果？ |

**行业填充示例**：

| 行业 | `{regulation_type}` |
|------|---------------------|
| 建筑 | 施工安全规范 |
| 公务 | 行政审批程序 |

---

### know_003 — 数据分析关注

| 字段 | 内容 |
|------|------|
| **competency_ids** | `anal_data_metrics` |
| **template_text** | 面对 {data_context}，你会优先关注哪些指标？为什么？ |

**行业填充示例**：

| 行业 | `{data_context}` |
|------|-------------------|
| 零售 | 门店经营数据 |
| 基金 | 组合业绩与风险数据 |

---

### know_004 — 行业趋势

| 字段 | 内容 |
|------|------|
| **competency_ids** | `anal_business_insight` |
| **template_text** | 你如何看待 {industry_or_field} 未来 1-2 年的主要变化？对你的工作意味着什么？ |

**行业填充示例**：

| 行业 | `{industry_or_field}` |
|------|----------------------|
| 新能源 | 本地光伏产业 |
| 养老 | 社区居家养老服务 |

---

### know_005 — 工具与操作

| 字段 | 内容 |
|------|------|
| **competency_ids** | `prof_technical_operation` |
| **template_text** | 你常用的 {tool_or_method} 有哪些？在什么场景下使用？ |

**行业填充示例**：

| 行业 | `{tool_or_method}` |
|------|---------------------|
| 财务 | 报表编制工具 |
| 设计 | 设计协作与交付工具 |

---

## 七、追问策略：四层深度通用模板（L0-L3）

> 用于 Phase `resume_deep_dive` 及 behavioral 题的 Step 6c follow_up  
> L0 = 主问题（template 本身）；L1-L3 = 逐层加深

### 7.1 层级定义

| 层级 | 名称 | 触发条件（Step 6c） | 目标 |
|------|------|---------------------|------|
| **L0** | 主问题 | 6a 首次出题 | 锚定 `{experience}` 或场景 |
| **L1** | 事实确认 | 必问 | 角色、范围、时间、交付物 |
| **L2** | 细节验证 | L1 quality ≥ weak | 方法、指标、困难、协作 |
| **L3** | 深度理解 | L2 quality ≥ adequate 且 time_remaining > 50% | 反思、迁移、决策复盘 |

### 7.2 L1 通用模板

```
- 请具体说说你在 {experience} 中的角色和职责是什么？
- 这项工作的背景和目标是什么？周期多长？
- 团队/协作方有哪些？如何分工？
```

### 7.3 L2 通用模板

```
- 你提到的 {result_claim} 是如何衡量或验证的？依据什么标准？
- 过程中遇到的最大挑战是什么？你如何解决的？
- 当时有没有其他可选方案？为什么选择了这个？
- 与 {stakeholder} 有没有产生过分歧？如何处理的？
```

**非量化岗位 L2 变体**（护士、教师、公务等）：

```
- 你如何评估这项工作是否达到预期质量或满意度？
- 合规/规范方面有哪些关键控制点？
```

### 7.4 L3 通用模板

```
- 现在回头看，你会做哪些不同的决策？
- 这段经历的经验如何应用到 {company_name} 的 {job_title}？
- 你认为这次成功或不足的关键因素是什么？
```

### 7.5 设计思路说明

- **L0-L1** 验证「是否真正做过」→ 支撑 `authenticity` 维度
- **L2** 验证「怎么做的、结果是否可信」→ 支撑 `professional_depth` / `problem_solving`
- **L3** 验证「反思与迁移能力」→ 支撑 `job_match` / `self_awareness`
- 同一方向 follow_up **不超过 3 次**；`insufficient` 连续 3 题 → Step 6c 切换 `encourage_and_simplify`

---

## 八、行业变量填充规则

### 8.1 变量来源优先级

| 变量类型 | 优先来源 | 兜底 |
|---------|---------|------|
| `{company_name}` | `scenario_variables.company_name` | JobInput |
| `{job_title}` | `scenario_variables.job_title` | JobInput |
| `{core_problem}` | `JobAnalysis.job_profile.core_problem` | JD 职责首条 |
| `{business_object}` | JD 职责中的负责对象 | 「你负责的核心工作」 |
| `{experience}` | `ResumeAnalysis` 当前 `experience_id` | 用户自我介绍提及 |
| `{stakeholder}` | `scenario_variables.stakeholders[]` | 「相关方/上级/客户/服务对象」 |
| `{core_concept}` | JD must 级 `competency_id` 关联概念 | yaml `prof_domain_knowledge` 描述 |

### 8.2 中性化规则

1. **禁止**在模板中写死「用户/产品/DAU/CEO/CTO/PM」等互联网专属词；统一用 `{authority_role}`、`{business_object}`、`{core_metric}`
2. **禁止**用「微信/朋友圈/推荐算法」等固定产品作例题
3. 组织类型从 `org_type` 推断称谓：企业→部门；医院→科室；政府→处室/科室；学校→年级组/教研组

### 8.3 跨行业填充对照表

| 抽象变量 | 护士 | 基金经理 | 建筑工程师 | 教师 |
|---------|------|---------|-----------|------|
| `{business_object}` | 病区/患者流转 | 投资组合/行业研究 | 施工标段/工序 | 班级/课程 |
| `{core_metric}` | 护理质量指标 | 回撤/收益/风险指标 | 进度/质量/安全指标 | 学业/参与率指标 |
| `{stakeholder}` | 患者家属 | 投资委托人 | 监理/业主 | 家长 |
| `{authority_role}` | 护士长/科主任 | 投资总监 | 项目经理/业主代表 | 年级主任/教务 |
| `{deliverable}` | 护理计划/改进措施 | 研究报告/调仓建议 | 施工方案/验收报告 | 教学方案/教案 |

### 8.4 与 competency_tags.yaml 的衔接

Step 6a 选题时：

```
1. 从 competency_exam_plan 取 competency_id
2. 读 yaml 中该 id 的 question_types[].type → 确定 question_type
3. 在本文档中选取同 type + 同 competency_id 的 template_id
4. 按本节规则填充 variables
5. 若 yaml template_hint 与本文模板冲突，以 yaml hint 为语义参考，本文模板为结构参考
```

---

## 九、候选人反向提问提示

Phase `candidate_questions` 中，用户不知问什么时，提供中性提示：

- 团队/科室的人员结构和工作方式
- 这个岗位的考核标准或关键产出
- 组织对该业务/职能方向的近期重点
- 新人入职后的培养与带教机制
- 您认为在这个岗位上做到出色，最关键的能力是什么？

记录至 `InterviewState.candidate_questions[]`，供 Step 7 `self_awareness` 评估。

---

## 十、模板索引

| template_id | question_type | competency_ids |
|-------------|---------------|----------------|
| open_001 | open | comm_structured_expression |
| open_002 | open | comm_structured_expression |
| open_003 | open | exec_adaptability_resilience |
| beh_001 | behavioral | mgmt_team_leadership |
| beh_002 | behavioral | comm_cross_functional |
| beh_003 | behavioral | exec_time_pressure |
| beh_004 | behavioral | prof_continuous_learning |
| beh_005 | behavioral | exec_adaptability_resilience |
| beh_006 | behavioral | mgmt_coaching_knowledge |
| beh_007 | behavioral | mgmt_conflict_resolution |
| beh_008 | behavioral | exec_adaptability_resilience, prof_ethics_integrity |
| beh_009 | behavioral | mgmt_goal_performance |
| beh_010 | behavioral | comm_written_documentation |
| beh_011 | behavioral | comm_negotiation_influence |
| beh_012 | behavioral | exec_compliance_standard |
| beh_013 | behavioral | exec_quality_control |
| sit_001 | situational | anal_problem_diagnosis |
| sit_002 | situational | mgmt_resource_priority |
| sit_003 | situational | mgmt_change_driving, exec_project_delivery |
| sit_004 | situational | anal_risk_decision, prof_regulation_compliance |
| sit_005 | situational | prof_judgment_decision |
| sit_006 | situational | comm_customer_service |
| sit_007 | situational | anal_creative_thinking |
| sit_008 | situational | anal_process_optimization |
| sit_009 | situational | exec_emergency_response |
| sit_010 | situational | mgmt_strategic_planning |
| know_001 | knowledge | prof_domain_knowledge |
| know_002 | knowledge | prof_regulation_compliance |
| know_003 | knowledge | anal_data_metrics |
| know_004 | knowledge | anal_business_insight |
| know_005 | knowledge | prof_technical_operation |

---

## 参考文件

| 文件 | 用途 |
|------|------|
| `competency_tags.yaml` | competency_id 定义、template_hint、评估要点 |
| `ai-pipeline.md` Step 6a | GeneratedQuestion 结构与生成规则 |
| `SKILL.md` | 四阶段面试流程与 Step 6c 决策规则 |
| `competency-framework.md` | JD/简历映射与 evidence 评分 |
