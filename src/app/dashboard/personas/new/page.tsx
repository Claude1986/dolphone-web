"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  createPersona,
  translatePersona,
  uploadImage,
  AGENT_MODES,
  AgentMode,
  PLANNER_MODELS,
  ACTOR_MODELS,
  CRITIC_MODELS,
  LINEAR_PIPELINE_TEXT_MODELS,
  LINEAR_PIPELINE_LIVE_MODELS,
  LINEAR_PIPELINE_DEFAULTS,
  PersonaTranslations,
} from "@/lib/api";
import { locales, localeNames, Locale } from "@/i18n";
import { GOOGLE_LIVE_VOICES } from "@/lib/google-live-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ArrowRight, Save, Globe, Loader2, Image as ImageIcon, X, CheckCircle, Zap, Brain, Users, GitBranch, ListChecks } from "lucide-react";
import { ACPDocumentation } from "@/components/ACPDocumentation";
import { LinearPipelineDocumentation } from "@/components/LinearPipelineDocumentation";
import { PlanExecuteDocumentation } from "@/components/PlanExecuteDocumentation";

const EMOJI_OPTIONS = ["✨", "🤖", "👨‍🏫", "👩‍💼", "🎭", "🌟", "💡", "🎯", "🔮", "🎨", "📚", "💼", "🎤", "🌈", "🦊", "🐱", "🦁", "🐼"];

