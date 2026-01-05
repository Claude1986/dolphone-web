# Plan-and-Execute 架构设计规范

## 1. 架构概述 (Architecture Overview)

本系统采用 **Plan-and-Execute** 两层架构，旨在实现结构化的口语练习任务。

```
┌─────────────────────────────────────────────────────────────┐
│                       User Input                            │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                        Planner (LLM)                        │
│                       Task Generation                       │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
                    ┌─────────────────┐
                    │   Task List     │
                    │ [T1, T2, T3...] │
                    └─────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    Frontend (Dispatcher)                    │
│                         Agent Core                          │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                  Executor (Gemini Live API)                 │
└─────────────────────────────────────────────────────────────┘
```

### 组件职责

| 组件 | 模型 | 职责 | 触发时机 |
|:---|:---|:---|:---|
| **Planner** | LLM (Claude/GPT) | 根据用户等级生成 5 条练习 Task | 仅一次 (初始化时) |
| **Frontend** | Agent Core | 维护 Task 列表指针，向 Live API 发送当前 Task | 环节切换时 |
| **Executor** | Gemini Live API | 承担具体的教学、纠错、对话 | 实时 (持续流式) |

-


## 2. 核心设计原则 (Core Principles)

### A. 任务驱动 (Task-Driven)
- 每个 Task 是一个独立的练习单元
- Task 包含明确的指令 (instructions) 和内容 (content)
- Executor 严格按照 Task 执行，完成后通过工具调用请求下一个任务

### B. 前端状态管理 (Frontend State Management)
- 前端维护完整的 Task 列表
- 前端维护当前 Task 索引
- 前端负责在 Task 切换时发送 JSON 给 Live API

### C. 工具调用推进 (Tool Call Progression)
- Executor 完成当前 Task 后，调用 `finish_task` 工具（零参数信号触发器）
- 前端接收工具调用，更新索引，发送下一个 Task
- 无需 Critic 介入，流程更简洁
- **简化设计优势**：参数越少，模型越不容易幻觉；零参数调用几乎瞬间完成

### D. 超时强制推进 (Timeout Forced Progression)
- 按对话轮次计数（如 10 轮用户对话）
- 超时后前端自动发送下一个 Task
- 防止单个任务耗时过长

---

## 3. 数据结构 (Data Structures)

### Planner 输入用户提供的素材，包含文字、图片、音频、PDF文档、URL等

### Planner 输出 (Task List)
```json
{
  "summary": "You are a friendly English speaking coach helping a Chinese intermediate-level learner practice travel-related conversation.",
  "tasks": [
    {
      "instructions": "Ask the user a simple question to warm up the conversation.",
      "content": "Have you traveled anywhere interesting recently?"
    },
    {
      "instructions": "Guide the user to describe a place in detail. Encourage use of adjectives and sensory descriptions.",
      "content": "Describe a place you want to visit. What does it look like? What can you do there?"
    },
    {
      "instructions": "Ask for the user's opinion and reasons. Encourage them to use phrases like 'I think...', 'In my opinion...'",
      "content": "Do you prefer traveling alone or with friends? Why?"
    },
    {
      "instructions": "Present a scenario and ask the user to respond as if they were in that situation.",
      "content": "Imagine you are at an airport and your flight is delayed. How would you handle this situation?"
    },
    {
      "instructions": "Ask the user to summarize what they learned or discussed. Provide feedback on their overall performance.",
      "content": "Let's wrap up. Can you tell me three new things you learned about travel vocabulary today?"
    }
  ]
}
```

### 前端发送给 Live API 的 Task JSON
```json
{
  "instructions": "Guide the user to describe a place in detail. Encourage use of adjectives and sensory descriptions.",
  "content": "Describe a place you want to visit. What does it look like? What can you do there?"
}
```

---

## 4. 执行流程 (Execution Flow)

### 前端职责
- **维护 Task 列表**：来自 Planner 输出的 `tasks`
- **维护当前 Task 索引**：跟踪用户当前所在的任务
- **发送 Task JSON**：在进入新任务时，发送 `{instructions, content}` 给 Live API
- **处理工具调用**：接收 `finish_task` 并推进到下一任务
- **超时检测**：监控对话轮次，超时后强制推进
- **用户跳过**：响应"跳过"按钮，手动推进到下一任务

### 流程步骤

1. **初始化 (Planning)**
   - 用户提供素材
   - Planner 根据用户素材生成 Task 列表
   - 前端保存 Task 列表，设置索引为 0
   - 用户也可以载入已经保存的Task 列表，跳过planner初始化步骤

2. **启动 (Kickoff)**
   - 前端发送 Task 1 的 JSON 给 Executor
   - Executor 开始与用户交互

3. **任务执行 (Execution)**
   - Executor 根据 `instructions` 引导对话
   - 用户完成 `content` 相关的练习
   - Executor 判断任务完成后调用 `finish_task`

