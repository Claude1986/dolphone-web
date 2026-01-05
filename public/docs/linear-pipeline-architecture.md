# Linear Pipeline 架构说明与 Placeholder 参考

## 架构概述

Linear Pipeline 是一个四阶段流水线架构，适合需要对话前准备、实时处理或对话后总结的场景：

1. **对话前 (Pre)**：可选，用于准备/分析用户提供的材料
2. **实时对话 (Live)**：必选，使用 Live API 进行语音对话
3. **实时处理 (Inline)**：可选，每次 AI 回复后触发，用于实时分析/记录
4. **对话后 (Post)**：可选，用于生成对话总结或报告

## 执行流程

```
1. [可选] 用户输入材料 → Pre 阶段处理
2. Pre 输出 → 注入到 Live API 的系统提示词
3. 实时语音对话...
   └─ [可选] 每次 AI 回复 → Inline 阶段处理
4. [可选] 对话结束 → Post 阶段生成总结
```

---

## Pre 阶段 Placeholder

| Placeholder | 说明 |
|------------|------|
| `{{USER_CONTEXT}}` | 用户提供的原始材料或上下文 |
| `{{USER_LANGUAGE}}` | 用户的语言设置 |

---

## Live 阶段 Placeholder

| Placeholder | 说明 |
|------------|------|
| `{{PRE_STAGE_OUTPUT}}` | Pre 阶段的输出结果（如果启用） |
| `{{USER_LANGUAGE}}` | 用户的语言设置 |

---

## Inline 阶段 Placeholder（每次 AI 回复后触发）

| Placeholder | 说明 |
|------------|------|
| `{{AI_RESPONSE}}` | Live API 最新返回的 AI 回复文本 |
| `{{RECENT_HISTORY}}` | 最近的对话历史（最多5轮） |
| `{{PRE_STAGE_OUTPUT}}` | Pre 阶段的输出结果（如果启用） |

---

## Post 阶段 Placeholder

| Placeholder | 说明 |
|------------|------|
| `{{CONVERSATION_TRANSCRIPT}}` | 完整的对话记录 |
| `{{PRE_STAGE_OUTPUT}}` | Pre 阶段的输出结果（如果启用） |
| `{{USER_LANGUAGE}}` | 用户的语言设置 |

---

## 通用 Placeholder（所有阶段可用）

| Placeholder | 说明 |
|------------|------|
| `{{USER_LANGUAGE}}` | 用户的语言设置，在对话开始时自动替换为用户设定的语言（如 "中文 (Chinese)"、"English" 等） |

**示例**：`"Please respond in {{USER_LANGUAGE}}"` → `"Please respond in 中文 (Chinese)"`

---

## 适用场景

- **面试练习**：Pre 分析职位描述 → 模拟面试 → Inline 记录回答要点 → Post 生成反馈报告
- **口语测评**：直接对话 → Inline 实时语法检查 → Post 生成发音和语法评估
- **阅读理解**：Pre 分析文章 → 讨论问答 → Post 总结学习要点
- **实时笔记**：对话中 → Inline 自动提取关键信息 → Post 生成笔记
- **客服培训**：Pre 加载产品知识 → 模拟客户对话 → Inline 评估回答质量 → Post 生成培训报告

---

## 阶段配置说明

### Pre 阶段
- **启用条件**：需要在对话前处理用户输入的材料
- **模型选择**：推荐使用 `gemini-2.5-flash` 或更高版本
- **输出**：处理结果会通过 `{{PRE_STAGE_OUTPUT}}` 注入到 Live 阶段

### Live 阶段
- **必选阶段**：这是核心的实时语音对话阶段
- **模型**：固定使用 Live API 支持的模型
- **响应模式**：可选择 AUDIO（语音）或 TEXT（文本）输出

### Inline 阶段
- **触发时机**：每次 AI 回复后自动触发
- **用途**：实时分析、质量检查、关键信息提取
- **模型选择**：推荐使用轻量级模型如 `gemini-2.5-flash-lite`

### Post 阶段
- **触发时机**：对话结束时触发
- **用途**：生成总结报告、学习反馈、对话分析
- **模型选择**：推荐使用 `gemini-2.5-flash` 以获得更好的总结质量