// Step indicator component
function StepIndicator({ currentStep, steps }: { currentStep: number; steps: string[] }) {
  return (
    <div className="flex items-center justify-center mb-8">
      {steps.map((step, idx) => (
        <div key={idx} className="flex items-center">
          <div className="flex flex-col items-center">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold text-sm ${
                idx < currentStep
                  ? "bg-green-500 text-white"
                  : idx === currentStep
                  ? "bg-purple-600 text-white"
                  : "bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400"
              }`}
            >
              {idx < currentStep ? <CheckCircle className="w-5 h-5" /> : idx + 1}
            </div>
            <span className={`text-xs mt-1 ${idx === currentStep ? "text-purple-600 font-medium" : "text-gray-500"}`}>
              {step}
            </span>
          </div>
          {idx < steps.length - 1 && (
            <div
              className={`w-16 h-0.5 mx-2 ${
                idx < currentStep ? "bg-green-500" : "bg-gray-200 dark:bg-gray-700"
              }`}
            />
          )}
        </div>
      ))}
    </div>
  );
}


// Default Mode Documentation
function DefaultModeDocumentation() {
  return (
    <div className="space-y-4 text-sm text-gray-600 dark:text-gray-400">
      <div>
        <h5 className="font-semibold text-gray-800 dark:text-gray-200 mb-2">简单模式</h5>
        <p>
          默认模式适用于简单的对话场景。只需要设置一个系统提示词，AI 就会按照你的设定进行对话。
        </p>
      </div>

      <div>
        <h5 className="font-semibold text-gray-800 dark:text-gray-200 mb-2">适用场景</h5>
        <ul className="list-disc list-inside space-y-1 ml-2">
          <li>日常对话练习</li>
          <li>简单的角色扮演</li>
          <li>语言学习陪练</li>
          <li>闲聊助手</li>
        </ul>
      </div>

      <div>
        <h5 className="font-semibold text-gray-800 dark:text-gray-200 mb-2">Placeholder 支持</h5>
        <div className="bg-purple-50 dark:bg-purple-900/20 rounded p-3">
          <code className="bg-purple-100 dark:bg-purple-800 px-1.5 py-0.5 rounded text-purple-800 dark:text-purple-200 text-xs">
            {`{{USER_LANGUAGE}}`}
          </code>
          <p className="mt-1 text-xs">
            用户的语言设置，在对话开始时自动替换为用户设定的语言
          </p>
          <p className="mt-2 text-xs text-gray-500">
            示例：&quot;Please respond in {`{{USER_LANGUAGE}}`}&quot; → &quot;Please respond in 中文&quot;
          </p>
        </div>
      </div>
    </div>
  );
}

export default function NewPersonaPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { locale: currentLocale } = useLanguage();

  // Step state
  const [currentStep, setCurrentStep] = useState(0);
  const steps = ["选择模式", "基本信息", "配置设置"];

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [prompt, setPrompt] = useState("");
  const [voice, setVoice] = useState("Zephyr");
  const [icon, setIcon] = useState("✨");
  const [tags, setTags] = useState("");
  const [isShared, setIsShared] = useState(false);
  const [agentMode, setAgentMode] = useState<AgentMode>("default");
  // ACP Agent Config
  const [plannerModel, setPlannerModel] = useState("gemini-3-pro-preview");
  const [plannerPrompt, setPlannerPrompt] = useState("");
  const [actorModel, setActorModel] = useState("gemini-2.5-flash-native-audio-preview-09-2025");
  const [actorInstruction, setActorInstruction] = useState("");
  const [criticModel, setCriticModel] = useState("gemini-2.5-flash-lite");
  const [criticPrompt, setCriticPrompt] = useState("");
  const [criticInterval, setCriticInterval] = useState(3);
  // Linear Pipeline Agent Config
  const [lpPreEnabled, setLpPreEnabled] = useState(LINEAR_PIPELINE_DEFAULTS.pre.enabled);
  const [lpPreModel, setLpPreModel] = useState(LINEAR_PIPELINE_DEFAULTS.pre.model);
  const [lpPrePrompt, setLpPrePrompt] = useState("");
  const [lpLiveModel, setLpLiveModel] = useState(LINEAR_PIPELINE_DEFAULTS.live.model);
  const [lpLiveInstruction, setLpLiveInstruction] = useState("");
  const [lpLiveResponseModality, setLpLiveResponseModality] = useState<'AUDIO' | 'TEXT'>(LINEAR_PIPELINE_DEFAULTS.live.responseModality);
  const [lpInlineEnabled, setLpInlineEnabled] = useState(LINEAR_PIPELINE_DEFAULTS.inline.enabled);
  const [lpInlineModel, setLpInlineModel] = useState(LINEAR_PIPELINE_DEFAULTS.inline.model);
  const [lpInlinePrompt, setLpInlinePrompt] = useState("");
  const [lpPostEnabled, setLpPostEnabled] = useState(LINEAR_PIPELINE_DEFAULTS.post.enabled);
  const [lpPostModel, setLpPostModel] = useState(LINEAR_PIPELINE_DEFAULTS.post.model);
  const [lpPostPrompt, setLpPostPrompt] = useState("");
  // YouTube source mode for linear-pipeline
  const [lpYoutubeSource, setLpYoutubeSource] = useState(false);
  // Plan-Execute Agent Config
  const [pePlannerModel, setPePlannerModel] = useState("gemini-3-pro-preview");
  const [pePlannerPrompt, setPePlannerPrompt] = useState("");
  const [peExecutorModel, setPeExecutorModel] = useState("gemini-2.5-flash-native-audio-preview-09-2025");
  const [peExecutorInstruction, setPeExecutorInstruction] = useState("");
  const [peMaxTaskTurns, setPeMaxTaskTurns] = useState(10);
  // YouTube source mode for plan-execute
  const [peYoutubeSource, setPeYoutubeSource] = useState(false);
  // Direct conversation mode (skip task input)
  const [directConversation, setDirectConversation] = useState(false);
  // Live API advanced settings
  const [enableAffectiveDialog, setEnableAffectiveDialog] = useState(false);
  const [enableProactiveAudio, setEnableProactiveAudio] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Translation state
  const [sourceLocale, setSourceLocale] = useState<Locale>(currentLocale as Locale);
  const [translations, setTranslations] = useState<PersonaTranslations | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationError, setTranslationError] = useState<string | null>(null);

  // Image state
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // Handle image selection
  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        setError("Please select an image file");
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setError("Image size must be less than 5MB");
        return;
      }
      setImageFile(file);
      const previewUrl = URL.createObjectURL(file);
      setImagePreview(previewUrl);
    }
  };

  // Remove image
  const handleRemoveImage = () => {
    setImageFile(null);
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
      setImagePreview(null);
    }
    if (imageInputRef.current) {
      imageInputRef.current.value = '';
    }
  };

  // Handle translation
  const handleTranslate = async () => {
    if (!name.trim()) {
      setTranslationError("Name is required for translation");
      return;
    }

    setIsTranslating(true);
    setTranslationError(null);

    try {
      const tagsArray = tags.split(",").map((t) => t.trim()).filter(Boolean);
      const targetLocales = locales.filter((loc) => loc !== sourceLocale);

      const result = await translatePersona({
        name: name.trim(),
        description: description.trim(),
        tags: tagsArray,
        sourceLocale,
        targetLocales,
      });

      if (result.error) {
        setTranslationError(result.message || result.error);
        return;
      }

      if (result.data?.translations) {
        setTranslations(result.data.translations);
      }
    } catch (err) {
      setTranslationError((err as Error).message);
    } finally {
      setIsTranslating(false);
    }
  };

  // Update translation for a specific locale
  const updateTranslation = (locale: string, field: 'name' | 'description' | 'tags', value: string | string[]) => {
    if (!translations) return;
    setTranslations({
      ...translations,
      [locale]: {
        ...translations[locale],
        [field]: value,
      },
    });
  };

  // Navigation
  const canProceedToStep2 = agentMode !== null;
  const canProceedToStep3 = name.trim().length > 0;
  const canSubmit =
    agentMode === "default"
      ? prompt.trim().length > 0
      : agentMode === "actor-critic-planner"
        ? actorInstruction.trim().length > 0
        : agentMode === "plan-execute"
          ? peExecutorInstruction.trim().length > 0
          : lpLiveInstruction.trim().length > 0;  // linear-pipeline

  const handleNext = () => {
    if (currentStep === 0 && canProceedToStep2) {
      setCurrentStep(1);
    } else if (currentStep === 1 && canProceedToStep3) {
      setCurrentStep(2);
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      setError("Name is required");
      return;
    }
    if (agentMode === "default" && !prompt.trim()) {
      setError("System prompt is required for default mode");
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      // Upload image first if selected
      let imageUrl: string | undefined;
      if (imageFile) {
        setIsUploadingImage(true);
        const uploadResult = await uploadImage(imageFile, 'persona');
        setIsUploadingImage(false);

        if (uploadResult.error) {
          throw new Error(uploadResult.message || uploadResult.error);
        }
        imageUrl = uploadResult.data?.imageUrl;
      }

      // Build agent_config based on mode
      let agentConfig = null;
      if (agentMode === "actor-critic-planner") {
        agentConfig = {
          type: "ACP_ARCHITECTURE" as const,
          planner: {
            model: plannerModel,
            prompt: plannerPrompt.trim(),
          },
          actor: {
            model: actorModel,
            system_instruction: actorInstruction.trim(),
          },
          critic: {
            model: criticModel,
            prompt: criticPrompt.trim(),
            check_interval_turns: criticInterval,
          },
        };
      } else if (agentMode === "linear-pipeline") {
        agentConfig = {
          type: "LINEAR_PIPELINE" as const,
          pre: {
            enabled: lpPreEnabled,
            model: lpPreModel,
            prompt: lpPrePrompt.trim(),
          },
          live: {
            model: lpLiveModel,
            systemInstruction: lpLiveInstruction.trim(),
            responseModality: lpLiveResponseModality,
          },
          inline: {
            enabled: lpInlineEnabled,
            model: lpInlineModel,
            prompt: lpInlinePrompt.trim(),
          },
          post: {
            enabled: lpPostEnabled,
            model: lpPostModel,
            prompt: lpPostPrompt.trim(),
          },
          // Only include youtubeSource if enabled (for backward compatibility)
          ...(lpYoutubeSource ? { youtubeSource: true } : {}),
        };
      } else if (agentMode === "plan-execute") {
        agentConfig = {
          type: "PLAN_EXECUTE" as const,
          planner: {
            model: pePlannerModel,
            prompt: pePlannerPrompt.trim(),
          },
          executor: {
            model: peExecutorModel,
            system_instruction: peExecutorInstruction.trim(),
          },
          max_task_turns: peMaxTaskTurns,
          // Only include youtubeSource if enabled (for backward compatibility)
          ...(peYoutubeSource ? { youtubeSource: true } : {}),
        };
      }

      // Determine the prompt based on agent mode
      const effectivePrompt = agentMode === "default"
        ? prompt.trim()
        : agentMode === "actor-critic-planner"
          ? actorInstruction.trim()
          : agentMode === "plan-execute"
            ? peExecutorInstruction.trim()
            : lpLiveInstruction.trim();  // linear-pipeline

      const result = await createPersona({
        name: name.trim(),
        description: description.trim(),
        prompt: effectivePrompt,
        voice,
        icon,
        image_url: imageUrl,
        tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
        is_shared: isShared,
        agent_mode: agentMode,
        agent_config: agentConfig,
        source_locale: isShared ? sourceLocale : undefined,
        translations: isShared && translations ? translations : undefined,
        direct_conversation: directConversation,
        enable_affective_dialog: enableAffectiveDialog,
        enable_proactive_audio: enableProactiveAudio,
      });

      if (result.error) {
        setError(result.message || result.error);
        return;
      }

      // Clean up preview URL
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
      }

      router.push("/dashboard/personas");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsSaving(false);
      setIsUploadingImage(false);
    }
  };

  if (authLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
        <div className="h-96 animate-pulse rounded-xl bg-gray-200 dark:bg-gray-800" />
      </div>
    );
  }

  if (!user) {
    router.push("/login");
    return null;
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/dashboard/personas">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Create New Persona
          </h1>
          <p className="text-sm text-gray-500">
            Design your custom AI persona
          </p>
        </div>
      </div>

      {/* Step Indicator */}
      <StepIndicator currentStep={currentStep} steps={steps} />

      {/* Error Display */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-600 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Step 1: Agent Mode Selection */}
      {currentStep === 0 && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>选择 Agent 模式</CardTitle>
              <p className="text-sm text-gray-500">不同的模式适用于不同的使用场景</p>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Mode Cards */}
              <div className="grid gap-4 md:grid-cols-2">
                {/* Default Mode */}
                <button
                  type="button"
                  onClick={() => setAgentMode("default")}
                  className={`p-4 rounded-xl border-2 text-left transition-all ${
                    agentMode === "default"
                      ? "border-purple-500 bg-purple-50 dark:bg-purple-900/20"
                      : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`p-2 rounded-lg ${agentMode === "default" ? "bg-purple-100 dark:bg-purple-800" : "bg-gray-100 dark:bg-gray-800"}`}>
                      <Zap className={`w-6 h-6 ${agentMode === "default" ? "text-purple-600 dark:text-purple-400" : "text-gray-500"}`} />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900 dark:text-white">
                        Default 模式
                      </h3>
                      <p className="text-sm text-gray-500 mt-1">
                        简单对话模式，适合日常聊天、语言练习等简单场景
                      </p>
                    </div>
                    {agentMode === "default" && (
                      <CheckCircle className="w-5 h-5 text-purple-500 shrink-0" />
                    )}
                  </div>
                </button>

                {/* ACP Mode */}
                <button
                  type="button"
                  onClick={() => setAgentMode("actor-critic-planner")}
                  className={`p-4 rounded-xl border-2 text-left transition-all ${
                    agentMode === "actor-critic-planner"
                      ? "border-purple-500 bg-purple-50 dark:bg-purple-900/20"
                      : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`p-2 rounded-lg ${agentMode === "actor-critic-planner" ? "bg-purple-100 dark:bg-purple-800" : "bg-gray-100 dark:bg-gray-800"}`}>
                      <Brain className={`w-6 h-6 ${agentMode === "actor-critic-planner" ? "text-purple-600 dark:text-purple-400" : "text-gray-500"}`} />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900 dark:text-white">
                        Actor-Critic-Planner 模式
                      </h3>
                      <p className="text-sm text-gray-500 mt-1">
                        三层架构，适合结构化教学、课程引导等复杂场景
                      </p>
                    </div>
                    {agentMode === "actor-critic-planner" && (
                      <CheckCircle className="w-5 h-5 text-purple-500 shrink-0" />
                    )}
                  </div>
                </button>

                {/* Linear Pipeline Mode */}
                <button
                  type="button"
                  onClick={() => setAgentMode("linear-pipeline")}
                  className={`p-4 rounded-xl border-2 text-left transition-all ${
                    agentMode === "linear-pipeline"
                      ? "border-purple-500 bg-purple-50 dark:bg-purple-900/20"
                      : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`p-2 rounded-lg ${agentMode === "linear-pipeline" ? "bg-purple-100 dark:bg-purple-800" : "bg-gray-100 dark:bg-gray-800"}`}>
                      <GitBranch className={`w-6 h-6 ${agentMode === "linear-pipeline" ? "text-purple-600 dark:text-purple-400" : "text-gray-500"}`} />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900 dark:text-white">
                        Linear Pipeline 模式
                      </h3>
                      <p className="text-sm text-gray-500 mt-1">
                        流水线架构：对话前准备（可选）→ 实时对话 → 对话后总结（可选）
                      </p>
                    </div>
                    {agentMode === "linear-pipeline" && (
                      <CheckCircle className="w-5 h-5 text-purple-500 shrink-0" />
                    )}
                  </div>
                </button>

                {/* Plan-Execute Mode */}
                <button
                  type="button"
                  onClick={() => setAgentMode("plan-execute")}
                  className={`p-4 rounded-xl border-2 text-left transition-all ${
                    agentMode === "plan-execute"
                      ? "border-purple-500 bg-purple-50 dark:bg-purple-900/20"
                      : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`p-2 rounded-lg ${agentMode === "plan-execute" ? "bg-purple-100 dark:bg-purple-800" : "bg-gray-100 dark:bg-gray-800"}`}>
                      <ListChecks className={`w-6 h-6 ${agentMode === "plan-execute" ? "text-purple-600 dark:text-purple-400" : "text-gray-500"}`} />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900 dark:text-white">
                        Plan-Execute 模式
                      </h3>
                      <p className="text-sm text-gray-500 mt-1">
                        两层架构：Planner 生成任务列表 → Executor 逐个执行，适合结构化练习
                      </p>
                    </div>
                    {agentMode === "plan-execute" && (
                      <CheckCircle className="w-5 h-5 text-purple-500 shrink-0" />
                    )}
                  </div>
                </button>
              </div>
            </CardContent>
          </Card>

          {/* Documentation */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {agentMode === "actor-critic-planner" ? (
                  <>
                    <Brain className="w-5 h-5 text-purple-500" />
                    ACP 架构说明与 Placeholder 参考
                  </>
                ) : agentMode === "linear-pipeline" ? (
                  <>
                    <GitBranch className="w-5 h-5 text-purple-500" />
                    Linear Pipeline 架构说明与 Placeholder 参考
                  </>
                ) : agentMode === "plan-execute" ? (
                  <>
                    <ListChecks className="w-5 h-5 text-purple-500" />
                    Plan-Execute 架构说明与 Placeholder 参考
                  </>
                ) : (
                  <>
                    <Zap className="w-5 h-5 text-purple-500" />
                    Default 模式说明
                  </>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {agentMode === "actor-critic-planner" ? (
                <ACPDocumentation />
              ) : agentMode === "linear-pipeline" ? (
                <LinearPipelineDocumentation />
              ) : agentMode === "plan-execute" ? (
                <PlanExecuteDocumentation />
              ) : (
                <DefaultModeDocumentation />
              )}
            </CardContent>
          </Card>

          {/* Next Button */}
          <div className="flex justify-end">
            <Button onClick={handleNext} disabled={!canProceedToStep2}>
              下一步
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Step 2: Basic Info */}
      {currentStep === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>基本信息</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-6">
              {/* Icon Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Icon
                </label>
                <div className="flex flex-wrap gap-2">
                  {EMOJI_OPTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setIcon(emoji)}
                      className={`w-10 h-10 rounded-lg text-xl flex items-center justify-center transition-all ${
                        icon === emoji
                          ? "bg-purple-100 ring-2 ring-purple-500 dark:bg-purple-900"
                          : "bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700"
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>

              {/* Cover Image */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Cover Image (optional)
                </label>
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageSelect}
                  className="hidden"
                />
                {imagePreview ? (
                  <div className="relative">
                    <img
                      src={imagePreview}
                      alt="Cover preview"
                      className="w-full h-40 object-cover rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => imageInputRef.current?.click()}
                    className="w-full py-8 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg text-gray-400 hover:text-gray-600 hover:border-gray-400 dark:hover:text-gray-300 dark:hover:border-gray-500 transition-colors flex flex-col items-center gap-2"
                  >
                    <ImageIcon className="w-8 h-8" />
                    <span className="text-sm">Click to upload cover image</span>
                  </button>
                )}
              </div>

              {/* Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., English Tutor"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                  required
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief description of this persona"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                />
              </div>

              {/* Tags */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Tags
                </label>
                <input
                  type="text"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="education, english, practice (comma separated)"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                />
              </div>

              {/* Voice */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Voice
                </label>
                <select
                  value={voice}
                  onChange={(e) => setVoice(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                >
                  {GOOGLE_LIVE_VOICES.map((v) => (
                    <option key={v.value} value={v.value}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Live API Advanced Settings */}
              <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg space-y-4">
                <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Live API 高级设置
                </h4>

                {/* Affective Dialog */}
                <div className="flex items-center justify-between">
                  <div>
                    <h5 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      共情对话 (Affective Dialog)
                    </h5>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      启用后，Gemini 可以根据输入内容的情绪表达和语气调整回答风格
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enableAffectiveDialog}
                      onChange={(e) => setEnableAffectiveDialog(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-500"></div>
                  </label>
                </div>

                {/* Proactive Audio */}
                <div className="flex items-center justify-between">
                  <div>
                    <h5 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      主动音频 (Proactive Audio)
                    </h5>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      启用后，如果内容不相关，Gemini 可以主动决定不做出回应
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enableProactiveAudio}
                      onChange={(e) => setEnableProactiveAudio(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-500"></div>
                  </label>
                </div>
              </div>

              {/* Direct Conversation Mode */}
              <div className="p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      直接对话模式
                    </h4>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      启用后，用户点击该角色将直接进入对话，跳过任务输入页面
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={directConversation}
                      onChange={(e) => setDirectConversation(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-amber-300 dark:peer-focus:ring-amber-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-amber-500"></div>
                  </label>
                </div>
              </div>

              {/* Navigation */}
              <div className="flex justify-between pt-4">
                <Button type="button" variant="outline" onClick={handleBack}>
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  上一步
                </Button>
                <Button type="button" onClick={handleNext} disabled={!canProceedToStep3}>
                  下一步
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Agent Configuration */}
      {currentStep === 2 && (
        <form onSubmit={handleSubmit} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>
                {agentMode === "actor-critic-planner"
                  ? "ACP 配置"
                  : agentMode === "linear-pipeline"
                    ? "Linear Pipeline 配置"
                    : agentMode === "plan-execute"
                      ? "Plan-Execute 配置"
                      : "系统提示词配置"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Default Mode: System Prompt */}
              {agentMode === "default" && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    System Prompt *
                  </label>
                  <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Describe the AI's role, personality, and behavior..."
                    rows={8}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white resize-none"
                    required
                  />
                  <p className="mt-1 text-xs text-gray-500">
                    This is the instruction that defines how the AI behaves in conversations.
                  </p>
                  <p className="mt-1 text-xs text-purple-600 dark:text-purple-400">
                    💡 Tip: Use <code className="px-1 py-0.5 bg-purple-100 dark:bg-purple-900/50 rounded">{"{{USER_LANGUAGE}}"}</code> placeholder to dynamically insert the user&apos;s language setting.
                  </p>
                </div>
              )}

              {/* ACP Mode Configuration */}
              {agentMode === "actor-critic-planner" && (
                <div className="space-y-6">
                  {/* Planner Config */}
                  <div className="space-y-3 p-4 border border-blue-200 dark:border-blue-800 rounded-lg bg-blue-50/50 dark:bg-blue-900/10">
                    <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xs">1</span>
                      Planner (课程规划)
                    </h4>
                    <div className="grid gap-3 pl-8">
                      <div>
                        <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                          Model
                        </label>
                        <select
                          value={plannerModel}
                          onChange={(e) => setPlannerModel(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                        >
                          {PLANNER_MODELS.map((m) => (
                            <option key={m.value} value={m.value}>
                              {m.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                          Planner Prompt
                        </label>
                        <textarea
                          value={plannerPrompt}
                          onChange={(e) => setPlannerPrompt(e.target.value)}
                          placeholder="描述如何生成课程计划... 使用 {{USER_RAW_MATERIAL}} 引用用户输入"
                          rows={4}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white resize-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Actor Config */}
                  <div className="space-y-3 p-4 border border-green-200 dark:border-green-800 rounded-lg bg-green-50/50 dark:bg-green-900/10">
                    <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-green-100 dark:bg-green-900 text-green-600 dark:text-green-400 flex items-center justify-center text-xs">2</span>
                      Actor (实时对话 - Live API)
                    </h4>
                    <div className="grid gap-3 pl-8">
                      <div>
                        <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                          Model
                        </label>
                        <input
                          type="text"
                          value={actorModel}
                          onChange={(e) => setActorModel(e.target.value)}
                          placeholder="gemini-2.5-flash-native-audio-preview-09-2025"
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                        />
                        <p className="text-xs text-gray-400 mt-1">Live API 模型名称（可自定义）</p>
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                          System Instruction (角色设定) *
                        </label>
                        <textarea
                          value={actorInstruction}
                          onChange={(e) => setActorInstruction(e.target.value)}
                          placeholder="描述 AI 在实时对话中的角色和行为... 使用 {{PLANNER_GENERATED_SUMMARY}} 引用课程上下文"
                          rows={4}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white resize-none"
                          required
                        />
                        <p className="text-xs text-purple-600 dark:text-purple-400 mt-1">
                          💡 Use <code className="px-1 py-0.5 bg-purple-100 dark:bg-purple-900/50 rounded text-xs">{"{{USER_LANGUAGE}}"}</code> and <code className="px-1 py-0.5 bg-purple-100 dark:bg-purple-900/50 rounded text-xs">{"{{PLANNER_GENERATED_SUMMARY}}"}</code>
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Critic Config */}
                  <div className="space-y-3 p-4 border border-orange-200 dark:border-orange-800 rounded-lg bg-orange-50/50 dark:bg-orange-900/10">
                    <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-orange-100 dark:bg-orange-900 text-orange-600 dark:text-orange-400 flex items-center justify-center text-xs">3</span>
                      Critic / Supervisor (进度监控)
                    </h4>
                    <div className="grid gap-3 pl-8">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                            Model
                          </label>
                          <select
                            value={criticModel}
                            onChange={(e) => setCriticModel(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                          >
                            {CRITIC_MODELS.map((m) => (
                              <option key={m.value} value={m.value}>
                                {m.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                            Check Interval (turns)
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={10}
                            value={criticInterval}
                            onChange={(e) => setCriticInterval(parseInt(e.target.value) || 3)}
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                          Critic Prompt
                        </label>
                        <textarea
                          value={criticPrompt}
                          onChange={(e) => setCriticPrompt(e.target.value)}
                          placeholder="描述如何评估学习进度... 使用 {{CURRENT_STEP_TOPIC}} 和 {{CURRENT_STEP_INSTRUCTION}}"
                          rows={4}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white resize-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Linear Pipeline Mode Configuration */}
              {agentMode === "linear-pipeline" && (
                <div className="space-y-6">
                  {/* Pre Stage Config */}
                  <div className={`space-y-3 p-4 border rounded-lg ${lpPreEnabled ? "border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-900/10" : "border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/10"}`}>
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${lpPreEnabled ? "bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-400" : "bg-gray-200 dark:bg-gray-700 text-gray-500"}`}>1</span>
                        Pre (对话前准备) - 可选
                      </h4>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={lpPreEnabled}
                          onChange={(e) => setLpPreEnabled(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-gray-600 peer-checked:bg-blue-500"></div>
                      </label>
                    </div>
                    {lpPreEnabled && (
                      <div className="grid gap-3 pl-8">
                        <div>
                          <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                            Model
                          </label>
                          <input
                            type="text"
                            value={lpPreModel}
                            onChange={(e) => setLpPreModel(e.target.value)}
                            placeholder="gemini-2.5-flash"
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                            Pre Prompt
                          </label>
                          <textarea
                            value={lpPrePrompt}
                            onChange={(e) => setLpPrePrompt(e.target.value)}
                            placeholder="描述如何处理用户输入的材料... 使用 {{USER_CONTEXT}} 和 {{USER_LANGUAGE}}"
                            rows={4}
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white resize-none"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Live Stage Config */}
                  <div className="space-y-3 p-4 border border-green-200 dark:border-green-800 rounded-lg bg-green-50/50 dark:bg-green-900/10">
                    <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-green-100 dark:bg-green-900 text-green-600 dark:text-green-400 flex items-center justify-center text-xs">2</span>
                      Live (实时对话 - Live API) - 必选
                    </h4>
                    <div className="grid gap-3 pl-8">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                            Model
                          </label>
                          <input
                            type="text"
                            value={lpLiveModel}
                            onChange={(e) => setLpLiveModel(e.target.value)}
                            placeholder="gemini-2.5-flash-native-audio-preview-12-2025"
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                            Response Modality (响应模式)
                          </label>
                          <select
                            value={lpLiveResponseModality}
                            onChange={(e) => setLpLiveResponseModality(e.target.value as 'AUDIO' | 'TEXT')}
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                          >
                            <option value="AUDIO">AUDIO (语音输出)</option>
                            <option value="TEXT">TEXT (文本输出)</option>
                          </select>
                          <p className="text-xs text-gray-400 mt-1">AUDIO: AI 用语音回复; TEXT: AI 用文本回复</p>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                          System Instruction (角色设定) *
                        </label>
                        <textarea
                          value={lpLiveInstruction}
                          onChange={(e) => setLpLiveInstruction(e.target.value)}
                          placeholder="描述 AI 在实时对话中的角色和行为... 使用 {{PRE_STAGE_OUTPUT}} 和 {{USER_LANGUAGE}}"
                          rows={5}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white resize-none"
                          required
                        />
                        <p className="text-xs text-green-600 dark:text-green-400 mt-1">
                          💡 Use <code className="px-1 py-0.5 bg-green-100 dark:bg-green-900/50 rounded text-xs">{"{{PRE_STAGE_OUTPUT}}"}</code> to include pre-stage output and <code className="px-1 py-0.5 bg-green-100 dark:bg-green-900/50 rounded text-xs">{"{{USER_LANGUAGE}}"}</code> for user&apos;s language
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Inline Stage Config */}
                  <div className={`space-y-3 p-4 border rounded-lg ${lpInlineEnabled ? "border-purple-200 dark:border-purple-800 bg-purple-50/50 dark:bg-purple-900/10" : "border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/10"}`}>
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${lpInlineEnabled ? "bg-purple-100 dark:bg-purple-900 text-purple-600 dark:text-purple-400" : "bg-gray-200 dark:bg-gray-700 text-gray-500"}`}>3</span>
                        Inline (实时处理) - 可选
                      </h4>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={lpInlineEnabled}
                          onChange={(e) => setLpInlineEnabled(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-purple-300 dark:peer-focus:ring-purple-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-gray-600 peer-checked:bg-purple-500"></div>
                      </label>
                    </div>
                    <p className="text-xs text-gray-500 pl-8">每次 AI 回复后触发，用于实时分析/记录</p>
                    {lpInlineEnabled && (
                      <div className="grid gap-3 pl-8">
                        <div>
                          <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                            Model
                          </label>
                          <input
                            type="text"
                            value={lpInlineModel}
                            onChange={(e) => setLpInlineModel(e.target.value)}
                            placeholder="gemini-2.5-flash-lite"
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                            Inline Prompt
                          </label>
                          <textarea
                            value={lpInlinePrompt}
                            onChange={(e) => setLpInlinePrompt(e.target.value)}
                            placeholder="描述如何处理每次 AI 回复... 使用 {{AI_RESPONSE}}, {{RECENT_HISTORY}}, {{PRE_STAGE_OUTPUT}}"
                            rows={4}
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white resize-none"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Post Stage Config */}
                  <div className={`space-y-3 p-4 border rounded-lg ${lpPostEnabled ? "border-orange-200 dark:border-orange-800 bg-orange-50/50 dark:bg-orange-900/10" : "border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/10"}`}>
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${lpPostEnabled ? "bg-orange-100 dark:bg-orange-900 text-orange-600 dark:text-orange-400" : "bg-gray-200 dark:bg-gray-700 text-gray-500"}`}>4</span>
                        Post (对话后总结) - 可选
                      </h4>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={lpPostEnabled}
                          onChange={(e) => setLpPostEnabled(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-orange-300 dark:peer-focus:ring-orange-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-gray-600 peer-checked:bg-orange-500"></div>
                      </label>
                    </div>
                    {lpPostEnabled && (
                      <div className="grid gap-3 pl-8">
                        <div>
                          <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                            Model
                          </label>
                          <input
                            type="text"
                            value={lpPostModel}
                            onChange={(e) => setLpPostModel(e.target.value)}
                            placeholder="gemini-2.5-flash"
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                            Post Prompt
                          </label>
                          <textarea
                            value={lpPostPrompt}
                            onChange={(e) => setLpPostPrompt(e.target.value)}
                            placeholder="描述如何生成对话总结... 使用 {{CONVERSATION_TRANSCRIPT}}, {{PRE_STAGE_OUTPUT}}, {{USER_LANGUAGE}}"
                            rows={4}
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white resize-none"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* YouTube Source Mode for Linear Pipeline */}
                  <div className="p-4 border border-red-200 dark:border-red-800 rounded-lg bg-red-50/50 dark:bg-red-900/10">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                          <span className="text-lg">📺</span>
                          YouTube 素材模式
                        </h4>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          启用后，用户输入 YouTube 链接，从视频字幕加载内容，对话页面会播放视频，逐句翻译
                        </p>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={lpYoutubeSource}
                          onChange={(e) => setLpYoutubeSource(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-red-300 dark:peer-focus:ring-red-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-red-500"></div>
                      </label>
                    </div>
                  </div>

                </div>
              )}

              {/* Plan-Execute Mode Configuration */}
              {agentMode === "plan-execute" && (
                <div className="space-y-6">
                  {/* Planner Config */}
                  <div className="space-y-3 p-4 border border-blue-200 dark:border-blue-800 rounded-lg bg-blue-50/50 dark:bg-blue-900/10">
                    <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xs">1</span>
                      Planner (任务规划)
                    </h4>
                    <p className="text-xs text-gray-500 pl-8">根据用户输入生成 5 个练习 Task，仅在初始化时调用一次</p>
                    <div className="grid gap-3 pl-8">
                      <div>
                        <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                          Model
                        </label>
                        <select
                          value={pePlannerModel}
                          onChange={(e) => setPePlannerModel(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                        >
                          {PLANNER_MODELS.map((m) => (
                            <option key={m.value} value={m.value}>
                              {m.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                          Planner Prompt
                        </label>
                        <textarea
                          value={pePlannerPrompt}
                          onChange={(e) => setPePlannerPrompt(e.target.value)}
                          placeholder="描述如何生成练习任务列表... 使用 {{USER_RAW_MATERIAL}} 引用用户输入，{{USER_LANGUAGE}} 引用用户语言"
                          rows={4}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white resize-none"
                        />
                        <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                          输出格式：JSON，包含 summary 字段和 tasks 数组
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Executor Config */}
                  <div className="space-y-3 p-4 border border-green-200 dark:border-green-800 rounded-lg bg-green-50/50 dark:bg-green-900/10">
                    <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-green-100 dark:bg-green-900 text-green-600 dark:text-green-400 flex items-center justify-center text-xs">2</span>
                      Executor (实时对话 - Live API)
                    </h4>
                    <p className="text-xs text-gray-500 pl-8">承担具体的教学、纠错、对话，实时流式交互</p>
                    <div className="grid gap-3 pl-8">
                      <div>
                        <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                          Model
                        </label>
                        <input
                          type="text"
                          value={peExecutorModel}
                          onChange={(e) => setPeExecutorModel(e.target.value)}
                          placeholder="gemini-2.5-flash-native-audio-preview-09-2025"
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                        />
                        <p className="text-xs text-gray-400 mt-1">Live API 模型名称（可自定义）</p>
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                          System Instruction (角色设定) *
                        </label>
                        <textarea
                          value={peExecutorInstruction}
                          onChange={(e) => setPeExecutorInstruction(e.target.value)}
                          placeholder="描述 AI 在实时对话中的角色和行为... 使用 {{PLANNER_GENERATED_SUMMARY}} 引用 Planner 生成的上下文"
                          rows={5}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white resize-none"
                          required
                        />
                        <p className="text-xs text-green-600 dark:text-green-400 mt-1">
                          💡 Use <code className="px-1 py-0.5 bg-green-100 dark:bg-green-900/50 rounded text-xs">{"{{USER_LANGUAGE}}"}</code> and <code className="px-1 py-0.5 bg-green-100 dark:bg-green-900/50 rounded text-xs">{"{{PLANNER_GENERATED_SUMMARY}}"}</code>
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Advanced Settings */}
                  <div className="space-y-3 p-4 border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50/50 dark:bg-gray-800/10">
                    <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">高级设置</h4>
                    <div className="grid gap-3">
                      <div>
                        <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                          单任务最大对话轮次 (Max Task Turns)
                        </label>
                        <input
                          type="number"
                          min={3}
                          max={20}
                          value={peMaxTaskTurns}
                          onChange={(e) => setPeMaxTaskTurns(parseInt(e.target.value) || 10)}
                          className="w-32 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                        />
                        <p className="text-xs text-gray-400 mt-1">超过此轮次后自动推进到下一个任务</p>
                      </div>
                    </div>
                  </div>

                  {/* YouTube Source Mode */}
                  <div className="p-4 border border-red-200 dark:border-red-800 rounded-lg bg-red-50/50 dark:bg-red-900/10">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                          <span className="text-lg">📺</span>
                          YouTube 素材模式
                        </h4>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          启用后，用户输入 YouTube 链接，Planner 会从视频字幕生成练习任务，对话页面会播放视频
                        </p>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={peYoutubeSource}
                          onChange={(e) => setPeYoutubeSource(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-red-300 dark:peer-focus:ring-red-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-red-500"></div>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* Share Toggle */}
              <div className="flex items-center gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isShared}
                    onChange={(e) => {
                      setIsShared(e.target.checked);
                      if (!e.target.checked) {
                        setTranslations(null);
                      }
                    }}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-purple-300 dark:peer-focus:ring-purple-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-purple-600"></div>
                </label>
                <span className="text-sm text-gray-700 dark:text-gray-300">
                  Share with other users
                </span>
              </div>

              {/* Translation Section */}
              {isShared && (
                <div className="space-y-4 p-4 border border-blue-200 dark:border-blue-800 rounded-lg bg-blue-50/50 dark:bg-blue-900/10">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-blue-900 dark:text-blue-100 flex items-center gap-2">
                      <Globe className="h-4 w-4" />
                      Multi-language Support
                    </h3>
                    <div className="flex items-center gap-2">
                      <label className="text-sm text-gray-600 dark:text-gray-400">
                        Source:
                      </label>
                      <select
                        value={sourceLocale}
                        onChange={(e) => {
                          setSourceLocale(e.target.value as Locale);
                          setTranslations(null);
                        }}
                        className="px-2 py-1 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                      >
                        {locales.map((loc) => (
                          <option key={loc} value={loc}>
                            {localeNames[loc]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {translationError && (
                    <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400">
                      {translationError}
                    </div>
                  )}

                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleTranslate}
                    disabled={isTranslating || !name.trim()}
                    className="w-full"
                  >
                    {isTranslating ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Translating...
                      </>
                    ) : (
                      <>
                        <Globe className="mr-2 h-4 w-4" />
                        {translations ? "Re-translate" : "Translate"} to All Languages
                      </>
                    )}
                  </Button>

                  {/* Translation Results */}
                  {translations && (
                    <div className="space-y-4 mt-4">
                      <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        Translation Results (editable)
                      </h4>
                      <div className="max-h-64 overflow-y-auto space-y-3">
                        {locales
                          .filter((loc) => loc !== sourceLocale)
                          .map((loc) => (
                            <div
                              key={loc}
                              className="p-3 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800"
                            >
                              <div className="flex items-center gap-2 mb-2">
                                <span className="text-sm font-medium text-gray-900 dark:text-white">
                                  {localeNames[loc]}
                                </span>
                              </div>
                              <div className="space-y-2">
                                <input
                                  type="text"
                                  value={translations[loc]?.name || ""}
                                  onChange={(e) => updateTranslation(loc, 'name', e.target.value)}
                                  placeholder="Name"
                                  className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                                />
                                <input
                                  type="text"
                                  value={translations[loc]?.description || ""}
                                  onChange={(e) => updateTranslation(loc, 'description', e.target.value)}
                                  placeholder="Description"
                                  className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                                />
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Navigation */}
          <div className="flex justify-between">
            <Button type="button" variant="outline" onClick={handleBack}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              上一步
            </Button>
            <Button type="submit" disabled={isSaving || !canSubmit}>
              {isSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {isUploadingImage ? 'Uploading image...' : 'Saving...'}
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  Create Persona
                </>
              )}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