4. **任务切换 (Transition)** - 三种触发方式：
   - **工具调用**：Executor 调用 `finish_task`
   - **用户跳过**：用户点击"跳过"按钮
   - **超时强制**：当前任务对话轮次超过阈值（如 10 轮）

5. **完成 (Completion)**
   - 所有 5 个 Task 完成
   - Executor 给出总结反馈
   - 会话结束

```
[Start] → [Task 1] → [Tool Call / Skip / Timeout] → [Task 2] → ... → [Task 5] → [End]
              ↑                                          ↑
         Frontend sends                            Frontend sends
         Task JSON                                 Task JSON
```

### 任务切换触发方式

| 触发方式 | 触发条件 | 前端 Action |
|:---|:---|:---|
| **工具调用** | Executor 调用 `finish_task` | 更新索引，发送下一 Task JSON |
| **用户跳过** | 用户点击"跳过"按钮 | 更新索引，发送下一 Task JSON |
| **超时强制** | 当前任务对话轮次 ≥ MAX_TASK_TURNS | 更新索引，发送下一 Task JSON |

-


### 不支持的功能
- **任务回退**：不支持返回上一个任务重新练习

---

## 5. 工具定义 (Tool Definition)

### finish_task（零参数信号触发器）

**设计理念**：模型只负责"判断何时结束"，前端只负责"切换任务"。

```json
{
  "name": "finish_task",
  "description": "Call this only when the user has completed the current goal. This triggers the frontend to send the next task.",
  "parameters": {
    "type": "object",
    "properties": {}
  }
}
```

**简化优势**：
- **降低幻觉**：参数越少，模型越不容易在生成 JSON 参数时出错
- **降低延迟**：Gemini 生成长参数需要时间，零参数调用几乎瞬间完成
- **职责明确**：模型只负责判断，前端只负责切换

### 工具调用流程

1. Executor：觉得聊得差不多了，对用户说："太棒了，我们进入下一个环节。"
2. Executor：执行 `finish_task()`
3. 前端：收到信号，`index++`，把下一条 Task JSON 喂给 API
4. API：看到新的 Task JSON，直接根据里面的 `instructions` 开口说话

### Tool Response

```json
{
  "status": "NEXT",
  "task_number": 2,
  "total_tasks": 5
}
```

或当所有任务完成时：
```json
{
  "status": "COMPLETE",
  "message": "All tasks completed. Please provide final feedback."
}
```

---

## 6. Executor System Prompt 要点

### JSON 识别
Executor 的系统提示词需要包含以下说明：
```
When you receive a JSON message in this format:
{
  "instructions": "...",
  "content": "..."
}

This is a new practice task. Follow the instructions and use the content to guide the user through the exercise.
```

### 🚨 防止指令泄露 (Anti-Leakage)

**关键规则**：防止模型在语音中说出 JSON 结构、指令字段名等"出戏"的内容。

```
IMPORTANT: When receiving the Task JSON, only use its information to drive the conversation.
- NEVER speak the words "instructions", "content", or "JSON" out loud
- NEVER say things like "根据这个 instructions，我来带你练习..."
- Act as if these are your inner thoughts, not something to share with the user
- Simply start the conversation naturally based on the task content
```

**示例**：
- ❌ 错误："好的，根据这个 instructions，我来带你练习描述地点..."
- ✅ 正确："Let's talk about travel! Have you been anywhere interesting recently?"

### 工具使用时机
```
When you believe the user has adequately completed the current task:
1. Provide brief feedback on their performance
2. Call the `finish_task` tool (no parameters needed)
3. Wait for the next task instructions before continuing
```

### 示例 System Prompt 片段
```
你是一位友善的英语口语教练。

## 任务识别
当你收到以下 JSON 格式的消息时，这是一个新的练习任务：
{
  "instructions": "给 AI 的指令",
  "content": "给用户的练习内容"
}

请根据 instructions 引导用户完成 content 中的练习。

## 重要：防止指令泄露
- 绝对不要在语音中说出 "instructions"、"content"、"JSON" 等词
- 不要说类似 "根据这个指令..." 这种出戏的话
- 把 JSON 当作你的内心想法，自然地开始对话

## 任务完成
当你认为用户已经完成当前任务时：
1. 给予简短的反馈
2. 调用 finish_task 工具（无需参数）
3. 等待下一个任务指令
```

---

## 7. Placeholder 定义 (Placeholders)

Plan-Execute Agent 使用 Placeholder 机制实现动态内容注入。前端在调用模型前，会用实际内容替换提示词中的 Placeholder。

### A. Planner Placeholders

| Placeholder | 说明 | 来源 | 替换时机 |
|:---|:---|:---|:---|
| `{{USER_RAW_MATERIAL}}` | 用户提供的素材（文字、图片、音频、PDF、URL等） | 用户输入 | 调用 Planner 前 |

