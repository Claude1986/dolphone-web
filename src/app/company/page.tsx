"use client";

import Link from "next/link";
import {
  Building2,
  Mic,
  Keyboard,
  HeartPulse,
  Brain,
  Sparkles,
  ExternalLink,
  ArrowLeft,
  Bot,
  MessageSquare,
  Zap,
  Users,
  GraduationCap,
  Building,
  Trophy,
} from "lucide-react";

export default function CompanyPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white dark:from-gray-900 dark:to-gray-950">
      {/* Header */}
      <div className="bg-white/80 backdrop-blur-sm border-b border-gray-200 dark:bg-gray-950/80 dark:border-gray-800 sticky top-0 z-10">
        <div className="mx-auto max-w-5xl px-4 py-4 sm:px-6 lg:px-8">
          <Link
            href="/about"
            className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100 transition-colors"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            返回关于页面
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        {/* Hero Section */}
        <div className="text-center mb-16">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 mb-6">
            <Building2 className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 dark:text-white mb-6">
            沂海合创
          </h1>
          <p className="text-xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto leading-relaxed">
            我们专注于 <span className="text-blue-600 dark:text-blue-400 font-semibold">AI Agent 技术</span>，
            为用户打造智能化的产品体验。通过多 Agent 协作架构，
            让 AI 真正理解用户需求并提供个性化服务。
          </p>
        </div>

        {/* Team Section */}
        <section className="mb-16">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-8 text-center">
            团队介绍
          </h2>

          <div className="bg-white dark:bg-gray-800/50 rounded-2xl p-8 border border-gray-200 dark:border-gray-700 shadow-sm mb-6">
            {/* Education & Experience */}
            <div className="grid md:grid-cols-2 gap-6 mb-8">
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-5">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-800/50 flex items-center justify-center">
                    <GraduationCap className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  </div>
                  <h4 className="font-semibold text-gray-900 dark:text-white">学术背景</h4>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="bg-white/70 dark:bg-gray-800/70 rounded-full px-3 py-1 text-sm text-gray-700 dark:text-gray-300">清华大学</span>
                  <span className="bg-white/70 dark:bg-gray-800/70 rounded-full px-3 py-1 text-sm text-gray-700 dark:text-gray-300">南京大学</span>
                  <span className="bg-white/70 dark:bg-gray-800/70 rounded-full px-3 py-1 text-sm text-gray-700 dark:text-gray-300">中国科学技术大学</span>
                  <span className="bg-white/70 dark:bg-gray-800/70 rounded-full px-3 py-1 text-sm text-gray-700 dark:text-gray-300">上海交通大学</span>
                </div>
              </div>

              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-xl p-5">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-lg bg-purple-100 dark:bg-purple-800/50 flex items-center justify-center">
                    <Building className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                  </div>
                  <h4 className="font-semibold text-gray-900 dark:text-white">行业经验</h4>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="bg-white/70 dark:bg-gray-800/70 rounded-full px-3 py-1 text-sm text-gray-700 dark:text-gray-300">科大讯飞</span>
                  <span className="bg-white/70 dark:bg-gray-800/70 rounded-full px-3 py-1 text-sm text-gray-700 dark:text-gray-300">三星电子</span>
                  <span className="bg-white/70 dark:bg-gray-800/70 rounded-full px-3 py-1 text-sm text-gray-700 dark:text-gray-300">字节跳动</span>
                  <span className="bg-white/70 dark:bg-gray-800/70 rounded-full px-3 py-1 text-sm text-gray-700 dark:text-gray-300">腾讯 AI Lab</span>
                </div>
              </div>
            </div>

            {/* Past Achievements */}
            <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-lg bg-amber-100 dark:bg-amber-800/50 flex items-center justify-center">
                  <Trophy className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                </div>
                <h4 className="font-semibold text-gray-900 dark:text-white">过往成就</h4>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="bg-gray-50 dark:bg-gray-900/50 rounded-xl p-4">
                  <h5 className="font-medium text-gray-900 dark:text-white mb-2">
                    声纹识别行业领先
                  </h5>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    带领创业公司在声纹识别领域取得显著突破，技术指标达到业界领先水平，
                    成功奠定行业头部地位，服务金融、安防等多个垂直领域。
                  </p>
                </div>

                <div className="bg-gray-50 dark:bg-gray-900/50 rounded-xl p-4">
                  <h5 className="font-medium text-gray-900 dark:text-white mb-2">
                    音乐产品百万日活
                  </h5>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    牵头组建专项团队，主导音乐功能的全流程设计与研发落地。
                    上线 3 个月内日活跃用户突破百万，实现产品从 0 到 1 的规模化验证。
                  </p>
                </div>

                <div className="bg-gray-50 dark:bg-gray-900/50 rounded-xl p-4">
                  <h5 className="font-medium text-gray-900 dark:text-white mb-2">
                    智能语音客服系统
                  </h5>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    从 0 到 1 打造企业级自动语音客服系统，实现语音导航、自动报装报修、
                    客服质检等功能。性能超越行业标杆，支持高并发处理万小时级语音数据。
                  </p>
                </div>

                <div className="bg-gray-50 dark:bg-gray-900/50 rounded-xl p-4">
                  <h5 className="font-medium text-gray-900 dark:text-white mb-2">
                    工业 AI 解决方案
                  </h5>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    在缺乏参考案例的情况下，成功在垂直工业领域从 0 到 1 完成整套 AI
                    解决方案的规划、设计与落地，有效解决行业痛点并实现业务价值。
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Technology */}
        <section className="mb-16">
          <div className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-3xl p-8 sm:p-12 border border-blue-100 dark:border-blue-800/50">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-xl bg-white dark:bg-gray-800 flex items-center justify-center shadow-sm">
                <Brain className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                核心技术：AI Agent 架构
              </h2>
            </div>
            <p className="text-lg text-gray-700 dark:text-gray-300 leading-relaxed mb-6">
              我们的产品基于先进的 AI Agent 技术构建，通过多个专业化 Agent 协作，
              实现复杂任务的智能处理。每个 Agent 专注于特定领域，
              共同为用户提供精准、个性化的服务。
            </p>
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="bg-white/60 dark:bg-gray-800/60 rounded-xl p-4">
                <Bot className="w-6 h-6 text-blue-600 dark:text-blue-400 mb-2" />
                <h4 className="font-semibold text-gray-900 dark:text-white mb-1">多 Agent 协作</h4>
                <p className="text-sm text-gray-600 dark:text-gray-400">规划、执行、监督三层架构</p>
              </div>
              <div className="bg-white/60 dark:bg-gray-800/60 rounded-xl p-4">
                <MessageSquare className="w-6 h-6 text-purple-600 dark:text-purple-400 mb-2" />
                <h4 className="font-semibold text-gray-900 dark:text-white mb-1">语义记忆系统</h4>
                <p className="text-sm text-gray-600 dark:text-gray-400">持续学习用户偏好和习惯</p>
              </div>
              <div className="bg-white/60 dark:bg-gray-800/60 rounded-xl p-4">
                <Zap className="w-6 h-6 text-orange-600 dark:text-orange-400 mb-2" />
                <h4 className="font-semibold text-gray-900 dark:text-white mb-1">Function Calling</h4>
                <p className="text-sm text-gray-600 dark:text-gray-400">LLM 调用外部工具和 API</p>
              </div>
            </div>
          </div>
        </section>

        {/* Case Studies */}
        <section className="mb-16">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-8 text-center">
            产品案例
          </h2>

          {/* Case 1: Dolphone */}
          <div className="bg-white dark:bg-gray-800/50 rounded-2xl p-8 border border-gray-200 dark:border-gray-700 shadow-sm mb-6">
            <div className="flex items-start gap-4 mb-6">
              <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg shrink-0">
                <Mic className="w-8 h-8 text-white" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-1">
                  Dolphone
                </h3>
                <p className="text-blue-600 dark:text-blue-400 font-medium">
                  AI 实时语音对话平台
                </p>
              </div>
            </div>

            <p className="text-gray-600 dark:text-gray-300 mb-6">
              基于 Google Gemini Live API 的实时语音对话应用，支持语言学习、面试模拟、语音备忘录等多种场景。
              通过三种不同的 Agent 架构，满足从简单记录到复杂教学的各类需求。
            </p>

            <div className="space-y-4 mb-6">
              {/* ACP Architecture */}
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4">
                <h4 className="font-semibold text-gray-900 dark:text-white mb-2">
                  ACP 架构 (Actor-Critic-Planner)
                </h4>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                  三层协作架构，专为结构化教学场景设计，如雅思口语、小学英语教学。
                </p>
                <div className="grid sm:grid-cols-3 gap-2">
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg p-2 text-center">
                    <div className="text-xs font-medium text-blue-600 dark:text-blue-400">Planner</div>
                    <div className="text-xs text-gray-500">解析教材生成教案</div>
                  </div>
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg p-2 text-center">
                    <div className="text-xs font-medium text-blue-600 dark:text-blue-400">Actor</div>
                    <div className="text-xs text-gray-500">Live API 实时语音教学</div>
                  </div>
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg p-2 text-center">
                    <div className="text-xs font-medium text-blue-600 dark:text-blue-400">Critic</div>
                    <div className="text-xs text-gray-500">监控进度、纠偏、推进</div>
                  </div>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-500 mt-2">
                  关键技术：Tool Call 验证步骤完成、[System] 指令注入、教师中心制核验
                </p>
              </div>

              {/* Linear Pipeline */}
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4">
                <h4 className="font-semibold text-gray-900 dark:text-white mb-2">
                  线性管道架构 (Linear Pipeline)
                </h4>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                  四阶段流水线，适合需要输入处理和输出总结的场景，如语音备忘录。
                </p>
                <div className="flex items-center justify-between text-xs">
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg px-3 py-1">
                    <span className="text-blue-600">Pre</span> 准备
                  </div>
                  <span className="text-gray-400">→</span>
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg px-3 py-1">
                    <span className="text-blue-600">Live</span> 对话
                  </div>
                  <span className="text-gray-400">→</span>
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg px-3 py-1">
                    <span className="text-blue-600">Inline</span> 实时
                  </div>
                  <span className="text-gray-400">→</span>
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg px-3 py-1">
                    <span className="text-blue-600">Post</span> 总结
                  </div>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-500 mt-2">
                  应用场景：语音备忘录对话后自动生成结构化笔记（标题+要点+待办）
                </p>
              </div>

              {/* Plan-Execute */}
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4">
                <h4 className="font-semibold text-gray-900 dark:text-white mb-2">
                  Plan-Execute 架构
                </h4>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                  任务驱动架构，Planner 生成任务列表，Executor 逐个引导完成，适合绘本教学等场景。
                </p>
                <div className="flex items-center gap-2 text-xs">
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg px-3 py-1">
                    用户上传内容
                  </div>
                  <span className="text-gray-400">→</span>
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg px-3 py-1">
                    <span className="text-blue-600">Planner</span> 生成任务
                  </div>
                  <span className="text-gray-400">→</span>
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg px-3 py-1">
                    <span className="text-blue-600">Executor</span> 逐个执行
                  </div>
                </div>
              </div>
            </div>

            <Link
              href="/"
              className="inline-flex items-center text-blue-600 dark:text-blue-400 font-medium hover:underline"
            >
              访问 Dolphone <ExternalLink className="w-4 h-4 ml-1" />
            </Link>
          </div>

          {/* Case 2: SharkeyBoard */}
          <div className="bg-white dark:bg-gray-800/50 rounded-2xl p-8 border border-gray-200 dark:border-gray-700 shadow-sm mb-6">
            <div className="flex items-start gap-4 mb-6">
              <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center shadow-lg shrink-0">
                <Keyboard className="w-8 h-8 text-white" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-1">
                  SharkeyBoard
                </h3>
                <p className="text-purple-600 dark:text-purple-400 font-medium">
                  AI 智能输入法
                </p>
              </div>
            </div>

            <p className="text-gray-600 dark:text-gray-300 mb-6">
              Android 平台的 AI 键盘应用，通过语义记忆系统持续学习用户的聊天习惯和人际关系，
              为每个联系人提供个性化的智能回复建议。所有数据本地处理，保护用户隐私。
            </p>

            <div className="space-y-4 mb-6">
              {/* Smart Reply System */}
              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-xl p-4">
                <h4 className="font-semibold text-gray-900 dark:text-white mb-2">
                  智能回复系统
                </h4>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                  基于剪贴板内容和对话历史，LLM 动态生成 3-5 条个性化回复建议，支持 Function Calling 查询记忆。
                </p>
                <div className="flex items-center gap-2 text-xs flex-wrap">
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg px-3 py-1">
                    剪贴板触发
                  </div>
                  <span className="text-gray-400">→</span>
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg px-3 py-1">
                    加载角色上下文
                  </div>
                  <span className="text-gray-400">→</span>
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg px-3 py-1">
                    <span className="text-purple-600">LLM</span> 生成回复
                  </div>
                  <span className="text-gray-400">→</span>
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg px-3 py-1">
                    评分排序
                  </div>
                </div>
              </div>

              {/* 4 Specialist Memory Extraction */}
              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-xl p-4">
                <h4 className="font-semibold text-gray-900 dark:text-white mb-2">
                  4 专家记忆提取系统
                </h4>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                  当对话缓冲区溢出时，4 个专业化 Agent 并行提取语义记忆，全面理解用户画像。
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg p-2 text-center">
                    <div className="text-xs font-medium text-purple-600 dark:text-purple-400">Portrait</div>
                    <div className="text-xs text-gray-500">性格特征</div>
                    <div className="text-[10px] text-gray-400 mt-1">心理学家视角</div>
                  </div>
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg p-2 text-center">
                    <div className="text-xs font-medium text-purple-600 dark:text-purple-400">Experience</div>
                    <div className="text-xs text-gray-500">经历事件</div>
                    <div className="text-[10px] text-gray-400 mt-1">研究员视角</div>
                  </div>
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg p-2 text-center">
                    <div className="text-xs font-medium text-purple-600 dark:text-purple-400">Emotional</div>
                    <div className="text-xs text-gray-500">情感模式</div>
                    <div className="text-[10px] text-gray-400 mt-1">治疗师视角</div>
                  </div>
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg p-2 text-center">
                    <div className="text-xs font-medium text-purple-600 dark:text-purple-400">Commitment</div>
                    <div className="text-xs text-gray-500">承诺计划</div>
                    <div className="text-[10px] text-gray-400 mt-1">规划师视角</div>
                  </div>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-500 mt-2">
                  每个专家提取 3-5 条记忆，包含 title、content、evidence 和 confidence 评分
                </p>
              </div>

              {/* Expression Generation */}
              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-xl p-4">
                <h4 className="font-semibold text-gray-900 dark:text-white mb-2">
                  表达模式生成
                </h4>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                  基于累积的语义记忆，LLM 生成该联系人的沟通风格画像，让智能回复越用越个性化。
                </p>
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="bg-white/60 dark:bg-gray-800/60 rounded-full px-2 py-1">问候方式</span>
                  <span className="bg-white/60 dark:bg-gray-800/60 rounded-full px-2 py-1">提问风格</span>
                  <span className="bg-white/60 dark:bg-gray-800/60 rounded-full px-2 py-1">表达同意</span>
                  <span className="bg-white/60 dark:bg-gray-800/60 rounded-full px-2 py-1">表达关心</span>
                  <span className="bg-white/60 dark:bg-gray-800/60 rounded-full px-2 py-1">避免话题</span>
                </div>
              </div>
            </div>

            <a
              href="https://sharkeyboard.us"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center text-purple-600 dark:text-purple-400 font-medium hover:underline"
            >
              访问 sharkeyboard.us <ExternalLink className="w-4 h-4 ml-1" />
            </a>
          </div>

          {/* Case 3: MediMelon */}
          <div className="bg-white dark:bg-gray-800/50 rounded-2xl p-8 border border-gray-200 dark:border-gray-700 shadow-sm">
            <div className="flex items-start gap-4 mb-6">
              <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-green-500 to-emerald-500 flex items-center justify-center shadow-lg shrink-0">
                <HeartPulse className="w-8 h-8 text-white" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-1">
                  MediMelon
                </h3>
                <p className="text-green-600 dark:text-green-400 font-medium">
                  AI 健康管理助手
                </p>
              </div>
            </div>

            <p className="text-gray-600 dark:text-gray-300 mb-6">
              智能健康管理应用，整合多个专业 Agent 和外部健康 API，提供食物营养分析、药物交互查询、
              症状评估和个性化体检建议。支持多种 LLM 提供商，可本地部署保护隐私。
            </p>

            <div className="space-y-4 mb-6">
              {/* Health Analysis Agent */}
              <div className="bg-green-50 dark:bg-green-900/20 rounded-xl p-4">
                <h4 className="font-semibold text-gray-900 dark:text-white mb-2">
                  健康分析 Agent
                </h4>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                  通过 Function Calling 调用外部 API，智能分析食物、药物和症状，结合用户健康档案给出个性化建议。
                </p>
                <div className="flex items-center gap-2 text-xs flex-wrap mb-2">
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg px-3 py-1">
                    用户输入
                  </div>
                  <span className="text-gray-400">→</span>
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg px-3 py-1">
                    <span className="text-green-600">实体提取</span>
                  </div>
                  <span className="text-gray-400">→</span>
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg px-3 py-1">
                    <span className="text-green-600">API 调用</span>
                  </div>
                  <span className="text-gray-400">→</span>
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg px-3 py-1">
                    个性化分析
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="bg-white/60 dark:bg-gray-800/60 rounded-full px-2 py-1">USDA 营养数据</span>
                  <span className="bg-white/60 dark:bg-gray-800/60 rounded-full px-2 py-1">Spoonacular 食谱</span>
                  <span className="bg-white/60 dark:bg-gray-800/60 rounded-full px-2 py-1">药物数据库</span>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-500 mt-2">
                  实体类型：food、drug、drug_ingredient、recipe、symptom，每种类型对应不同的处理流程
                </p>
              </div>

              {/* Disease Analysis Agent */}
              <div className="bg-green-50 dark:bg-green-900/20 rounded-xl p-4">
                <h4 className="font-semibold text-gray-900 dark:text-white mb-2">
                  疾病分析 Agent
                </h4>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                  为用户的慢性病生成结构化医学档案，包含用药禁忌、饮食限制、生活建议和预警信号。
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg p-2 text-center">
                    <div className="text-xs text-gray-500">饮食限制</div>
                  </div>
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg p-2 text-center">
                    <div className="text-xs text-gray-500">用药禁忌</div>
                  </div>
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg p-2 text-center">
                    <div className="text-xs text-gray-500">监测要求</div>
                  </div>
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg p-2 text-center">
                    <div className="text-xs text-gray-500">预警信号</div>
                  </div>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-500 mt-2">
                  输出标准医学代码（ICD-10），支持与其他健康系统互操作
                </p>
              </div>

              {/* Health Recommendation Agent */}
              <div className="bg-green-50 dark:bg-green-900/20 rounded-xl p-4">
                <h4 className="font-semibold text-gray-900 dark:text-white mb-2">
                  健康推荐 Agent
                </h4>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                  基于 USPSTF（美国预防服务工作组）指南，结合用户年龄、性别、病史，生成个性化体检建议。
                </p>
                <div className="flex items-center gap-2 text-xs flex-wrap">
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg px-3 py-1">
                    用户档案分析
                  </div>
                  <span className="text-gray-400">→</span>
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg px-3 py-1">
                    <span className="text-green-600">Function Call</span> 查询 USPSTF
                  </div>
                  <span className="text-gray-400">→</span>
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg px-3 py-1">
                    优先级排序
                  </div>
                  <span className="text-gray-400">→</span>
                  <div className="bg-white/60 dark:bg-gray-800/60 rounded-lg px-3 py-1">
                    间隔计算
                  </div>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-500 mt-2">
                  根据风险因素动态调整筛查频率，识别高优先级体检项目
                </p>
              </div>
            </div>

            <a
              href="https://medimelon.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center text-green-600 dark:text-green-400 font-medium hover:underline"
            >
              访问 medimelon.com <ExternalLink className="w-4 h-4 ml-1" />
            </a>
          </div>
        </section>

        {/* Summary */}
        <section className="mb-16">
          <div className="bg-gradient-to-r from-gray-100 to-gray-50 dark:from-gray-800/50 dark:to-gray-900/50 rounded-2xl p-8 border border-gray-200 dark:border-gray-700">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
              技术愿景
            </h2>
            <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
              我们相信 AI Agent 是下一代应用的核心。通过让多个专业化 Agent 协同工作，
              我们的产品能够理解复杂需求、记忆用户偏好、调用外部工具，
              最终为每个用户提供真正个性化、智能化的体验。
            </p>
          </div>
        </section>

        {/* Footer */}
        <div className="text-center pt-8 border-t border-gray-200 dark:border-gray-800">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            &copy; {new Date().getFullYear()} 沂海合创. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
}
