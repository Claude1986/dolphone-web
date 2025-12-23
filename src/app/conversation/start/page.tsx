"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { AI_PERSONAS, GOOGLE_LIVE_VOICES } from "@/lib/google-live-client";
import { getPersonas, Persona, AgentMode, AgentConfig } from "@/lib/api";
import { Mic, ArrowRight, Sparkles, Plus, Settings, ChevronRight } from "lucide-react";
import Link from "next/link";

// Type for both built-in and custom personas
interface PersonaOption {
  id: string;
  name: string;
  description: string;
  systemPrompt: string;
  voice: string;
  icon: string;
  isCustom: boolean;
  agentMode?: AgentMode;
  agentConfig?: AgentConfig;
}

export default function ConversationStartPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  // Convert built-in personas to PersonaOption format
  const builtInPersonas: PersonaOption[] = AI_PERSONAS.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    systemPrompt: p.systemPrompt,
    voice: p.voice,
    icon: p.icon,
    isCustom: false,
  }));

  const [customPersonas, setCustomPersonas] = useState<PersonaOption[]>([]);
  const [loadingPersonas, setLoadingPersonas] = useState(true);
  const [customPrompt, setCustomPrompt] = useState("");
  const [selectedVoice, setSelectedVoice] = useState(builtInPersonas[0].voice);
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load custom personas
  useEffect(() => {
    if (!user || authLoading) return;

    async function loadPersonas() {
      try {
        const result = await getPersonas({ include_shared: true });
        if (result.data) {
          const personas: PersonaOption[] = result.data.personas.map((p: Persona) => ({
            id: p.id,
            name: p.name,
            description: p.description || "",
            systemPrompt: p.prompt,
            voice: p.voice,
            icon: p.icon || "✨",
            isCustom: true,
            agentMode: p.agent_mode || "default",
            agentConfig: p.agent_config,
          }));
          setCustomPersonas(personas);
        }
      } catch (err) {
        console.error("Failed to load personas:", err);
      } finally {
        setLoadingPersonas(false);
      }
    }

    loadPersonas();
  }, [user, authLoading]);

  // Navigate to task page with selected persona
  // Only pass ID and type to keep URL short
  const handleSelectPersona = (persona: PersonaOption) => {
    const params = new URLSearchParams({
      id: persona.id,
      type: persona.isCustom ? 'custom' : 'builtin',
    });
    router.push(`/conversation/start/task?${params.toString()}`);
  };

  const handleShowCustomInput = () => {
    setShowCustomInput(true);
    setError(null);
  };

  const handleConfirmCustom = () => {
    if (!customPrompt.trim()) {
      setError("请输入系统提示词");
      return;
    }
    // For temporary custom input, we need to pass the data since it's not stored
    // Use a special type 'temp' and encode the necessary data
    const tempData = {
      prompt: customPrompt,
      voice: selectedVoice,
    };
    const params = new URLSearchParams({
      id: "custom-input",
      type: "temp",
      data: encodeURIComponent(JSON.stringify(tempData)),
    });
    router.push(`/conversation/start/task?${params.toString()}`);
  };

  if (authLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-slate-600">加载中...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-8 text-center max-w-md shadow-lg border border-slate-200">
          <Mic className="w-16 h-16 text-sky-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-slate-800 mb-2">请先登录</h2>
          <p className="text-slate-500 mb-6">登录后即可开始AI语音对话</p>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-6 py-3 bg-sky-500 text-white rounded-full font-semibold hover:bg-sky-600 transition-colors"
          >
            前往登录 <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  // Custom Input View
  if (showCustomInput) {
    return (
      <div className="flex-1">
        <header className="p-4 flex items-center justify-between bg-white border-b border-slate-200">
          <button
            onClick={() => {
              setShowCustomInput(false);
              setCustomPrompt("");
            }}
            className="text-slate-600 hover:text-slate-800 transition-colors flex items-center gap-1"
          >
            ← 返回
          </button>
          <h1 className="text-slate-800 font-semibold">自定义角色</h1>
          <div className="w-16" />
        </header>

        <div className="max-w-2xl mx-auto px-4 py-8">
          <div className="mb-6">
            <label className="block text-slate-700 text-sm font-medium mb-2">系统提示词 *</label>
            <textarea
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder="描述AI的角色、性格和行为方式...&#10;&#10;例如：你是一位专业的产品经理，帮助我分析用户需求和设计产品功能。"
              rows={6}
              className="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
            />
            <p className="mt-2 text-slate-500 text-xs">
              提示：如需保存此角色，请前往
              <Link href="/dashboard/personas/new" className="text-sky-600 hover:text-sky-700 ml-1 underline">
                角色管理
              </Link>
            </p>
          </div>

          <div className="mb-6">
            <label className="block text-slate-700 text-sm font-medium mb-2">AI 语音</label>
            <select
              value={selectedVoice}
              onChange={(e) => setSelectedVoice(e.target.value)}
              className="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent appearance-none cursor-pointer"
            >
              {GOOGLE_LIVE_VOICES.map((voice) => (
                <option key={voice.value} value={voice.value}>
                  {voice.label}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={handleConfirmCustom}
            disabled={!customPrompt.trim()}
            className="w-full py-4 bg-sky-500 text-white rounded-full font-bold text-lg flex items-center justify-center gap-3 hover:bg-sky-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
          >
            <ChevronRight className="w-5 h-5" />
            下一步：设置任务
          </button>

          {error && (
            <div className="mt-4 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm text-center">
              {error}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Persona Selection View (default)
  return (
    <div className="flex-1">
      {/* Header */}
      <header className="p-4 flex items-center justify-between bg-white border-b border-slate-200">
        <Link href="/dashboard" className="text-slate-600 hover:text-slate-800 transition-colors">
          ← 返回
        </Link>
        <h1 className="text-slate-800 font-semibold">开始对话</h1>
        <Link href="/dashboard/personas" className="text-slate-600 hover:text-slate-800 transition-colors">
          <Settings className="w-5 h-5" />
        </Link>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-8">
        {/* Title */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-sky-100 rounded-full text-sky-700 text-sm mb-4">
            <Sparkles className="w-4 h-4" />
            AI 语音对话
          </div>
          <h2 className="text-3xl font-bold text-slate-800 mb-2">选择对话角色</h2>
          <p className="text-slate-500">选择一个AI角色开始实时语音对话</p>
        </div>

        {/* Custom Personas Section */}
        {customPersonas.length > 0 && (
          <div className="mb-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-slate-600 text-sm font-medium">我的角色</h3>
              <Link
                href="/dashboard/personas/new"
                className="text-sky-600 hover:text-sky-700 text-sm flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                新建
              </Link>
            </div>
            <div className="grid gap-3">
              {customPersonas.map((persona) => (
                <button
                  key={persona.id}
                  onClick={() => handleSelectPersona(persona)}
                  className="p-4 rounded-xl text-left transition-all bg-white border border-slate-200 hover:border-sky-300 hover:shadow-md group"
                >
                  <div className="flex items-start gap-3">
                    <span className="text-3xl">{persona.icon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-lg text-slate-800 truncate">{persona.name}</h3>
                        {persona.agentMode && persona.agentMode !== 'default' && (
                          <span className="px-2 py-0.5 text-xs bg-sky-100 text-sky-700 rounded-full shrink-0">
                            {persona.agentMode}
                          </span>
                        )}
                      </div>
                      <p className="text-sm truncate text-slate-500">
                        {persona.description || persona.systemPrompt.slice(0, 50)}
                      </p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-sky-500 transition-colors" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Built-in Personas Section */}
        <div className="mb-6">
          {customPersonas.length > 0 && (
            <h3 className="text-slate-600 text-sm font-medium mb-3">预设角色</h3>
          )}
          <div className="grid gap-3">
            {builtInPersonas.map((persona) => (
              <button
                key={persona.id}
                onClick={() => handleSelectPersona(persona)}
                className="p-4 rounded-xl text-left transition-all bg-white border border-slate-200 hover:border-sky-300 hover:shadow-md group"
              >
                <div className="flex items-start gap-3">
                  <span className="text-3xl">{persona.icon}</span>
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg text-slate-800">{persona.name}</h3>
                    <p className="text-sm text-slate-500">
                      {persona.description}
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-sky-500 transition-colors" />
                </div>
              </button>
            ))}

            {/* Custom Input Option */}
            <button
              onClick={handleShowCustomInput}
              className="p-4 rounded-xl text-left transition-all bg-white border border-slate-200 hover:border-sky-300 hover:shadow-md group"
            >
              <div className="flex items-start gap-3">
                <span className="text-3xl">✏️</span>
                <div className="flex-1">
                  <h3 className="font-semibold text-lg text-slate-800">临时自定义</h3>
                  <p className="text-sm text-slate-500">
                    输入一次性角色设定
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-sky-500 transition-colors" />
              </div>
            </button>
          </div>
        </div>

        {/* Create Custom Persona CTA */}
        {customPersonas.length === 0 && !loadingPersonas && (
          <div className="mt-8 p-4 bg-white rounded-xl border border-slate-200 text-center">
            <p className="text-slate-500 text-sm mb-3">
              创建自定义角色，保存常用的AI设定
            </p>
            <Link
              href="/dashboard/personas/new"
              className="inline-flex items-center gap-2 px-4 py-2 bg-sky-100 hover:bg-sky-200 rounded-full text-sky-700 text-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              创建第一个角色
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