**示例**：
```
请根据以下用户素材生成 5 个练习任务：

{{USER_RAW_MATERIAL}}
```

### B. Executor Placeholders

| Placeholder | 说明 | 来源 | 替换时机 |
|:---|:---|:---|:---|
| `{{PLANNER_GENERATED_SUMMARY}}` | Planner 输出的 summary 字段，描述整体对话背景 | Planner 输出 | 连接 Live API 前 |
| `{{USER_LANGUAGE}}` | 用户的母语设置（如 Chinese, Japanese 等） | 系统设置 | 连接 Live API 前 |

**示例**：
```
{{PLANNER_GENERATED_SUMMARY}}

用户的母语是 {{USER_LANGUAGE}}。在解释复杂概念时可以使用用户母语。

当你收到 JSON 格式的任务时，请根据 instructions 引导用户完成练习。
```

### 角色定义说明

Plan-Execute 是一个通用的 Agent 架构，具体角色（如英语老师、口语训练师等）通过在 **Planner Prompt** 和 **Executor System Instruction** 中直接定义。Agent 本身不关心具体角色，只负责：
- Planner：读取用户素材，生成任务列表
- Executor：执行任务，与用户交互

---

## 8. 典型使用场景

1. **口语练习**：固定 5 个环节的口语训练
2. **词汇练习**：逐个词汇的学习和测试
3. **场景对话**：多个场景的角色扮演
4. **语法练习**：结构化的语法点练习
5. **YouTube 视频学习**：边看视频边语音互动

---

## 9. YouTube 素材源模式 (YouTube Source Mode)

Plan-Execute 架构支持 YouTube 视频作为学习素材源。启用此模式后，用户可以输入 YouTube 视频链接，系统会自动获取视频信息和字幕，作为上下文提供给 Planner 生成练习任务。

### 启用方式

在 Persona 配置中设置 `youtubeSource: true`：

```json
{
  "type": "PLAN_EXECUTE",
  "youtubeSource": true,
  "planner": {
    "model": "gemini-2.0-flash",
    "prompt": "..."
  },
  "executor": {
    "model": "gemini-2.5-flash-native-audio-preview",
    "system_instruction": "..."
  }
}
```

### 执行流程

```
1. 用户在任务页面输入 YouTube URL 或视频 ID
2. Task 页面检测到 youtubeSource 模式
3. Task 页面从用户输入中解析 video_id
4. Task 页面调用 API 获取视频信息（标题、频道、时长、字幕）
   └─ API 会先查询 D1 数据库缓存，无则调用 yt-dlp 服务获取
5. 将视频信息格式化后替换 {{USER_RAW_MATERIAL}} 占位符
6. 运行 Planner LLM，分析视频内容生成练习任务列表
7. 将 video_id 传递给对话页面
8. 对话页面加载 YouTube 视频播放器
9. 用户可以边看视频边与 AI 进行语音对话
```

### Planner 输入格式

在 YouTube 素材源模式下，`{{USER_RAW_MATERIAL}}` 占位符会被替换为完整的视频信息：

```markdown
## YouTube Video Information

**Title:** 视频标题
**Channel:** 频道名称
**Duration:** 时长 (如 12:34)
**Language:** 字幕语言
**Video ID:** dQw4w9WgXcQ

## Transcript

[0:00] 第一句字幕
[0:05] 第二句字幕
[0:10] 第三句字幕
...
```

### Planner 输出格式

Planner 返回的 JSON 格式保持不变，额外可选返回 `video_id` 字段：

```json
{
  "summary": "视频内容的简要摘要",
  "video_id": "dQw4w9WgXcQ",
  "tasks": [
    {
      "instructions": "学习任务1的说明",
      "content": "相关内容"
    }
  ]
}
```

| 字段 | 必填 | 说明 |
|------|------|------|
| `summary` | ✅ | 学习内容的简要摘要，会注入到 Executor 的系统提示词 |
| `video_id` | ❌ | YouTube 视频 ID，用于在对话页面加载视频播放器 |
| `tasks` | ✅ | 练习任务列表 |

### 支持的输入格式

- `https://www.youtube.com/watch?v=VIDEO_ID`
- `https://youtu.be/VIDEO_ID`
- `https://www.youtube.com/embed/VIDEO_ID`
- `https://www.youtube.com/shorts/VIDEO_ID`
- 直接输入 11 位视频 ID

### 适用场景

- **视频课程学习**：观看在线课程，随时提问讨论
- **语言学习**：通过视频学习外语，AI 提供实时翻译和解释
- **技术教程**：跟着视频学习编程，遇到问题可以语音询问
- **TED/演讲理解**：观看演讲视频，AI 帮助理解和讨论内容
- **儿童绘本阅读**：配合 Storyline Online 等视频，AI 辅助阅读理解

