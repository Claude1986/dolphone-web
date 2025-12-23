# ACP 架构设计规范

## 1. 架构概述 (Architecture Overview)

本系统采用 **Actor-Critic-Planner (ACP)** 三层架构，旨在解决长程、结构化的语音教学任务。

*   **Planner (规划者/大脑)**：
    *   **职责**：在会话开始前进行静态分析。解析用户上传的教材（PDF/文本），生成结构化的 JSON 教学教案（Lesson Plan）。
    *   **核心产出**：Steps（步骤列表）、Instructions（教学指令）和 Success Conditions（成功条件）。
*   **Actor (执行者/老师 - Live API)**：
    *   **职责**：基于 Gemini Multimodal Live API 的实时语音交互模型。它负责具体的教学、纠音、互动。
    *   **特点**：拥有多模态能力（看和听），被训练为严格服从 `[System]` 指令，并能通过 **Tool Call** 主动请求步骤验证。
*   **Critic (监控者/助教 - Supervisor)**：
    *   **职责**：在后台运行的文本 LLM。它监听对话文本流，根据 Planner 设定的目标核验进度，控制流程流转。
    *   **核心能力**：拥有"上帝视角"，负责纠正 Actor 的错误（Intervention）和触发步骤切换。

---

## 2. 核心设计原则 (Core Principles)

### A. 教师中心制核验 (Teacher-Centric Validation)
*   **背景**：用户发音不标准，Live API 的 ASR（语音转文字）经常将用户的发音识别为乱码或 `[unintelligible]`。
*   **规则**：Critic **严禁**使用用户的 ASR 文本作为判断依据。必须依赖 **Actor（老师）的口头反馈**（如 "Good job!", "Exactly!"）来判断用户是否答对。

### B. 显式指令驱动 (Explicit Instruction Driving)
*   **钩子 `[System]`**：Actor 被训练为只要看到以 `[System]` 开头的文本，就将其视为"舞台指令"（Stage Direction），**不朗读**该文本，而是立即执行其中的逻辑。
*   **用途**：用于 Critic 强行打断、纠正 Actor，或 Planner 注入新的教学步骤。

### C. 工具调用机制 (Tool Call Mechanism)
*   **工具 `request_step_verification`**：Actor 被训练为当判断当前步骤的 `Success Condition` 已满足时，主动调用此工具请求验证。
*   **流程**：
    1. Actor 判断步骤完成 → 调用 `request_step_verification` 工具
    2. 系统收到 Tool Call → 触发 Critic 进行验证
    3. Critic 返回结果 → 系统将结果作为 Tool Response 返回给 Actor
    4. Actor 根据结果继续教学或进入下一步骤
*   **优势**：相比标记方式，Tool Call 更可靠、更可控，且不会被误识别。

### D. 语言分层协议 (Language Protocol)
*   **L1 (母语/用户语言)**：用于解释概念、规则讲解（确保听得懂）。
*   **L2 (目标语言/英语)**：仅用于教学目标内容（单词、跟读）。
*   **Mixed (混合)**：用于指令引导（如 "Repeat after me. 跟我读"）。

---

## 3. 执行流程 (Execution Flow)

### 前端职责
*   **维护 Step 列表**：来自 Planner 输出的 `lesson_plan.steps`
*   **维护当前 Step 索引**：跟踪用户当前所在的步骤
*   **发送步骤信息**：在进入新步骤时，以 JSON 格式发送 `{topic, instruction, success_condition}` 给 Live API
*   **发送动态指令**：将 Critic 返回的 `dynamic_instruction` 发送给 Live API

### 流程步骤

1.  **初始化 (Planning)**：
    *   用户输入 `{{USER_RAW_MATERIAL}}`。
    *   Planner 生成 JSON Lesson Plan（包含 `success_condition`）。
    *   前端保存完整的 Steps 列表，设置当前步骤索引为 0。
2.  **启动 (Kickoff)**：
    *   前端发送 Step 1 的 JSON 给 Actor：`{topic, instruction, success_condition}`
    *   Actor 开始语音教学。
3.  **循环监控 (Loop & Monitor)**：
    *   **主动触发**：Actor 判断步骤完成时，调用 `request_step_verification` 工具。
    *   **被动触发**：每 6 轮用户对话，系统自动将 Transcript 发送给 Critic 进行审计。
    *   Critic 对照 `Success Condition` 进行审计。
4.  **状态流转 (Transition)**：
    *   **Case A (正常进行)**：Critic 返回 `CONTINUE` -> Actor 继续当前教学。
    *   **Case B (纠偏)**：Critic 返回 `CONTINUE` 或 `REDIRECT` 并附带 `dynamic_instruction` -> **前端**将该指令发送给 Actor。
    *   **Case C (完成步骤)**：Critic 返回 `NEXT` -> **前端**更新步骤索引，发送下一步骤的 JSON `{topic, instruction, success_condition}` 给 Actor。
    *   **Case D (完结)**：Critic 返回 `COMPLETE` -> 结束会话。
5.  **用户手动切换**：
    *   用户点击"下一步"按钮 -> **前端**更新步骤索引，发送下一步骤的 JSON 给 Actor。

---

## 4. Prompt 占位符定义 (Placeholders)

### A. Planner Placeholders
| 占位符 | 说明 | 来源 |
| :--- | :--- | :--- |
| `{{USER_RAW_MATERIAL}}` | 用户上传的 PDF 文本或教案原始内容 | 用户输入 |
| `{{USER_LANGUAGE}}` | 用户的母语（如 Chinese） | 系统设置 |

