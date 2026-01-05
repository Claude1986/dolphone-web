"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { AI_PERSONAS, GOOGLE_LIVE_VOICES } from "@/lib/google-live-client";
import { createMeeting, refinePrompt, createLessonPlan, getPersona, AgentMode, ACPAgentConfig, PlanExecuteAgentConfig, AgentConfig, createSavedLessonPlan, uploadImage, getSavedLessonPlans, getSavedLessonPlan, SavedLessonPlanSummary, SavedLessonPlan, generateLLMResponse, PlanExecutePlanData, getYouTubeVideo, YouTubeVideo, checkTokenBalance } from "@/lib/api";
import { PlannerOutput } from "@/lib/agent";
import { LINEAR_PIPELINE_PLACEHOLDERS, LinearPipelineAgentConfig } from "@/lib/agent/linear-pipeline-agent";
import { Mic, Sparkles, Plus, X, Trash2, GripVertical, ArrowLeft, Upload, FileAudio, Image as ImageIcon, Save, Check, Loader2, BookOpen, ChevronRight, Globe, Clock, Settings, Volume2 } from "lucide-react";
import Link from "next/link";
import { useLanguage } from "@/contexts/LanguageContext";
import { useApiKey } from "@/contexts/ApiKeyContext";
import { locales, localeNames, Locale } from "@/i18n";

// Type for persona passed via URL params
interface PersonaData {
  id: string;
  name: string;
  description: string;
  systemPrompt: string;
  voice: string;
  icon: string;
  isCustom: boolean;
  agentMode?: AgentMode;
  agentConfig?: AgentConfig;
  directConversation?: boolean;
  enableAffectiveDialog?: boolean;  // Gemini adjusts response based on emotional expression
  enableProactiveAudio?: boolean;   // Gemini can decide not to respond if irrelevant
}

// Type for editable lesson plan steps
interface EditableStep {
  id: string;
  topic: string;
  instruction: string;
  success_condition: string;
}

// Type for editable lesson plan
interface EditableLessonPlan {
  live_api_context_summary: string;
  steps: EditableStep[];
}

// Normalize lesson plan structure and keep success_condition variants
function normalizeLessonPlan(raw: any): { live_api_context_summary?: string; steps: Array<{ id?: number; topic: string; instruction: string; success_condition?: string }> } {
  if (!raw) return { live_api_context_summary: '', steps: [] };
  const steps = Array.isArray(raw.steps) ? raw.steps : Array.isArray(raw.stages) ? raw.stages : [];
  return {
    live_api_context_summary: raw.live_api_context_summary || '',
    steps: steps.map((s: any, i: number) => ({
      id: s?.id ?? i + 1,
      topic: s?.topic || s?.name || s?.type || s?.target_content || `Step ${i + 1}`,
      instruction: s?.instruction || s?.supervisor_prompt || s?.actor_instruction || (s?.goal ? `[System] ${s.goal}` : ''),
      success_condition: s?.success_condition || s?.successCondition || s?.successCriteria || '',
    })),
  };
}

// Type for uploaded files
interface UploadedFile {
  id: string;
  file: File;
  type: 'audio' | 'image';
  preview?: string;
}

// Parse YouTube video ID from URL or raw ID
function parseVideoId(input: string): string | null {
  if (!input) return null;

  // Already a video ID (11 characters)
  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) {
    return input;
  }

  // YouTube URL patterns
  const patterns = [
    /(?:youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/v\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
  ];

  for (const pattern of patterns) {
    const match = input.match(pattern);
    if (match) return match[1];
  }

  return null;
}

// Format video info as context for pre-stage LLM
function formatVideoContext(video: YouTubeVideo): string {
  const duration = video.duration > 0
    ? `${Math.floor(video.duration / 60)}:${(video.duration % 60).toString().padStart(2, '0')}`
    : 'Unknown';

  // Format captions as timestamped transcript
  const transcript = video.captions.map(c => {
    const mins = Math.floor(c.start / 60);
    const secs = Math.floor(c.start % 60);
    const timestamp = `${mins}:${secs.toString().padStart(2, '0')}`;
    return `[${timestamp}] ${c.text}`;
  }).join('\n');

  return `## YouTube Video Information

**Title:** ${video.title}
**Channel:** ${video.channel_title}
**Duration:** ${duration}
**Language:** ${video.language || 'Unknown'}
**Video ID:** ${video.video_id}

## Transcript

${transcript || 'No captions available'}`;
}

function TaskPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const { locale: systemLocale } = useLanguage();
  const { hasOwnApiKey } = useApiKey();

  // Persona from URL params
  const [persona, setPersona] = useState<PersonaData | null>(null);
  const [selectedVoice, setSelectedVoice] = useState(GOOGLE_LIVE_VOICES[0].value);
  const [parseError, setParseError] = useState<string | null>(null);

  // Task input state
  const [taskContent, setTaskContent] = useState("");
  const [isRefining, setIsRefining] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // File upload state
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Analysis chat state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [taskBreakdown, setTaskBreakdown] = useState<string | null>(null);
  const [finalSystemPrompt, setFinalSystemPrompt] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [chatInput, setChatInput] = useState("");
  const [isChatting, setIsChatting] = useState(false);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  // Pre-generated lesson plan state (for ACP mode)
  const [preparedLessonSessionId, setPreparedLessonSessionId] = useState<string | null>(null);
  const [preparedLessonPlan, setPreparedLessonPlan] = useState<unknown | null>(null);

  // Editable lesson plan state (for ACP mode user editing)
  const [editableLessonPlan, setEditableLessonPlan] = useState<EditableLessonPlan | null>(null);

  // Plan-Execute mode: Planner output (summary + tasks)
  const [preparedPlannerOutput, setPreparedPlannerOutput] = useState<PlannerOutput | null>(null);
  // Plan-Execute mode: User settings (frontend agent logic)
  const [peSelectedLanguage, setPeSelectedLanguage] = useState<string>('system');  // 'system' = follow system locale
  const [peMaxTaskTurns, setPeMaxTaskTurns] = useState<number>(10);
  // Live API settings (can be overridden per session)
  const [peEnableAffectiveDialog, setPeEnableAffectiveDialog] = useState<boolean>(false);
  const [peEnableProactiveAudio, setPeEnableProactiveAudio] = useState<boolean>(false);

  // Dynamic system instruction mode (for ACP mode)
  const [useDynamicSystemInstruction, setUseDynamicSystemInstruction] = useState(false);

  // Save lesson plan state
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [saveTitle, setSaveTitle] = useState("");
  const [saveDescription, setSaveDescription] = useState("");
  const [saveCoverImage, setSaveCoverImage] = useState<File | null>(null);
  const [saveCoverImagePreview, setSaveCoverImagePreview] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const coverImageInputRef = useRef<HTMLInputElement>(null);

  // Saved lesson plans state (for quick selection)
  const [savedLessonPlans, setSavedLessonPlans] = useState<SavedLessonPlanSummary[]>([]);
  const [isLoadingSavedPlans, setIsLoadingSavedPlans] = useState(false);
  const [selectedSavedPlanId, setSelectedSavedPlanId] = useState<string | null>(null);
  const [isLoadingSelectedPlan, setIsLoadingSelectedPlan] = useState(false);

  // Ref to prevent duplicate meeting creation in direct_conversation mode (React Strict Mode runs useEffect twice)
  const directConversationStartedRef = useRef(false);

  // State for auto-loading lesson plan from URL param
  const [pendingLessonId, setPendingLessonId] = useState<string | null>(null);

  // Load persona from URL params (id + type) OR from lessonId
  useEffect(() => {
    const personaId = searchParams.get("id");
    const personaType = searchParams.get("type");
    const lessonId = searchParams.get("lessonId");

    console.log("[TaskPage] Loading:", { id: personaId, type: personaType, lessonId });

    // If lessonId is provided, load persona from lesson plan
    if (lessonId) {
      console.log("[TaskPage] Loading from lessonId:", lessonId);

      async function loadFromLessonPlan() {
        // TypeScript guard - we already checked lessonId in the outer if
        if (!lessonId) return;

        try {
          // First, load the lesson plan to get persona_id
          const planResult = await getSavedLessonPlan(lessonId);
          if (planResult.error || !planResult.data?.lessonPlan) {
            setParseError(`加载课程计划失败: ${planResult.message || planResult.error || '未找到'}`);
            return;
          }

          const plan = planResult.data.lessonPlan;
          const personaIdFromPlan = plan.persona_id;

          if (!personaIdFromPlan) {
            setParseError("课程计划缺少角色信息");
            return;
          }

          console.log("[TaskPage] Found persona_id from lesson plan:", personaIdFromPlan);

          // Load the persona
          const personaResult = await getPersona(personaIdFromPlan);
          if (personaResult.error || !personaResult.data) {
            setParseError(`加载角色失败: ${personaResult.message || personaResult.error}`);
            return;
          }

          const p = personaResult.data.persona;

          // Parse agent_config if it's a string
          let parsedAgentConfig = p.agent_config;
          if (typeof p.agent_config === 'string' && p.agent_config) {
            try {
              parsedAgentConfig = JSON.parse(p.agent_config);
              console.log("[TaskPage] Parsed agent_config from string");
            } catch {
              console.error("[TaskPage] Failed to parse agent_config string");
              parsedAgentConfig = null;
            }
          }

          setPersona({
            id: p.id,
            name: p.name,
            description: p.description || "",
            systemPrompt: p.prompt,
            voice: p.voice,
            icon: p.icon || "✨",
            isCustom: true,
            agentMode: p.agent_mode || "default",
            agentConfig: parsedAgentConfig,
            directConversation: p.direct_conversation,
            enableAffectiveDialog: p.enable_affective_dialog,
            enableProactiveAudio: p.enable_proactive_audio,
          });
          setSelectedVoice(p.voice);
          setPeEnableAffectiveDialog(p.enable_affective_dialog || false);
          setPeEnableProactiveAudio(p.enable_proactive_audio || false);
          setParseError(null);

          // Mark that we need to auto-load this lesson plan after persona is set
          setPendingLessonId(lessonId);

          console.log("[TaskPage] Loaded persona from lesson plan:", p.name);
        } catch (err) {
          console.error("[TaskPage] Failed to load from lessonId:", err);
          setParseError(`加载失败: ${(err as Error).message}`);
        }
      }

      loadFromLessonPlan();
      return;
    }

    if (!personaId || !personaType) {
      console.log("[TaskPage] Missing id or type, redirecting to start");
      setParseError("缺少角色参数");
      return;
    }

    async function loadPersona() {
      // TypeScript guard - we already checked these above
      if (!personaId || !personaType) return;

      try {
        if (personaType === "builtin") {
          // Load from built-in personas
          const builtIn = AI_PERSONAS.find(p => p.id === personaId);
          if (builtIn) {
            setPersona({
              id: builtIn.id,
              name: builtIn.name,
              description: builtIn.description,
              systemPrompt: builtIn.systemPrompt,
              voice: builtIn.voice,
              icon: builtIn.icon,
              isCustom: false,
            });
            setSelectedVoice(builtIn.voice);
            setParseError(null);
            console.log("[TaskPage] Loaded built-in persona:", builtIn.name);
          } else {
            setParseError(`找不到预设角色: ${personaId}`);
          }
        } else if (personaType === "custom") {
          // Load from API
          const result = await getPersona(personaId);
          if (result.error || !result.data) {
            setParseError(`加载角色失败: ${result.message || result.error}`);
            return;
          }
          const p = result.data.persona;

          // Check if direct conversation mode is enabled
          if (p.direct_conversation) {
            // Prevent duplicate meeting creation (React Strict Mode runs useEffect twice)
            if (directConversationStartedRef.current) {
              console.log("[TaskPage] Direct conversation already started, skipping...");
              return;
            }
            directConversationStartedRef.current = true;

            console.log("[TaskPage] Direct conversation mode enabled, redirecting...");
            console.log("[TaskPage] Persona agent_config:", {
              raw: p.agent_config,
              type: typeof p.agent_config,
              agentMode: p.agent_mode,
            });

            // Parse agent_config if it's a string
            let parsedAgentConfig = p.agent_config;
            if (typeof p.agent_config === 'string') {
              try {
                parsedAgentConfig = JSON.parse(p.agent_config);
                console.log("[TaskPage] Parsed agent_config from string:", parsedAgentConfig);
              } catch {
                console.error("[TaskPage] Failed to parse agent_config string");
              }
            }

            try {
              // Create meeting directly and redirect to conversation
              const meetingResult = await createMeeting({
                title: `${p.name} 对话`,
                personaId: p.id,
                personaName: p.name,
                systemPrompt: p.prompt,
                voice: p.voice,
              });

              if (meetingResult.error || !meetingResult.data) {
                throw new Error(meetingResult.message || meetingResult.error || "创建会议失败");
              }

              const config: Record<string, unknown> = {
                persona: p.id,
                systemPrompt: p.prompt,
                voice: p.voice,
                personaName: p.name,
                meetingId: meetingResult.data.meeting.id,
                responseModality: 'AUDIO', // Fixed to AUDIO (TEXT not supported)
              };

              // Include Live API advanced settings
              if (p.enable_affective_dialog) {
                config.enableAffectiveDialog = true;
              }
              if (p.enable_proactive_audio) {
                config.enableProactiveAudio = true;
              }

              // Include agent mode if available (don't pass full agentConfig - too large for URL)
              // The live page will fetch agentConfig from persona API if needed
              if (p.agent_mode && p.agent_mode !== 'default') {
                config.agentMode = p.agent_mode;
                config.personaId = p.id;  // Pass persona ID so live page can fetch agentConfig
              }
              // Also pass personaId if agent_config is LINEAR_PIPELINE (even if agent_mode is not set)
              // This ensures live page can fetch agentConfig for post-processing
              // Note: agent_config might be a JSON string, so we need to handle both cases
              let agentConfigType: string | undefined;
              if (typeof p.agent_config === 'string') {
                try {
                  const parsed = JSON.parse(p.agent_config);
                  agentConfigType = parsed?.type;
                } catch {
                  // ignore parse error
                }
              } else {
                agentConfigType = p.agent_config?.type;
              }
              if (!config.personaId && agentConfigType === 'LINEAR_PIPELINE') {
                config.personaId = p.id;
                console.log("[TaskPage] Passing personaId for LINEAR_PIPELINE agent_config");
              }

              console.log("[TaskPage] Final config for live page:", {
                responseModality: config.responseModality,
                agentMode: config.agentMode,
                personaId: config.personaId,
              });

              // Store config in sessionStorage to keep URL short
              const sessionId = `cs_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
              sessionStorage.setItem(`convSession_${sessionId}`, JSON.stringify(config));
              console.log("[TaskPage] Stored config in sessionStorage:", sessionId);

              // Check if YouTube source mode is enabled (Plan-Execute mode)
              // Note: Direct conversation doesn't support YouTube source since it requires task analysis
              let isYouTubeSource = false;
              if (typeof p.agent_config === 'string') {
                try {
                  const parsed = JSON.parse(p.agent_config);
                  isYouTubeSource = parsed?.type === 'PLAN_EXECUTE' && parsed?.youtubeSource === true;
                } catch {
                  // ignore parse error
                }
              } else if (p.agent_config) {
                isYouTubeSource = p.agent_config?.type === 'PLAN_EXECUTE' &&
                  (p.agent_config as { youtubeSource?: boolean })?.youtubeSource === true;
              }

              if (isYouTubeSource) {
                router.push(`/conversation/youtube?s=${sessionId}`);
              } else {
                router.push(`/conversation/live?s=${sessionId}`);
              }
              return; // Exit early, don't set persona state
            } catch (err) {
              console.error("[TaskPage] Failed to start direct conversation:", err);
              setParseError(`启动对话失败: ${(err as Error).message}`);
              // Reset ref so user can retry
              directConversationStartedRef.current = false;
              return;
            }
          }

          // Parse agent_config if it's a string (API returns JSON string for agentConfig)
          let parsedAgentConfig = p.agent_config;
          if (typeof p.agent_config === 'string' && p.agent_config) {
            try {
              parsedAgentConfig = JSON.parse(p.agent_config);
              console.log("[TaskPage] Parsed agent_config from string");
            } catch {
              console.error("[TaskPage] Failed to parse agent_config string");
              parsedAgentConfig = null;
            }
          }

          setPersona({
            id: p.id,
            name: p.name,
            description: p.description || "",
            systemPrompt: p.prompt,
            voice: p.voice,
            icon: p.icon || "✨",
            isCustom: true,
            agentMode: p.agent_mode || "default",
            agentConfig: parsedAgentConfig,
            directConversation: p.direct_conversation,
            enableAffectiveDialog: p.enable_affective_dialog,
            enableProactiveAudio: p.enable_proactive_audio,
          });
          setSelectedVoice(p.voice);
          // Initialize Live API settings from persona defaults
          setPeEnableAffectiveDialog(p.enable_affective_dialog || false);
          setPeEnableProactiveAudio(p.enable_proactive_audio || false);
          setParseError(null);
          console.log("[TaskPage] Loaded custom persona:", p.name, "agentConfig:", parsedAgentConfig ? 'present' : 'missing');
        } else if (personaType === "temp") {
          // Temporary custom input - data passed in URL
          const dataParam = searchParams.get("data");
          if (dataParam) {
            const tempData = JSON.parse(decodeURIComponent(dataParam));
            setPersona({
              id: "custom-input",
              name: "自定义",
              description: "",
              systemPrompt: tempData.prompt,
              voice: tempData.voice,
              icon: "✏️",
              isCustom: false,
            });
            setSelectedVoice(tempData.voice);
            setParseError(null);
            console.log("[TaskPage] Loaded temp persona");
          } else {
            setParseError("临时角色数据缺失");
          }
        } else {
          setParseError(`未知角色类型: ${personaType}`);
        }
      } catch (err) {
        console.error("[TaskPage] Failed to load persona:", err);
        setParseError(`加载角色失败: ${(err as Error).message}`);
      }
    }

    loadPersona();
  }, [searchParams]);

  // Fetch saved lesson plans when persona is loaded (for ACP and Plan-Execute mode custom personas)
  useEffect(() => {
    if (!persona || !persona.isCustom || (persona.agentMode !== 'actor-critic-planner' && persona.agentMode !== 'plan-execute')) {
      setSavedLessonPlans([]);
      return;
    }

    async function fetchSavedPlans() {
      setIsLoadingSavedPlans(true);
      try {
        const result = await getSavedLessonPlans({ personaId: persona!.id, limit: 20 });
        if (result.data?.lessonPlans) {
          setSavedLessonPlans(result.data.lessonPlans);
        }
      } catch (err) {
        console.error("[TaskPage] Failed to fetch saved lesson plans:", err);
      } finally {
        setIsLoadingSavedPlans(false);
      }
    }

    fetchSavedPlans();
  }, [persona]);

  // Auto-load lesson plan when navigated via lessonId
  useEffect(() => {
    if (!pendingLessonId || !persona) return;

    console.log("[TaskPage] Auto-loading lesson plan:", pendingLessonId);

    // Clear the pending state first to prevent re-triggering
    const lessonIdToLoad = pendingLessonId;
    setPendingLessonId(null);

    // Load the lesson plan data
    async function autoLoadLessonPlan() {
      setIsLoadingSelectedPlan(true);
      setSelectedSavedPlanId(lessonIdToLoad);
      setError(null);

      try {
        const result = await getSavedLessonPlan(lessonIdToLoad);
        if (result.error || !result.data?.lessonPlan) {
          throw new Error(result.message || "加载课程计划失败");
        }

        const plan = result.data.lessonPlan;

        // Set task content from saved plan
        setTaskContent(plan.task_content);

        // Detect plan type from plan_type field OR data structure
        const isPlanExecute = plan.plan_type === 'plan-execute' ||
          (plan.plan_data && 'summary' in plan.plan_data && 'tasks' in plan.plan_data && Array.isArray((plan.plan_data as PlanExecutePlanData).tasks));

        console.log("[TaskPage] Auto-load detected plan type:", isPlanExecute ? 'plan-execute' : 'acp');

        if (isPlanExecute) {
          // Clear ACP state first
          setEditableLessonPlan(null);
          setPreparedLessonPlan(null);
          setPreparedLessonSessionId(null);

          // Load Plan-Execute plan
          const peData = plan.plan_data as PlanExecutePlanData;
          const plannerOutput: PlannerOutput = {
            summary: peData.summary || '',
            tasks: (peData.tasks || []).map(t => ({
              instructions: t.instructions || '',
              content: t.content || '',
            })),
          };
          setPreparedPlannerOutput(plannerOutput);
          setPeMaxTaskTurns(plan.max_task_turns || 10);
          setPeSelectedLanguage(plan.user_language || 'system');

          if (plan.system_prompt) {
            setFinalSystemPrompt(plan.system_prompt);
          }

          setTaskBreakdown('PLAN_EXECUTE_TASKS');
          console.log("[TaskPage] Auto-loaded Plan-Execute plan");
        } else {
          // Clear Plan-Execute state first
          setPreparedPlannerOutput(null);

          // Load ACP plan
          const normalizedPlan = normalizeLessonPlan(plan.plan_data);
          const editablePlan: EditableLessonPlan = {
            live_api_context_summary: normalizedPlan.live_api_context_summary || '',
            steps: (normalizedPlan.steps || []).map((s, i) => ({
              id: `step-${i}-${Date.now()}`,
              topic: s.topic || '',
              instruction: s.instruction || '',
              success_condition: s.success_condition || '',
            })),
          };
          setEditableLessonPlan(editablePlan);
          setPreparedLessonPlan(normalizedPlan);
          setPreparedLessonSessionId('saved-plan');

          if (plan.system_prompt) {
            setFinalSystemPrompt(plan.system_prompt);
          }
          setUseDynamicSystemInstruction(plan.injection_mode === 'system_instruction');

          setTaskBreakdown('ACP_LESSON_PLAN');
          console.log("[TaskPage] Auto-loaded ACP lesson plan");
        }
      } catch (err) {
        console.error("[TaskPage] Failed to auto-load lesson plan:", err);
        setError((err as Error).message);
        setSelectedSavedPlanId(null);
      } finally {
        setIsLoadingSelectedPlan(false);
      }
    }

    autoLoadLessonPlan();
  }, [pendingLessonId, persona]);

  // Auto-scroll chat messages
  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [chatMessages, isChatting]);

  // Handle file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    const newFiles: UploadedFile[] = [];

    Array.from(files).forEach(file => {
      const isAudio = file.type.startsWith('audio/');
      const isImage = file.type.startsWith('image/');

      if (!isAudio && !isImage) {
        setError("只支持上传音频或图片文件");
        return;
      }

      const uploadedFile: UploadedFile = {
        id: `file-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        type: isAudio ? 'audio' : 'image',
      };

      // Create preview for images
      if (isImage) {
        uploadedFile.preview = URL.createObjectURL(file);
      }

      newFiles.push(uploadedFile);
    });

    setUploadedFiles(prev => [...prev, ...newFiles]);
    setError(null);

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Remove uploaded file
  const handleRemoveFile = (fileId: string) => {
    setUploadedFiles(prev => {
      const file = prev.find(f => f.id === fileId);
      if (file?.preview) {
        URL.revokeObjectURL(file.preview);
      }
      return prev.filter(f => f.id !== fileId);
    });
  };

  // Analyze task and generate task breakdown (or lesson plan for ACP mode)
  const handleAnalyze = async () => {
    if (!persona || !taskContent.trim()) {
      setError("请先输入任务内容");
      return;
    }

    setIsAnalyzing(true);
    setError(null);

    try {
      // For ACP mode: Call Planner to generate lesson plan and compose Actor prompt
      if (persona.agentMode === 'actor-critic-planner') {
        console.log("[Analyze] ACP mode - calling Planner...");

        // Type narrow to ACPAgentConfig
        const acpConfig = persona.agentConfig?.type === 'ACP_ARCHITECTURE' ? persona.agentConfig : null;
        const actorInstruction = acpConfig?.actor?.system_instruction;
        const plannerPrompt = acpConfig?.planner?.prompt;
        const plannerModel = acpConfig?.planner?.model;
        const criticPrompt = acpConfig?.critic?.prompt;

        const planResult = await createLessonPlan({
          personaPrompt: persona.systemPrompt,
          lessonContent: taskContent.trim(),
          actorInstruction: actorInstruction,
          plannerPrompt: plannerPrompt,
          plannerModel: plannerModel,
          criticPrompt: criticPrompt,
        });

        if (planResult.error) {
          throw new Error(planResult.message || planResult.error);
        }

        if (planResult.data) {
          const normalizedPlan = normalizeLessonPlan(planResult.data.lessonPlan);
          setPreparedLessonSessionId(planResult.data.sessionId);
          setPreparedLessonPlan(normalizedPlan);
          setFinalSystemPrompt(planResult.data.systemPrompt);

          const editablePlan: EditableLessonPlan = {
            live_api_context_summary: normalizedPlan.live_api_context_summary || '',
            steps: (normalizedPlan.steps || []).map((s, i) => ({
              id: `step-${i}-${Date.now()}`,
              topic: s.topic || '',
              instruction: s.instruction || '',
              success_condition: s.success_condition || '',
            })),
          };
          setEditableLessonPlan(editablePlan);
          setTaskBreakdown('ACP_LESSON_PLAN');

          console.log("[Analyze] Lesson plan created:", planResult.data.sessionId);
        }
      } else if (persona.agentMode === 'plan-execute') {
        // Plan-Execute mode: Call Planner to generate task list
        console.log("[Analyze] Plan-Execute mode - calling Planner...");

        // Type narrow to PlanExecuteAgentConfig
        const peConfig = persona.agentConfig?.type === 'PLAN_EXECUTE' ? persona.agentConfig : null;
        const plannerPrompt = peConfig?.planner?.prompt;
        const plannerModel = peConfig?.planner?.model || 'gemini-3-pro-preview';

        if (!plannerPrompt) {
          throw new Error("Planner prompt not configured for this persona");
        }

        // Prepare user material content
        let userMaterial = taskContent.trim();

        // Check if YouTube source mode is enabled
        const youtubeSourceEnabled = (peConfig as PlanExecuteAgentConfig & { youtubeSource?: boolean })?.youtubeSource;

        if (youtubeSourceEnabled) {
          console.log("[Analyze] YouTube source mode enabled, checking for video URL...");
          const videoId = parseVideoId(taskContent.trim());

          if (videoId) {
            console.log("[Analyze] YouTube video ID detected:", videoId);
            try {
              const videoResult = await getYouTubeVideo(videoId);
              if (videoResult.data?.video) {
                console.log("[Analyze] YouTube video info fetched:", videoResult.data.video.title);
                userMaterial = formatVideoContext(videoResult.data.video);
              } else if (videoResult.error) {
                console.error("[Analyze] Failed to fetch YouTube video:", videoResult.error);
                throw new Error(`无法获取 YouTube 视频信息: ${videoResult.error}`);
              }
            } catch (err) {
              console.error("[Analyze] Error fetching YouTube video:", err);
              throw err;
            }
          } else {
            console.warn("[Analyze] YouTube source mode enabled but input is not a valid YouTube URL");
            throw new Error("YouTube 素材源模式已启用，但输入不是有效的 YouTube 链接");
          }
        }

        // Replace {{USER_RAW_MATERIAL}} placeholder with prepared content
        const finalPrompt = plannerPrompt.replace('{{USER_RAW_MATERIAL}}', userMaterial);

        const planResult = await generateLLMResponse({
          model: plannerModel,
          prompt: finalPrompt,
        });

        if (planResult.error) {
          throw new Error(planResult.message || planResult.error);
        }

        if (planResult.data?.response) {
          // Parse the JSON response from Planner
          let plannerOutput: PlannerOutput;
          try {
            // Try to extract JSON from the response (may be wrapped in markdown code blocks)
            let jsonStr = planResult.data.response;
            const jsonMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
            if (jsonMatch) {
              jsonStr = jsonMatch[1].trim();
            }
            plannerOutput = JSON.parse(jsonStr);
          } catch (parseErr) {
            console.error("[Analyze] Failed to parse Planner JSON:", parseErr);
            throw new Error("Planner 输出格式错误，请检查 Planner Prompt 是否正确要求输出 JSON");
          }

          // Validate required fields
          if (!plannerOutput.summary || !plannerOutput.tasks || !Array.isArray(plannerOutput.tasks)) {
            throw new Error("Planner 输出缺少必要字段 (summary 或 tasks)");
          }

          setPreparedPlannerOutput(plannerOutput);
          setTaskBreakdown('PLAN_EXECUTE_TASKS');

          // Initialize max task turns from persona config
          const maxTurns = peConfig?.max_task_turns || 10;
          setPeMaxTaskTurns(maxTurns);

          console.log("[Analyze] Plan-Execute tasks generated:", plannerOutput.tasks.length);
        }
      } else {
        // Default mode: Use refinePrompt for task analysis
        const result = await refinePrompt({
          personaPrompt: persona.systemPrompt,
          task: taskContent.trim(),
          useLLM: true,
        });

        if (result.error) {
          throw new Error(result.message || result.error);
        }

        if (result.data) {
          const breakdown = result.data.taskBreakdown || taskContent.trim();
          setTaskBreakdown(breakdown);
          setFinalSystemPrompt(result.data.systemPrompt);
          setChatMessages([
            {
              role: 'assistant',
              content: `根据你的任务，我分析出以下对话要点：\n\n${breakdown}\n\n如果需要调整，请告诉我你想修改的内容。`,
            },
          ]);
        }
      }
    } catch (err) {
      console.error("Analysis failed:", err);
      setError((err as Error).message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Send chat message to refine task breakdown further
  const handleChatSend = async () => {
    if (!chatInput.trim() || !taskBreakdown || !persona) return;

    const userMessage = chatInput.trim();
    setChatInput("");
    setChatMessages((prev) => [...prev, { role: 'user', content: userMessage }]);
    setIsChatting(true);

    try {
      const refinementRequest = `你是一个任务分析专家。用户正在准备与AI角色进行语音对话。

AI角色设定：
${persona.systemPrompt}

当前的任务拆解是：
${taskBreakdown}

用户希望进行以下调整：
${userMessage}

请根据用户的反馈，修改任务拆解。直接输出修改后的任务拆解内容，不要添加任何解释或前缀。`;

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || "https://api.dolphone.us"}/api/ai/chat`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: [{ role: "user", content: refinementRequest }],
            responseLanguage: "Chinese",
          }),
        }
      );

      if (!response.ok) {
        throw new Error("Failed to refine task");
      }

      const data = await response.json();
      const refinedBreakdown = data.content || data.message;

      if (refinedBreakdown) {
        setTaskBreakdown(refinedBreakdown);
        setFinalSystemPrompt(`${persona.systemPrompt.trim()}\n\n【本次对话任务】\n${refinedBreakdown}`);
        setChatMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: `已根据你的要求修改：\n\n${refinedBreakdown}\n\n还需要其他调整吗？`,
          },
        ]);
      }
    } catch (err) {
      console.error("Chat refinement failed:", err);
      setChatMessages((prev) => [
        ...prev,
        { role: 'assistant', content: "抱歉，修改失败了。请重试或直接开始对话。" },
      ]);
    } finally {
      setIsChatting(false);
    }
  };

  // Reset analysis to edit task
  const handleResetAnalysis = () => {
    setTaskBreakdown(null);
    setFinalSystemPrompt(null);
    setChatMessages([]);
    setPreparedLessonSessionId(null);
    setPreparedLessonPlan(null);
    setEditableLessonPlan(null);
    setUseDynamicSystemInstruction(false);
    // Reset Plan-Execute state
    setPreparedPlannerOutput(null);
    setPeSelectedLanguage('system');
    setPeMaxTaskTurns(10);
    // Reset Live API settings to persona defaults
    setPeEnableAffectiveDialog(persona?.enableAffectiveDialog || false);
    setPeEnableProactiveAudio(persona?.enableProactiveAudio || false);
    // Reset save state
    setShowSaveForm(false);
    setSaveTitle("");
    setSaveDescription("");
    setSaveCoverImage(null);
    setSaveCoverImagePreview(null);
    setSaveSuccess(false);
    // Reset selected saved plan
    setSelectedSavedPlanId(null);
  };

  // Handle selecting a saved lesson plan (supports both ACP and Plan-Execute)
  const handleSelectSavedPlan = async (planId: string) => {
    if (isLoadingSelectedPlan) return;

    setSelectedSavedPlanId(planId);
    setIsLoadingSelectedPlan(true);
    setError(null);

    try {
      const result = await getSavedLessonPlan(planId);
      if (result.error || !result.data?.lessonPlan) {
        throw new Error(result.message || "加载课程计划失败");
      }

      const plan = result.data.lessonPlan;

      // Set task content from saved plan
      setTaskContent(plan.task_content);

      // Detect plan type from plan_type field OR data structure
      // Plan-Execute: has summary and tasks array
      // ACP: has live_api_context_summary and steps array
      const isPlanExecute = plan.plan_type === 'plan-execute' ||
        (plan.plan_data && 'summary' in plan.plan_data && 'tasks' in plan.plan_data && Array.isArray((plan.plan_data as PlanExecutePlanData).tasks));

      console.log("[TaskPage] Detected plan type:", isPlanExecute ? 'plan-execute' : 'acp', "plan_type field:", plan.plan_type);

      // Check if this is a Plan-Execute plan
      if (isPlanExecute) {
        // Clear ACP state first to avoid showing both sections
        setEditableLessonPlan(null);
        setPreparedLessonPlan(null);
        setPreparedLessonSessionId(null);

        // Load Plan-Execute plan
        const peData = plan.plan_data as PlanExecutePlanData;

        // Set the planner output
        const plannerOutput: PlannerOutput = {
          summary: peData.summary || '',
          tasks: (peData.tasks || []).map(t => ({
            instructions: t.instructions || '',
            content: t.content || '',
          })),
        };
        setPreparedPlannerOutput(plannerOutput);

        // Set Plan-Execute settings from saved plan (with defaults)
        setPeMaxTaskTurns(plan.max_task_turns || 10);
        setPeSelectedLanguage(plan.user_language || 'system');

        // Set system prompt if available
        if (plan.system_prompt) {
          setFinalSystemPrompt(plan.system_prompt);
        }

        // Mark as analyzed for Plan-Execute
        setTaskBreakdown('PLAN_EXECUTE_TASKS');

        console.log("[TaskPage] Loaded saved Plan-Execute plan:", planId);
      } else {
        // Clear Plan-Execute state first to avoid showing both sections
        setPreparedPlannerOutput(null);

        // Load ACP plan (default behavior)
        const normalizedPlan = normalizeLessonPlan(plan.plan_data);

        // Set the lesson plan data (normalized to keep success_condition)
        const editablePlan: EditableLessonPlan = {
          live_api_context_summary: normalizedPlan.live_api_context_summary || '',
          steps: (normalizedPlan.steps || []).map((s, i) => ({
            id: `step-${i}-${Date.now()}`,
            topic: s.topic || '',
            instruction: s.instruction || '',
            success_condition: s.success_condition || '',
          })),
        };
        setEditableLessonPlan(editablePlan);
        setPreparedLessonPlan(normalizedPlan);

        // No need to initialize backend KV - all state is maintained on frontend
        // Just mark that we have a prepared lesson plan
        setPreparedLessonSessionId('saved-plan');  // Marker to skip planner call
        console.log("[TaskPage] Loaded saved lesson plan (frontend-only state)");

        // Set system prompt and injection mode
        if (plan.system_prompt) {
          setFinalSystemPrompt(plan.system_prompt);
        }
        setUseDynamicSystemInstruction(plan.injection_mode === 'system_instruction');

        // Mark as analyzed
        setTaskBreakdown('ACP_LESSON_PLAN');

        console.log("[TaskPage] Loaded saved ACP lesson plan:", planId);
      }
    } catch (err) {
      console.error("[TaskPage] Failed to load saved lesson plan:", err);
      setError((err as Error).message);
      setSelectedSavedPlanId(null);
    } finally {
      setIsLoadingSelectedPlan(false);
    }
  };

  // Handle cover image selection
  const handleCoverImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        setError("请选择图片文件");
        return;
      }
      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        setError("图片大小不能超过 5MB");
        return;
      }
      setSaveCoverImage(file);
      // Create preview URL
      const previewUrl = URL.createObjectURL(file);
      setSaveCoverImagePreview(previewUrl);
    }
  };

  // Remove cover image
  const handleRemoveCoverImage = () => {
    setSaveCoverImage(null);
    if (saveCoverImagePreview) {
      URL.revokeObjectURL(saveCoverImagePreview);
      setSaveCoverImagePreview(null);
    }
    if (coverImageInputRef.current) {
      coverImageInputRef.current.value = '';
    }
  };

  // Save lesson plan to database
  const handleSaveLessonPlan = async () => {
    if (!persona || !editableLessonPlan || !saveTitle.trim()) {
      setError("请填写标题");
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      // Upload cover image first if selected
      let imageUrl: string | undefined;
      if (saveCoverImage) {
        setIsUploadingImage(true);
        const uploadResult = await uploadImage(saveCoverImage, 'lesson-plan');
        setIsUploadingImage(false);

        if (uploadResult.error) {
          throw new Error(uploadResult.message || uploadResult.error);
        }
        imageUrl = uploadResult.data?.imageUrl;
      }

      const planData = {
        live_api_context_summary: editableLessonPlan.live_api_context_summary,
        steps: editableLessonPlan.steps.map((s, i) => ({
          id: i,
          topic: s.topic,
          instruction: s.instruction,
          success_condition: s.success_condition,
        })),
      };

      // Narrow agentConfig to ACPAgentConfig for saved lesson plans
      const acpAgentConfig = persona.agentConfig?.type === 'ACP_ARCHITECTURE' ? persona.agentConfig : null;
      const result = await createSavedLessonPlan({
        personaId: persona.isCustom ? persona.id : undefined,
        personaName: persona.name,
        taskContent: taskContent.trim(),
        title: saveTitle.trim(),
        description: saveDescription.trim() || undefined,
        imageUrl,
        planData,
        systemPrompt: finalSystemPrompt || undefined,
        injectionMode: useDynamicSystemInstruction ? 'system_instruction' : 'client_content',
        agentConfig: acpAgentConfig,
      });

      if (result.error) {
        throw new Error(result.message || result.error);
      }

      setSaveSuccess(true);
      setShowSaveForm(false);
      // Clean up preview URL
      if (saveCoverImagePreview) {
        URL.revokeObjectURL(saveCoverImagePreview);
      }
      console.log("[Save] Lesson plan saved:", result.data?.lessonPlan.id);

      // Refresh saved lesson plans list
      if (persona?.isCustom) {
        const refreshResult = await getSavedLessonPlans({ personaId: persona.id, limit: 20 });
        if (refreshResult.data?.lessonPlans) {
          setSavedLessonPlans(refreshResult.data.lessonPlans);
        }
      }
    } catch (err) {
      console.error("[Save] Failed to save lesson plan:", err);
      setError((err as Error).message);
    } finally {
      setIsSaving(false);
      setIsUploadingImage(false);
    }
  };

  // Save Plan-Execute task plan to database
  const handleSavePlanExecutePlan = async () => {
    if (!persona || !preparedPlannerOutput || !saveTitle.trim()) {
      setError("请填写标题");
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      // Upload cover image first if selected
      let imageUrl: string | undefined;
      if (saveCoverImage) {
        setIsUploadingImage(true);
        const uploadResult = await uploadImage(saveCoverImage, 'lesson-plan');
        setIsUploadingImage(false);

        if (uploadResult.error) {
          throw new Error(uploadResult.message || uploadResult.error);
        }
        imageUrl = uploadResult.data?.imageUrl;
      }

      const planData: PlanExecutePlanData = {
        summary: preparedPlannerOutput.summary,
        tasks: preparedPlannerOutput.tasks.map(t => ({
          instructions: t.instructions,
          content: t.content,
        })),
      };

      // Get the effective language and max turns for saving
      const effectiveLanguage = peSelectedLanguage === 'system' ? systemLocale : peSelectedLanguage;

      // Narrow agentConfig to PlanExecuteAgentConfig for saved lesson plans
      const peAgentConfig = persona.agentConfig?.type === 'PLAN_EXECUTE' ? persona.agentConfig : null;
      const result = await createSavedLessonPlan({
        personaId: persona.isCustom ? persona.id : undefined,
        personaName: persona.name,
        taskContent: taskContent.trim(),
        title: saveTitle.trim(),
        description: saveDescription.trim() || undefined,
        imageUrl,
        planData,
        planType: 'plan-execute',
        agentConfig: peAgentConfig,
        maxTaskTurns: peMaxTaskTurns,
        userLanguage: effectiveLanguage,
      });

      if (result.error) {
        throw new Error(result.message || result.error);
      }

      setSaveSuccess(true);
      setShowSaveForm(false);
      // Clean up preview URL
      if (saveCoverImagePreview) {
        URL.revokeObjectURL(saveCoverImagePreview);
      }
      console.log("[Save] Plan-Execute plan saved:", result.data?.lessonPlan.id);

      // Refresh saved lesson plans list
      if (persona?.isCustom) {
        const refreshResult = await getSavedLessonPlans({ personaId: persona.id, limit: 20 });
        if (refreshResult.data?.lessonPlans) {
          setSavedLessonPlans(refreshResult.data.lessonPlans);
        }
      }
    } catch (err) {
      console.error("[Save] Failed to save Plan-Execute plan:", err);
      setError((err as Error).message);
    } finally {
      setIsSaving(false);
      setIsUploadingImage(false);
    }
  };

  // Sync editable lesson plan back to preparedLessonPlan
  const syncLessonPlan = (updatedPlan: EditableLessonPlan) => {
    setEditableLessonPlan(updatedPlan);
    const syncedPlan = {
      live_api_context_summary: updatedPlan.live_api_context_summary,
      steps: updatedPlan.steps.map((s, i) => ({
        id: i,
        topic: s.topic,
        instruction: s.instruction,
        success_condition: s.success_condition,
      })),
    };
    setPreparedLessonPlan(syncedPlan);
  };

  const handleUpdateSummary = (value: string) => {
    if (!editableLessonPlan) return;
    syncLessonPlan({ ...editableLessonPlan, live_api_context_summary: value });
  };

  const handleUpdateStep = (stepId: string, field: 'topic' | 'instruction' | 'success_condition', value: string) => {
    if (!editableLessonPlan) return;
    const updatedSteps = editableLessonPlan.steps.map((step) =>
      step.id === stepId ? { ...step, [field]: value } : step
    );
    syncLessonPlan({ ...editableLessonPlan, steps: updatedSteps });
  };

  const handleAddStep = (afterIndex: number) => {
    if (!editableLessonPlan) return;
    const newStep: EditableStep = {
      id: `step-new-${Date.now()}`,
      topic: '',
      instruction: '',
      success_condition: '',
    };
    const newSteps = [...editableLessonPlan.steps];
    newSteps.splice(afterIndex + 1, 0, newStep);
    syncLessonPlan({ ...editableLessonPlan, steps: newSteps });
  };

  const handleRemoveStep = (stepId: string) => {
    if (!editableLessonPlan || editableLessonPlan.steps.length <= 1) return;
    const updatedSteps = editableLessonPlan.steps.filter((s) => s.id !== stepId);
    syncLessonPlan({ ...editableLessonPlan, steps: updatedSteps });
  };

  const handleStart = async () => {
    if (!persona) {
      setError("请先选择一个角色");
      return;
    }

    if (!taskContent.trim()) {
      setError("请输入本次对话任务");
      return;
    }

    // Plan-Execute mode requires analysis to be run first
    if (persona.agentMode === 'plan-execute' && !preparedPlannerOutput) {
      setError("请先点击「分析任务」生成任务计划");
      return;
    }

    setIsStarting(true);
    setError(null);

    // Check token balance before starting conversation (skip if user has own API key)
    if (!hasOwnApiKey) {
      try {
        const tokenCheck = await checkTokenBalance();
        if (tokenCheck.error) {
          setError("无法检查余额，请稍后重试");
          setIsStarting(false);
          return;
        }
        if (tokenCheck.data && !tokenCheck.data.canStartConversation) {
          setError(`余额不足，当前余额 ${tokenCheck.data.balance} tokens，最少需要 ${tokenCheck.data.minRequired} tokens`);
          setIsStarting(false);
          return;
        }
      } catch (e) {
        console.error("Token balance check failed:", e);
        setError("无法检查余额，请稍后重试");
        setIsStarting(false);
        return;
      }
    }

    try {
      let promptToUse = persona.systemPrompt;

      if (finalSystemPrompt) {
        promptToUse = finalSystemPrompt;
      } else if (taskContent.trim()) {
        setIsRefining(true);
        const refineResult = await refinePrompt({
          personaPrompt: persona.systemPrompt,
          task: taskContent.trim(),
          useLLM: false,
        });

        if (refineResult.error) {
          console.error("Prompt refinement failed:", refineResult.error);
          promptToUse = `${persona.systemPrompt}\n\n【本次对话任务】\n${taskContent.trim()}`;
        } else if (refineResult.data) {
          promptToUse = refineResult.data.systemPrompt;
        }
        setIsRefining(false);
      }

      const personaId = persona.id;
      const personaName = persona.name;

      let lessonSessionId: string | undefined;
      let lessonPlan: unknown | undefined;

      if (persona.agentMode === 'actor-critic-planner' && taskContent.trim()) {
        // Type narrow to ACPAgentConfig for ACP mode
        const acpConfig = persona.agentConfig?.type === 'ACP_ARCHITECTURE' ? persona.agentConfig : null;

        if (preparedLessonSessionId && preparedLessonPlan) {
          console.log("[Start] Using pre-generated lesson plan:", preparedLessonSessionId);
        lessonSessionId = preparedLessonSessionId;
        lessonPlan = normalizeLessonPlan(preparedLessonPlan);
        } else {
          console.log("[Start] Actor-Critic-Planner mode - creating lesson plan...");

          const actorInstruction = acpConfig?.actor?.system_instruction;
          const plannerPrompt = acpConfig?.planner?.prompt;
          const plannerModel = acpConfig?.planner?.model;
          const criticPrompt = acpConfig?.critic?.prompt;

          const planResult = await createLessonPlan({
            personaPrompt: persona.systemPrompt,
            lessonContent: taskContent.trim(),
            actorInstruction: actorInstruction,
            plannerPrompt: plannerPrompt,
            plannerModel: plannerModel,
            criticPrompt: criticPrompt,
          });

          if (planResult.error) {
            console.error("Failed to create lesson plan:", planResult.error);
          } else if (planResult.data) {
            const normalizedPlan = normalizeLessonPlan(planResult.data.lessonPlan);
            lessonSessionId = planResult.data.sessionId;
            lessonPlan = normalizedPlan;
            promptToUse = planResult.data.systemPrompt;
            console.log("[Start] Lesson plan created:", lessonSessionId);
          }
        }
      }

      // Plan-Execute mode: process systemPrompt BEFORE creating meeting
      let planExecuteSessionId: string | undefined;
      if (persona.agentMode === 'plan-execute' && preparedPlannerOutput) {
        const peConfig = persona.agentConfig?.type === 'PLAN_EXECUTE' ? persona.agentConfig : null;
        // Use executor instruction from config, fallback to persona's systemPrompt
        const executorInstruction = peConfig?.executor?.system_instruction || persona.systemPrompt || '';

        // Determine the actual language to use
        const effectiveLanguage = peSelectedLanguage === 'system' ? systemLocale : peSelectedLanguage;
        const languageLabel = localeNames[effectiveLanguage as Locale] || effectiveLanguage;

        // Replace placeholders in executor instruction
        promptToUse = executorInstruction
          .replace('{{PLANNER_GENERATED_SUMMARY}}', preparedPlannerOutput.summary)
          .replace(/\{\{USER_LANGUAGE\}\}/g, languageLabel);

        planExecuteSessionId = `pe-${Date.now()}`;
        console.log("[Start] Plan-Execute mode - prepared systemPrompt with language:", effectiveLanguage);
        console.log("[Start] Plan-Execute mode - executorInstruction source:", peConfig?.executor?.system_instruction ? 'agentConfig' : 'persona.systemPrompt');
      }

      const result = await createMeeting({
        title: taskContent.trim() ? `${personaName} - ${taskContent.slice(0, 30)}` : `${personaName} 对话`,
        personaId,
        personaName,
        systemPrompt: promptToUse,
        voice: selectedVoice,
      });

      if (result.error || !result.data) {
        throw new Error(result.message || result.error || "创建会议失败");
      }

      // Minimal config for URL - live page will fetch persona details from API
      const config: Record<string, unknown> = {
        personaId,
        meetingId: result.data.meeting.id,
        voice: selectedVoice,
        personaName,
        responseModality: 'AUDIO',
      };

      // ACP mode: store all session data in sessionStorage and pass lessonSessionId
      if (lessonSessionId && lessonPlan) {
        config.lessonSessionId = lessonSessionId;
        config.dynamicSystemInstruction = useDynamicSystemInstruction;

        // Store all ACP session data in sessionStorage (too large for URL)
        // Include Live API advanced settings to avoid needing persona API fetch in live page
        // Prompts are stored as templates with placeholders - frontend will process them before API calls
        // Note: use persona.agentConfig (camelCase), not persona.agent_config
        const acpConfig = persona.agentConfig?.type === 'ACP_ARCHITECTURE' ? persona.agentConfig : null;
        const acpSessionData = {
          lessonPlan,
          systemPrompt: promptToUse,  // The composed system prompt for Live API
          baseSystemPrompt: persona.systemPrompt,  // Base template for dynamic mode
          enableAffectiveDialog: peEnableAffectiveDialog,  // Live API advanced setting (user override)
          enableProactiveAudio: peEnableProactiveAudio,    // Live API advanced setting (user override)
          criticModel: acpConfig?.critic?.model,      // Critic model from agent_config
          criticPromptTemplate: acpConfig?.critic?.prompt,  // Critic prompt template (with placeholders)
        };
        sessionStorage.setItem(`acpSession_${lessonSessionId}`, JSON.stringify(acpSessionData));
        console.log("[TaskPage] Stored ACP session data in sessionStorage:", lessonSessionId,
          "criticModel:", acpConfig?.critic?.model,
          "criticPromptTemplate:", acpConfig?.critic?.prompt ? 'present' : 'missing');
      }

      // Plan-Execute mode: store planner output in sessionStorage
      if (persona.agentMode === 'plan-execute' && preparedPlannerOutput && planExecuteSessionId) {
        const effectiveLanguage = peSelectedLanguage === 'system' ? systemLocale : peSelectedLanguage;

        config.planExecuteSessionId = planExecuteSessionId;
        config.agentMode = 'plan-execute';

        // Store Plan-Execute session data in sessionStorage
        const peSessionData = {
          plannerOutput: preparedPlannerOutput,
          systemPrompt: promptToUse,  // Already processed above
          maxTaskTurns: peMaxTaskTurns,
          userLanguage: effectiveLanguage,
          enableAffectiveDialog: peEnableAffectiveDialog,  // User override
          enableProactiveAudio: peEnableProactiveAudio,    // User override
        };
        sessionStorage.setItem(`peSession_${planExecuteSessionId}`, JSON.stringify(peSessionData));
        console.log("[TaskPage] Stored Plan-Execute session data:", planExecuteSessionId,
          "tasks:", preparedPlannerOutput.tasks.length,
          "maxTaskTurns:", peMaxTaskTurns,
          "language:", effectiveLanguage);
      }

      // Check if YouTube source mode is enabled (Plan-Execute mode)
      const isYouTubeSource = persona.agentMode === 'plan-execute' &&
        persona.agentConfig?.type === 'PLAN_EXECUTE' &&
        (persona.agentConfig as { youtubeSource?: boolean }).youtubeSource === true;

      // For Plan-Execute YouTube source mode:
      // Video info was already fetched during "分析任务" phase
      // Now we just need to pass videoId to the conversation page
      if (isYouTubeSource) {
        console.log('[TaskPage] Plan-Execute YouTube source mode detected');

        // Parse video ID from user input
        const videoId = parseVideoId(taskContent.trim());
        if (!videoId) {
          throw new Error('无法从输入中识别 YouTube 视频 ID。请输入有效的 YouTube 链接或视频 ID。');
        }
        console.log('[TaskPage] Parsed video ID:', videoId);

        // Add video ID to config for YouTube conversation page
        config.videoId = videoId;
        config.systemPrompt = promptToUse;
      }

      // Store config in sessionStorage to keep URL short
      const sessionId = `cs_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      sessionStorage.setItem(`convSession_${sessionId}`, JSON.stringify(config));
      console.log("[TaskPage] Stored config in sessionStorage:", sessionId);

      if (isYouTubeSource) {
        router.push(`/conversation/youtube?s=${sessionId}`);
      } else {
        router.push(`/conversation/live?s=${sessionId}`);
      }
    } catch (err) {
      console.error("[Start] Error creating meeting:", err);
      setError((err as Error).message);
      setIsStarting(false);
      setIsRefining(false);
    }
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
            前往登录
          </Link>
        </div>
      </div>
    );
  }

  if (!persona) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center max-w-md px-4">
          {parseError ? (
            <div className="bg-white rounded-2xl p-6 shadow-lg border border-slate-200">
              <div className="text-red-500 text-lg mb-2">加载失败</div>
              <div className="text-slate-500 text-sm mb-4">{parseError}</div>
              <Link
                href="/conversation/start"
                className="inline-block px-6 py-2 bg-sky-500 text-white rounded-full font-medium hover:bg-sky-600 transition-colors"
              >
                返回选择角色
              </Link>
            </div>
          ) : (
            <div className="text-slate-600">
              <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              加载角色信息...
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1">
      <header className="p-4 flex items-center justify-between bg-white border-b border-slate-200">
        <Link
          href="/conversation/start"
          className="text-slate-600 hover:text-slate-800 transition-colors flex items-center gap-1"
        >
          <ArrowLeft className="w-4 h-4" />
          返回选择
        </Link>
        <h1 className="text-slate-800 font-semibold">设置任务</h1>
        <div className="w-20" />
      </header>

      <div className={`px-4 py-8 ${savedLessonPlans.length > 0 ? 'max-w-5xl mx-auto flex gap-6' : 'max-w-2xl mx-auto'}`}>
        {/* Main Content */}
        <div className={savedLessonPlans.length > 0 ? 'flex-1' : ''}>
        {/* Selected Persona */}
        <div className="bg-white rounded-xl p-4 mb-6 border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="text-3xl">{persona.icon}</span>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-slate-800">{persona.name}</h3>
                {persona.agentMode && persona.agentMode !== 'default' && (
                  <span className="px-2 py-0.5 text-xs bg-sky-100 text-sky-700 rounded-full">
                    {persona.agentMode}
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-500">{persona.description || "自定义角色"}</p>
            </div>
          </div>
          {persona.agentMode === 'actor-critic-planner' && (
            <div className="mt-3 p-2 bg-sky-50 rounded-lg border border-sky-100">
              <p className="text-xs text-sky-700">
                此角色使用 Actor-Critic-Planner 模式：AI 将根据任务生成课程计划，并在对话中引导学习进度
              </p>
            </div>
          )}
        </div>

        {/* Task Input - Show only if not analyzed yet */}
        {!taskBreakdown && (
          <div className="mb-6">
            <label className="block text-slate-700 text-sm font-medium mb-2">
              本次对话任务 <span className="text-red-500">*</span>
            </label>
            <textarea
              value={taskContent}
              onChange={(e) => setTaskContent(e.target.value)}
              placeholder="例如：今天我想练习英语面试，职位是软件工程师..."
              rows={4}
              className="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
            />
            <p className="mt-2 text-slate-500 text-xs">
              描述你本次对话的具体目标，点击"分析"让 AI 优化提示词
            </p>

            {/* File Upload Section */}
            <div className="mt-4">
              <div className="flex items-center justify-between mb-2">
                <label className="block text-slate-700 text-sm font-medium">
                  上传文件 <span className="text-slate-400 font-normal">(可选)</span>
                </label>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-sky-600 hover:text-sky-700 text-sm flex items-center gap-1"
                >
                  <Upload className="w-4 h-4" />
                  添加文件
                </button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,image/*"
                multiple
                onChange={handleFileUpload}
                className="hidden"
              />

              {uploadedFiles.length > 0 && (
                <div className="space-y-2 mt-2">
                  {uploadedFiles.map(file => (
                    <div
                      key={file.id}
                      className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200"
                    >
                      {file.type === 'audio' ? (
                        <FileAudio className="w-8 h-8 text-sky-500" />
                      ) : file.preview ? (
                        <img
                          src={file.preview}
                          alt={file.file.name}
                          className="w-8 h-8 object-cover rounded"
                        />
                      ) : (
                        <ImageIcon className="w-8 h-8 text-sky-500" />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-slate-700 truncate">{file.file.name}</p>
                        <p className="text-xs text-slate-400">
                          {(file.file.size / 1024 / 1024).toFixed(2)} MB
                        </p>
                      </div>
                      <button
                        onClick={() => handleRemoveFile(file.id)}
                        className="p-1 text-slate-400 hover:text-red-500 transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {uploadedFiles.length === 0 && (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center cursor-pointer hover:border-sky-300 hover:bg-sky-50/50 transition-colors"
                >
                  <Upload className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm text-slate-500">点击或拖拽上传音频/图片</p>
                  <p className="text-xs text-slate-400 mt-1">支持 MP3、WAV、JPG、PNG 等格式</p>
                </div>
              )}
            </div>

            {taskContent.trim() && (
              <button
                onClick={handleAnalyze}
                disabled={isAnalyzing}
                className="mt-4 w-full py-3 bg-sky-100 hover:bg-sky-200 border border-sky-200 rounded-xl text-sky-700 font-medium flex items-center justify-center gap-2 transition-all disabled:opacity-50"
              >
                {isAnalyzing ? (
                  <>
                    <div className="w-4 h-4 border-2 border-sky-700 border-t-transparent rounded-full animate-spin" />
                    正在分析...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    分析任务
                  </>
                )}
              </button>
            )}
          </div>
        )}

        {/* Lesson Plan Editor - Show for ACP mode after analysis */}
        {taskBreakdown && editableLessonPlan && (
          <div className="mb-6">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <label className="block text-slate-700 text-sm font-medium">
                  课程计划
                </label>
                {selectedSavedPlanId && (
                  <span className="px-2 py-0.5 text-xs bg-green-100 text-green-700 rounded-full flex items-center gap-1">
                    <BookOpen className="w-3 h-3" />
                    已加载教案
                  </span>
                )}
              </div>
              <button
                onClick={handleResetAnalysis}
                className="text-slate-500 hover:text-slate-700 text-xs flex items-center gap-1"
              >
                <X className="w-3 h-3" />
                重新生成
              </button>
            </div>

            {/* Context Summary */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 mb-4 shadow-sm">
              <label className="block text-slate-500 text-xs mb-2">
                Live API 上下文摘要
              </label>
              <textarea
                value={editableLessonPlan.live_api_context_summary}
                onChange={(e) => handleUpdateSummary(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 text-sm placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-500 resize-none"
                placeholder="上下文摘要..."
              />
            </div>

            {/* Steps Editor */}
            <div className="space-y-3">
              <label className="block text-slate-500 text-xs">
                课程步骤 ({editableLessonPlan.steps.length} 步)
              </label>
              {editableLessonPlan.steps.map((step, idx) => (
                <div
                  key={step.id}
                  className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm"
                >
                  <div className="flex items-center gap-2 mb-3">
                    <div className="flex items-center gap-1 text-slate-400">
                      <GripVertical className="w-4 h-4" />
                      <span className="text-xs font-medium">#{idx + 1}</span>
                    </div>
                    <input
                      type="text"
                      value={step.topic}
                      onChange={(e) => handleUpdateStep(step.id, 'topic', e.target.value)}
                      className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 text-sm font-medium placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-500"
                      placeholder="步骤主题..."
                    />
                    <button
                      onClick={() => handleRemoveStep(step.id)}
                      disabled={editableLessonPlan.steps.length <= 1}
                      className="p-1.5 text-slate-400 hover:text-red-500 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      title="删除步骤"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <textarea
                    value={step.instruction}
                    onChange={(e) => handleUpdateStep(step.id, 'instruction', e.target.value)}
                    rows={3}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-600 text-xs placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-500 resize-none"
                    placeholder="步骤指令..."
                  />

                  <div className="mt-3">
                    <label className="block text-slate-500 text-[11px] mb-1">
                      成功判据（Success Condition）
                    </label>
                    <textarea
                      value={step.success_condition}
                      onChange={(e) => handleUpdateStep(step.id, 'success_condition', e.target.value)}
                      rows={2}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-600 text-xs placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-500 resize-none"
                      placeholder="写明本步骤达成的标准，供 Critic 校验"
                    />
                  </div>

                  {idx < editableLessonPlan.steps.length - 1 && (
                    <div className="flex justify-center mt-3 -mb-6 relative z-10">
                      <button
                        onClick={() => handleAddStep(idx)}
                        className="px-3 py-1 bg-sky-100 hover:bg-sky-200 border border-sky-200 rounded-full text-sky-700 text-xs flex items-center gap-1 transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                        插入步骤
                      </button>
                    </div>
                  )}
                </div>
              ))}

              <button
                onClick={() => handleAddStep(editableLessonPlan.steps.length - 1)}
                className="w-full py-2 bg-white hover:bg-slate-50 border border-dashed border-slate-300 rounded-xl text-slate-500 hover:text-slate-700 text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Plus className="w-4 h-4" />
                添加步骤
              </button>
            </div>

            {/* Dynamic System Instruction Mode Toggle */}
            <div className="mt-4 p-4 bg-white rounded-xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <label className="block text-slate-700 text-sm font-medium">
                    动态系统提示词模式
                  </label>
                  <p className="text-xs text-slate-500 mt-1">
                    启用后，每次步骤切换时会重连 Live API 并更新系统提示词，而不是通过 clientContent 注入指令
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setUseDynamicSystemInstruction(!useDynamicSystemInstruction)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    useDynamicSystemInstruction ? 'bg-sky-500' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      useDynamicSystemInstruction ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              {useDynamicSystemInstruction && (
                <div className="mt-3 p-2 bg-amber-50 rounded-lg border border-amber-100">
                  <p className="text-xs text-amber-700">
                    ⚠️ 此模式需要 Actor 的系统提示词中包含 <code className="bg-amber-100 px-1 rounded">{'{{PLANNER_GENERATED_SUMMARY}}'}</code> 占位符
                  </p>
                </div>
              )}
            </div>

            {/* Save Lesson Plan Section */}
            <div className="mt-4 p-4 bg-white rounded-xl border border-slate-200 shadow-sm">
              {saveSuccess ? (
                <div className="flex items-center gap-2 text-green-600">
                  <Check className="w-5 h-5" />
                  <span className="font-medium">课程计划已保存</span>
                </div>
              ) : showSaveForm ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <label className="block text-slate-700 text-sm font-medium">
                      保存课程计划
                    </label>
                    <button
                      onClick={() => setShowSaveForm(false)}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div>
                    <label className="block text-slate-500 text-xs mb-1">
                      标题 <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={saveTitle}
                      onChange={(e) => setSaveTitle(e.target.value)}
                      placeholder="例如：英语面试练习"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 text-sm placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-500"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 text-xs mb-1">
                      说明 <span className="text-slate-400">(可选)</span>
                    </label>
                    <textarea
                      value={saveDescription}
                      onChange={(e) => setSaveDescription(e.target.value)}
                      placeholder="描述这个课程计划的用途..."
                      rows={2}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 text-sm placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-500 resize-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 text-xs mb-1">
                      封面图片 <span className="text-slate-400">(可选)</span>
                    </label>
                    <input
                      ref={coverImageInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleCoverImageSelect}
                      className="hidden"
                    />
                    {saveCoverImagePreview ? (
                      <div className="relative">
                        <img
                          src={saveCoverImagePreview}
                          alt="封面预览"
                          className="w-full h-32 object-cover rounded-lg"
                        />
                        <button
                          onClick={handleRemoveCoverImage}
                          className="absolute top-2 right-2 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => coverImageInputRef.current?.click()}
                        className="w-full py-6 border-2 border-dashed border-slate-200 rounded-lg text-slate-400 hover:text-slate-600 hover:border-slate-300 transition-colors flex flex-col items-center gap-1"
                      >
                        <ImageIcon className="w-6 h-6" />
                        <span className="text-xs">点击上传封面图片</span>
                      </button>
                    )}
                  </div>
                  <button
                    onClick={handleSaveLessonPlan}
                    disabled={!saveTitle.trim() || isSaving}
                    className="w-full py-2 bg-green-500 hover:bg-green-600 rounded-lg text-white font-medium flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        {isUploadingImage ? '上传图片中...' : '保存中...'}
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        保存
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setShowSaveForm(true)}
                  className="w-full py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-600 font-medium flex items-center justify-center gap-2 transition-colors"
                >
                  <Save className="w-4 h-4" />
                  保存课程计划
                </button>
              )}
            </div>
          </div>
        )}

        {/* Plan-Execute Task Display - Show for plan-execute mode after analysis */}
        {taskBreakdown === 'PLAN_EXECUTE_TASKS' && preparedPlannerOutput && (
          <div className="mb-6">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <label className="block text-slate-700 text-sm font-medium">
                  练习任务计划
                </label>
                {selectedSavedPlanId && (
                  <span className="px-2 py-0.5 text-xs bg-green-100 text-green-700 rounded-full flex items-center gap-1">
                    <BookOpen className="w-3 h-3" />
                    已加载教案
                  </span>
                )}
              </div>
              <button
                onClick={handleResetAnalysis}
                className="text-slate-500 hover:text-slate-700 text-xs flex items-center gap-1"
              >
                <X className="w-3 h-3" />
                重新生成
              </button>
            </div>

            {/* Summary - Editable */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 mb-4 shadow-sm">
              <label className="block text-slate-500 text-xs mb-2 flex items-center gap-1">
                <Globe className="w-3 h-3" />
                对话上下文 (Summary)
              </label>
              <textarea
                value={preparedPlannerOutput.summary}
                onChange={(e) => setPreparedPlannerOutput({
                  ...preparedPlannerOutput,
                  summary: e.target.value
                })}
                rows={3}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 text-sm placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-500 resize-none"
                placeholder="对话背景描述..."
              />
            </div>

            {/* Tasks - Editable */}
            <div className="space-y-3">
              <label className="block text-slate-500 text-xs">
                任务列表 ({preparedPlannerOutput.tasks.length} 个任务)
              </label>
              {preparedPlannerOutput.tasks.map((task, idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex flex-col items-center gap-1">
                      <GripVertical className="w-4 h-4 text-slate-300" />
                      <div className="w-6 h-6 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center text-xs font-semibold">
                        {idx + 1}
                      </div>
                    </div>
                    <div className="flex-1 min-w-0 space-y-3">
                      {/* Task Content */}
                      <div>
                        <label className="block text-xs text-slate-500 mb-1">练习内容</label>
                        <textarea
                          value={task.content}
                          onChange={(e) => {
                            const newTasks = [...preparedPlannerOutput.tasks];
                            newTasks[idx] = { ...newTasks[idx], content: e.target.value };
                            setPreparedPlannerOutput({ ...preparedPlannerOutput, tasks: newTasks });
                          }}
                          rows={2}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 text-sm placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-500 resize-none"
                          placeholder="用户需要练习的内容..."
                        />
                      </div>
                      {/* Task Instructions */}
                      <div>
                        <label className="block text-xs text-slate-500 mb-1">AI 指令</label>
                        <textarea
                          value={task.instructions}
                          onChange={(e) => {
                            const newTasks = [...preparedPlannerOutput.tasks];
                            newTasks[idx] = { ...newTasks[idx], instructions: e.target.value };
                            setPreparedPlannerOutput({ ...preparedPlannerOutput, tasks: newTasks });
                          }}
                          rows={3}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-600 text-xs placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-500 resize-none"
                          placeholder="给 AI 的操作指令..."
                        />
                      </div>
                    </div>
                    {/* Delete Button */}
                    <button
                      onClick={() => {
                        if (preparedPlannerOutput.tasks.length <= 1) return;
                        const newTasks = preparedPlannerOutput.tasks.filter((_, i) => i !== idx);
                        setPreparedPlannerOutput({ ...preparedPlannerOutput, tasks: newTasks });
                      }}
                      disabled={preparedPlannerOutput.tasks.length <= 1}
                      className="p-1.5 text-slate-400 hover:text-red-500 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      title="删除任务"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {/* Insert Button */}
                  {idx < preparedPlannerOutput.tasks.length - 1 && (
                    <div className="flex justify-center mt-3 -mb-6 relative z-10">
                      <button
                        onClick={() => {
                          const newTask = { instructions: '', content: '' };
                          const newTasks = [...preparedPlannerOutput.tasks];
                          newTasks.splice(idx + 1, 0, newTask);
                          setPreparedPlannerOutput({ ...preparedPlannerOutput, tasks: newTasks });
                        }}
                        className="px-3 py-1 bg-sky-100 hover:bg-sky-200 border border-sky-200 rounded-full text-sky-700 text-xs flex items-center gap-1 transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                        插入任务
                      </button>
                    </div>
                  )}
                </div>
              ))}

              {/* Add Task Button */}
              <button
                onClick={() => {
                  const newTask = { instructions: '', content: '' };
                  setPreparedPlannerOutput({
                    ...preparedPlannerOutput,
                    tasks: [...preparedPlannerOutput.tasks, newTask]
                  });
                }}
                className="w-full py-2 bg-white hover:bg-slate-50 border border-dashed border-slate-300 rounded-xl text-slate-500 hover:text-slate-700 text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Plus className="w-4 h-4" />
                添加任务
              </button>
            </div>

            {/* Save Plan-Execute Task Plan Section */}
            <div className="mt-4">
              {/* Save Form */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                {saveSuccess ? (
                  <div className="flex items-center gap-2 text-green-600">
                    <Check className="w-5 h-5" />
                    <span className="font-medium">任务计划已保存</span>
                  </div>
                ) : showSaveForm ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <label className="block text-slate-700 text-sm font-medium">
                        保存任务计划
                      </label>
                      <button
                        onClick={() => setShowSaveForm(false)}
                        className="text-slate-400 hover:text-slate-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div>
                      <label className="block text-slate-500 text-xs mb-1">
                        标题 <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={saveTitle}
                        onChange={(e) => setSaveTitle(e.target.value)}
                        placeholder="例如：旅行口语练习"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 text-sm placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-500"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-500 text-xs mb-1">
                        说明 <span className="text-slate-400">(可选)</span>
                      </label>
                      <textarea
                        value={saveDescription}
                        onChange={(e) => setSaveDescription(e.target.value)}
                        placeholder="描述这个任务计划的用途..."
                        rows={2}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 text-sm placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-500 resize-none"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-500 text-xs mb-1">
                        封面图片 <span className="text-slate-400">(可选)</span>
                      </label>
                      <input
                        ref={coverImageInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleCoverImageSelect}
                        className="hidden"
                      />
                      {saveCoverImagePreview ? (
                        <div className="relative">
                          <img
                            src={saveCoverImagePreview}
                            alt="封面预览"
                            className="w-full h-32 object-cover rounded-lg"
                          />
                          <button
                            onClick={handleRemoveCoverImage}
                            className="absolute top-2 right-2 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => coverImageInputRef.current?.click()}
                          className="w-full py-6 border-2 border-dashed border-slate-200 rounded-lg text-slate-400 hover:text-slate-600 hover:border-slate-300 transition-colors flex flex-col items-center gap-1"
                        >
                          <ImageIcon className="w-6 h-6" />
                          <span className="text-xs">点击上传封面图片</span>
                        </button>
                      )}
                    </div>
                    <button
                      onClick={handleSavePlanExecutePlan}
                      disabled={!saveTitle.trim() || isSaving}
                      className="w-full py-2 bg-green-500 hover:bg-green-600 rounded-lg text-white font-medium flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSaving ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          {isUploadingImage ? '上传图片中...' : '保存中...'}
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4" />
                          保存
                        </>
                      )}
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowSaveForm(true)}
                    className="w-full py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-600 font-medium flex items-center justify-center gap-2 transition-colors"
                  >
                    <Save className="w-4 h-4" />
                    保存任务计划
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Chat Interface - Show for default mode after analysis */}
        {taskBreakdown && !editableLessonPlan && !preparedPlannerOutput && (
          <div className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <label className="block text-slate-700 text-sm font-medium">
                任务拆解
              </label>
              <button
                onClick={handleResetAnalysis}
                className="text-slate-500 hover:text-slate-700 text-xs flex items-center gap-1"
              >
                <X className="w-3 h-3" />
                重新编辑任务
              </button>
            </div>

            <div ref={chatContainerRef} className="bg-white rounded-xl border border-slate-200 mb-3 max-h-64 overflow-y-auto shadow-sm">
              {chatMessages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`p-3 ${idx > 0 ? 'border-t border-slate-100' : ''} ${
                    msg.role === 'user' ? 'bg-slate-50' : ''
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <span className="text-xs text-slate-400 shrink-0">
                      {msg.role === 'user' ? '你' : 'AI'}
                    </span>
                    <p className="text-slate-700 text-sm whitespace-pre-wrap">{msg.content}</p>
                  </div>
                </div>
              ))}
              {isChatting && (
                <div className="p-3 border-t border-slate-100">
                  <div className="flex items-center gap-2 text-slate-400 text-sm">
                    <div className="w-4 h-4 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" />
                    正在思考...
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleChatSend()}
                placeholder="告诉 AI 你想如何调整..."
                className="flex-1 px-4 py-2 bg-white border border-slate-300 rounded-xl text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm"
                disabled={isChatting}
              />
              <button
                onClick={handleChatSend}
                disabled={!chatInput.trim() || isChatting}
                className="px-4 py-2 bg-sky-500 hover:bg-sky-600 rounded-xl text-white transition-colors disabled:opacity-50"
              >
                发送
              </button>
            </div>
          </div>
        )}

        {/* Plan-Execute Agent Settings - Frontend agent logic */}
        {persona?.agentMode === 'plan-execute' && preparedPlannerOutput && (
          <div className="mb-6 bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <h3 className="text-slate-700 text-sm font-medium mb-3 flex items-center gap-2">
              <Settings className="w-4 h-4 text-slate-500" />
              对话设置
            </h3>
            <div className="space-y-4">
              {/* Language Selection */}
              <div>
                <label className="block text-slate-600 text-xs mb-1.5 flex items-center gap-1">
                  <Globe className="w-3 h-3" />
                  对话语言
                </label>
                <select
                  value={peSelectedLanguage}
                  onChange={(e) => setPeSelectedLanguage(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 text-sm focus:outline-none focus:ring-1 focus:ring-sky-500 appearance-none cursor-pointer"
                >
                  <option value="system">跟随系统 ({localeNames[systemLocale as Locale] || systemLocale})</option>
                  {locales.map((loc) => (
                    <option key={loc} value={loc}>
                      {localeNames[loc]}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-400 mt-1">替换提示词中的 {"{{USER_LANGUAGE}}"}</p>
              </div>

              {/* Max Task Turns */}
              <div>
                <label className="block text-slate-600 text-xs mb-1.5 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  单任务最大轮次
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={3}
                    max={20}
                    value={peMaxTaskTurns}
                    onChange={(e) => setPeMaxTaskTurns(parseInt(e.target.value))}
                    className="flex-1 h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-sky-500"
                  />
                  <span className="w-10 px-2 py-1 bg-slate-100 rounded text-center text-sm font-medium text-slate-700">
                    {peMaxTaskTurns}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">超过此轮次后强制进入下一个任务</p>
              </div>
            </div>
          </div>
        )}

        {/* Live API Settings */}
        <div className="mb-6 bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <h3 className="text-slate-700 text-sm font-medium mb-3 flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-slate-500" />
            语音设置
          </h3>
          <div className="space-y-4">
            {/* AI Voice Selection */}
            <div>
              <label className="block text-slate-600 text-xs mb-1.5">AI 语音</label>
              <select
                value={selectedVoice}
                onChange={(e) => setSelectedVoice(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 text-sm focus:outline-none focus:ring-1 focus:ring-sky-500 appearance-none cursor-pointer"
              >
                {GOOGLE_LIVE_VOICES.map((voice) => (
                  <option key={voice.value} value={voice.value}>
                    {voice.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Affective Dialog Switch */}
            <div className="flex items-center justify-between">
              <div>
                <label className="block text-slate-600 text-xs">共情对话</label>
                <p className="text-xs text-slate-400 mt-0.5">AI 根据用户情绪调整回应</p>
              </div>
              <button
                onClick={() => setPeEnableAffectiveDialog(!peEnableAffectiveDialog)}
                className={`relative w-11 h-6 rounded-full transition-colors ${
                  peEnableAffectiveDialog ? 'bg-sky-500' : 'bg-slate-200'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                    peEnableAffectiveDialog ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Proactive Audio Switch */}
            <div className="flex items-center justify-between">
              <div>
                <label className="block text-slate-600 text-xs">主动音频</label>
                <p className="text-xs text-slate-400 mt-0.5">AI 可选择不回应无关内容</p>
              </div>
              <button
                onClick={() => setPeEnableProactiveAudio(!peEnableProactiveAudio)}
                className={`relative w-11 h-6 rounded-full transition-colors ${
                  peEnableProactiveAudio ? 'bg-sky-500' : 'bg-slate-200'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                    peEnableProactiveAudio ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Start Button */}
        <button
          onClick={handleStart}
          disabled={isStarting || !taskContent.trim() || (persona?.agentMode === 'plan-execute' && !preparedPlannerOutput)}
          className="w-full py-4 bg-sky-500 text-white rounded-full font-bold text-lg flex items-center justify-center gap-3 hover:bg-sky-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
        >
          {isStarting ? (
            <>
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              {isRefining ? "正在优化提示词..." : "准备中..."}
            </>
          ) : (
            <>
              <Mic className="w-5 h-5" />
              开始对话
            </>
          )}
        </button>

        {/* Plan-Execute mode hint */}
        {persona?.agentMode === 'plan-execute' && !preparedPlannerOutput && taskContent.trim() && (
          <p className="mt-2 text-center text-sm text-amber-600">
            请先点击「分析任务」生成任务计划后再开始对话
          </p>
        )}

        {/* Error Display */}
        {error && (
          <div className="mt-4 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm text-center">
            {error}
          </div>
        )}
        </div>
        {/* End Main Content */}

        {/* Saved Lesson Plans Sidebar */}
        {savedLessonPlans.length > 0 && (
          <div className="w-72 shrink-0">
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm sticky top-4">
              <div className="p-4 border-b border-slate-100">
                <h3 className="font-semibold text-slate-800 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-sky-500" />
                  已保存的教案
                </h3>
                <p className="text-xs text-slate-500 mt-1">选择后可跳过分析步骤</p>
              </div>
              <div className="max-h-[60vh] overflow-y-auto">
                {isLoadingSavedPlans ? (
                  <div className="p-4 text-center">
                    <Loader2 className="w-5 h-5 animate-spin text-slate-400 mx-auto" />
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {savedLessonPlans.map((plan) => (
                      <button
                        key={plan.id}
                        onClick={() => handleSelectSavedPlan(plan.id)}
                        disabled={isLoadingSelectedPlan}
                        className={`w-full p-3 text-left hover:bg-slate-50 transition-colors flex items-start gap-3 ${
                          selectedSavedPlanId === plan.id ? 'bg-sky-50 border-l-2 border-sky-500' : ''
                        }`}
                      >
                        {plan.image_url ? (
                          <img
                            src={plan.image_url}
                            alt={plan.title}
                            className="w-12 h-12 rounded-lg object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                            <BookOpen className="w-5 h-5 text-slate-400" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-slate-800 text-sm truncate">
                            {plan.title}
                          </div>
                          {plan.description && (
                            <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                              {plan.description}
                            </p>
                          )}
                          <div className="text-xs text-slate-400 mt-1">
                            {new Date(plan.created_at).toLocaleDateString('zh-CN')}
                          </div>
                        </div>
                        {selectedSavedPlanId === plan.id && isLoadingSelectedPlan ? (
                          <Loader2 className="w-4 h-4 animate-spin text-sky-500 shrink-0" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function TaskPage() {
  return (
    <Suspense fallback={
      <div className="flex-1 flex items-center justify-center">
        <div className="text-slate-600">加载中...</div>
      </div>
    }>
      <TaskPageContent />
    </Suspense>
  );
}