### B. Actor (Live API) Placeholders
| 占位符 | 说明 | 来源 |
| :--- | :--- | :--- |
| `{{PLANNER_GENERATED_SUMMARY}}` | 全书/全课的大意摘要，提供 Global Context | Planner 输出 |
| `{{USER_LANGUAGE}}` | 用户的母语 | 系统设置 |


### C. Critic (Supervisor) Placeholders
| 占位符 | 说明 | 来源 |
| :--- | :--- | :--- |
| `{{USER_LANGUAGE}}` | 用户的母语 | 系统设置 |
| `{{CURRENT_STEP_TOPIC}}` | 当前步骤的主题（标题） | Planner (Step N) |
| `{{CURRENT_STEP_INSTRUCTION}}` | 当前步骤的具体教学指令 | Planner (Step N) |
| `{{CURRENT_STEP_SUCCESS_CONDITION}}` | **关键**：当前步骤完成的具体标准（教了哪些词/句） | Planner (Step N) |
| `{{CONVERSATION_HISTORY}}` | 最近的对话记录（包含 Actor 和 User 的文本） | Runtime Memory |

---

## 5. 数据结构与接口示例

### Planner 输出 (JSON)
Planner 必须输出包含 `success_condition` 的结构：
```json
{
  "live_api_context_summary": "给 AI 老师的完整上下文摘要...",
  "steps": [
    {
      "id": 1,
      "topic": "Phonics: Initial Consonant Ff",
      "instruction": "[System] Introduce the letter 'Ff' and the /f/ sound...",
      "success_condition": "Teacher has covered the example word 'fence' AND asked the user to identify /f/ in 'fun', 'for', 'fin', AND verbally confirmed/praised the user's correct identification for all items."
    }
  ]
}
```

### Tool Call 定义
Actor 可调用的工具声明：
```json
{
  "name": "request_step_verification",
  "description": "Call this tool when you believe the current learning step objective has been achieved and you want to verify whether to proceed to the next step.",
  "parameters": {
    "type": "object",
    "properties": {
      "reason": {
        "type": "string",
        "description": "Brief explanation of why you think the step is complete"
      }
    },
    "required": ["reason"]
  }
}
```

### Tool Response 示例
Critic 验证后返回给 Actor 的结果（简化版，仅包含状态）：
```json
{
  "status": "NEXT",
  "reason": "用户已成功完成所有发音练习"
}
```

### Critic 输出 (JSON)
Critic 根据进度判断状态：
```json
{
  "status": "CONTINUE",
  "reason": "步骤未完成，需要继续",
  "dynamic_instruction": "[System] You missed 'Banana'. Please teach it before moving on."
}
```

### 前端发送给 Live API 的步骤信息 (JSON)
当进入新步骤时，前端发送以下格式的 JSON 给 Live API：
```json
{
  "topic": "Phonics: Initial Consonant Ff",
  "instruction": "[System] Introduce the letter 'Ff' and the /f/ sound...",
  "success_condition": "Teacher has covered the example word 'fence'..."
}
```

---

## 6. 关键钩子与状态机

### 输入钩子 `[System]`
*   *发送给 Actor*：`[System] Step 2: Phonics /f/. Teach the words: fun, for, fin.`
*   *Actor 行为*：立即停止当前话题，切换到新指令，不朗读 `[System]` 标签。

### Critic 状态机逻辑
| 状态 | 触发条件 | Critic 返回 | 前端 Action |
| :--- | :--- | :--- | :--- |
| **CONTINUE** | 步骤未完成，正常进行 | `{status, reason, dynamic_instruction?}` | 若有 `dynamic_instruction`，发送给 Live API |
| **NEXT** | Critic 确认 `Success Condition` 已满足 | `{status, reason}` | 更新步骤索引，发送下一步 JSON 给 Live API |
| **REDIRECT** | 对话完全跑题 | `{status, reason, dynamic_instruction}` | 发送 `dynamic_instruction` 给 Live API |
| **COMPLETE** | 所有 Steps 执行完毕 | `{status, reason}` | 结束会话 |

---

## 7. 技术实现要点

### 临时令牌 (Ephemeral Token)
*   系统使用 Google AI 的临时令牌机制，将 System Instruction 和 Tools 配置嵌入到令牌中。
*   **安全性**：System Prompt 保留在服务器端，客户端无法篡改。
*   **工具注册**：`request_step_verification` 工具在后端生成令牌时注册到 `bidi_generate_content_setup.tools`。

### Check-in 机制
*   **主动触发**：Actor 调用 `request_step_verification` 工具时立即触发 Critic。
*   **被动触发**：每 6 轮用户对话自动触发 Critic 审计（主动介入，推动对话完成）。

### 指令注入方式
*   **clientContent 模式**（默认）：通过 WebSocket 发送 JSON 格式的步骤信息或动态指令。
*   **systemInstruction 模式**：重连 Live API 并更新 System Instruction（需要在 Actor prompt 中包含 `{{PLANNER_GENERATED_SUMMARY}}` 占位符）。

### 前端发送的内容格式
1.  **步骤信息**（进入新步骤时）：
    ```json
    {
      "topic": "步骤主题",
      "instruction": "步骤指令",
      "success_condition": "完成标准"
    }
    ```
2.  **动态指令**（Critic 纠偏时）：直接发送 `dynamic_instruction` 字符串
