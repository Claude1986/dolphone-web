"use client";

import { useEffect, useState, useRef, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useApiKey } from "@/contexts/ApiKeyContext";
import { getLanguageLabel } from "@/i18n";
import {
  GoogleLiveClient,
  GoogleLiveStatus,
  TranscriptEntry,
  FunctionCall,
  FunctionResponse,
} from "@/lib/google-live-client";
import { completeMeeting, uploadMeetingMedia, meetingHeartbeat, SupervisorResponse, generateLLMResponse, LinearPipelineAgentConfig, AgentMode, getPersona, getSettings } from "@/lib/api";
import { SupervisorAgent, LessonPlan, LessonStage, SupervisorStatus, STEP_VERIFICATION_TOOL, PlanExecuteAgent, FINISH_TASK_TOOL, PlannerOutput, PlanExecuteTask, PlanExecuteStatus } from "@/lib/agent";
import { Visualizer } from "@/components/conversation/Visualizer";
import { Mic, MicOff, Power, BookOpen, CheckCircle2, Terminal, ArrowLeft, SkipForward, ChevronDown, ChevronRight, ListChecks } from "lucide-react";
import Link from "next/link";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "https://api.dolphone.us";

// Voice memo persona IDs - these personas navigate to memo page after conversation
const VOICE_MEMO_PERSONA_IDS = [
  "a743776e-911e-4102-8a81-8d8461f027af",
  "fff30112-a4eb-428a-91d3-bc16bbb4e979",
  "cbe74aa1-36d6-4612-b911-95e0aeb75305",
  "e6b1089c-378e-4f07-b331-5c319fc679af",
];

// Supervisor log entry type (all state maintained on frontend)
interface SupervisorLogEntry {
  id: string;
  timestamp: Date;
  status: SupervisorStatus;
  reason?: string;
  instruction?: string;
}

function ConversationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const { locale } = useLanguage();
  const { apiKey: userApiKey, isDirectMode } = useApiKey();

  const [status, setStatus] = useState<GoogleLiveStatus>("idle");
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [sessionWarning, setSessionWarning] = useState<string | null>(null);
  const [isEnding, setIsEnding] = useState(false);
  const [endingStatus, setEndingStatus] = useState<string>("");
  const [totalTokens, setTotalTokens] = useState(0);
  const [promptTokens, setPromptTokens] = useState(0);
  const [responseTokens, setResponseTokens] = useState(0);
  const [isSkipping, setIsSkipping] = useState(false);
  const [userLanguage, setUserLanguage] = useState<string>('en');  // User's language from D1 user_settings (default: en)
  const [uploadRecordings, setUploadRecordings] = useState<boolean>(true);  // Whether to upload recordings to server (default: true)
  const [config, setConfig] = useState<{
    persona: string;
    systemPrompt: string;
    voice: string;
    personaName: string;
    meetingId?: string;
    lessonSessionId?: string;  // Agent: lesson session ID for Supervisor
    lessonPlan?: LessonPlan;   // Agent: lesson plan from Planner
    criticModel?: string;      // Agent: custom model for Supervisor (Critic)
    criticPromptTemplate?: string;  // Agent: Critic prompt template with placeholders (frontend processes)
    dynamicSystemInstruction?: boolean;  // Agent: dynamic system instruction mode
    baseSystemPrompt?: string;  // Agent: base system prompt template for dynamic mode
    agentMode?: AgentMode;     // Agent mode: default, actor-critic-planner, linear-pipeline, plan-execute
    agentConfig?: LinearPipelineAgentConfig;  // Agent config for linear-pipeline mode
    plannerOutput?: PlannerOutput;  // Plan-Execute: Planner output with summary and tasks
    planExecuteSessionId?: string;  // Plan-Execute: session ID
    maxTaskTurns?: number;  // Plan-Execute: max turns per task before forcing progression
    peUserLanguage?: string;  // Plan-Execute: user's selected language for this session
    personaId?: string;        // Persona ID for fetching agentConfig if not passed in URL
    responseModality?: 'AUDIO' | 'TEXT';  // Response modality for Live API
    enableAffectiveDialog?: boolean;  // Gemini adjusts response based on emotional expression
    enableProactiveAudio?: boolean;   // Gemini can decide not to respond if irrelevant
  } | null>(null);

  // Agent: Lesson progress state
  const [currentStageIndex, setCurrentStageIndex] = useState(0);
  const [currentStage, setCurrentStage] = useState<LessonStage | null>(null);
  const [supervisorStatus, setSupervisorStatus] = useState<SupervisorStatus | null>(null);
  const [supervisorLogs, setSupervisorLogs] = useState<SupervisorLogEntry[]>([]);

  // Side panel visibility (for mobile)
  const [showStagesPanel, setShowStagesPanel] = useState(true);
  const [showSupervisorPanel, setShowSupervisorPanel] = useState(true);
  // Accordion: which step is expanded (null = none, or auto-expand current)
  const [expandedStepIndex, setExpandedStepIndex] = useState<number | null>(null);

  const clientRef = useRef<GoogleLiveClient | null>(null);
  const transcriptContainerRef = useRef<HTMLDivElement>(null);
  const supervisorLogRef = useRef<HTMLDivElement>(null);
  const startTimeRef = useRef<number | null>(null);
  const heartbeatIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastRecordedTokensRef = useRef<number>(0);  // Track last recorded total token count
  const lastRecordedPromptRef = useRef<number>(0);  // Track last recorded prompt (input) tokens
  const lastRecordedResponseRef = useRef<number>(0);  // Track last recorded response (output) tokens
  const conversationStartedRef = useRef<boolean>(false);  // Track if conversation actually started (has transcripts)
  const connectionInitiatedRef = useRef<boolean>(false);  // Prevent duplicate Live API connections

  // Agent: Supervisor Agent reference (ACP mode)
  const supervisorAgentRef = useRef<SupervisorAgent | null>(null);
  // Agent: Plan-Execute Agent reference
  const planExecuteAgentRef = useRef<PlanExecuteAgent | null>(null);

  // Plan-Execute: task progress state
  const [currentTaskIndex, setCurrentTaskIndex] = useState(0);
  const [currentTask, setCurrentTask] = useState<PlanExecuteTask | null>(null);
  const [planExecuteStatus, setPlanExecuteStatus] = useState<PlanExecuteStatus | null>(null);

  // Helper: Record incremental token usage to database
  // Skip in direct mode (user's own API key, no token tracking)
  const recordTokenUsage = useCallback(async (reason: string) => {
    if (!config?.meetingId || !clientRef.current) return;

    // Skip token recording in direct mode
    if (isDirectMode) {
      console.log(`[Token] Direct mode: skip recording (${reason})`);
      return;
    }

    const usage = clientRef.current.getTokenUsage();
    const incrementalTokens = usage.totalTokenCount - lastRecordedTokensRef.current;
    const incrementalPrompt = usage.promptTokenCount - lastRecordedPromptRef.current;
    const incrementalResponse = usage.responseTokenCount - lastRecordedResponseRef.current;

    if (incrementalTokens <= 0) {
      console.log(`[Token] Skip recording (${reason}): no new tokens`);
      return;
    }

    console.log(`[Token] Recording (${reason}):`, {
      total: { current: usage.totalTokenCount, last: lastRecordedTokensRef.current, inc: incrementalTokens },
      prompt: { current: usage.promptTokenCount, last: lastRecordedPromptRef.current, inc: incrementalPrompt },
      response: { current: usage.responseTokenCount, last: lastRecordedResponseRef.current, inc: incrementalResponse },
    });

    try {
      const result = await meetingHeartbeat(config.meetingId,
        startTimeRef.current ? Math.floor((Date.now() - startTimeRef.current) / 1000) : 0,
        {
          tokenType: 'gemini-live',
          tokenCount: incrementalTokens,
          promptTokenCount: incrementalPrompt,
          responseTokenCount: incrementalResponse,
        }
      );
      if (result.error) {
        console.error(`[Token] Record failed (${reason}):`, result.error);
      } else {
        lastRecordedTokensRef.current = usage.totalTokenCount;
        lastRecordedPromptRef.current = usage.promptTokenCount;
        lastRecordedResponseRef.current = usage.responseTokenCount;
        console.log(`[Token] Recorded successfully (${reason})`);
      }
    } catch (err) {
      console.error(`[Token] Record error (${reason}):`, err);
    }
  }, [config?.meetingId, isDirectMode]);

  // Fetch user settings from D1 user_settings table
  useEffect(() => {
    if (!user || authLoading) return;

    getSettings().then((result) => {
      if (result.data?.language) {
        setUserLanguage(result.data.language);
        console.log("[LivePage] Loaded user language from settings:", result.data.language);
      } else {
        // Fallback to locale from context if no setting found
        setUserLanguage(locale);
        console.log("[LivePage] No user language setting found, using locale:", locale);
      }
      // Load upload_recordings setting (default to true if not set)
      const shouldUpload = result.data?.upload_recordings !== false;
      setUploadRecordings(shouldUpload);
      console.log("[LivePage] Upload recordings setting:", shouldUpload);
    }).catch((err) => {
      console.error("[LivePage] Failed to fetch user settings:", err);
      setUserLanguage(locale);  // Fallback to locale
    });
  }, [user, authLoading, locale]);

  // Override userLanguage with Plan-Execute session language if available
  useEffect(() => {
    if (config?.peUserLanguage) {
      setUserLanguage(config.peUserLanguage);
      console.log("[LivePage] Using Plan-Execute session language:", config.peUserLanguage);
    }
  }, [config?.peUserLanguage]);

  // Ref to prevent duplicate config initialization
  const configInitializedRef = useRef<boolean>(false);

  // Initialize config from URL + sessionStorage + persona API (ONE-TIME)
  // This combines all config loading logic to ensure setConfig is called only ONCE
  useEffect(() => {
    // Prevent duplicate initialization
    if (configInitializedRef.current) {
      console.log("[LivePage] Config already initialized, skipping...");
      return;
    }

    // First try to load from session ID (new shorter URL format)
    const sessionId = searchParams.get("s");
    const configParam = searchParams.get("config");

    if (!sessionId && !configParam) {
      setError("缺少配置信息");
      return;
    }

    async function initializeConfig(urlConfigParam: string | null, sessionIdParam: string | null) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let parsed: any;

        // Step 1: Load config from sessionStorage or URL
        if (sessionIdParam) {
          console.log("[LivePage] Loading config from sessionStorage:", sessionIdParam);
          const storedConfig = sessionStorage.getItem(`convSession_${sessionIdParam}`);
          if (!storedConfig) {
            setError("会话已过期，请重新开始");
            return;
          }
          parsed = JSON.parse(storedConfig);
          console.log("[LivePage] Loaded config from sessionStorage");
          // Clean up sessionStorage after loading
          sessionStorage.removeItem(`convSession_${sessionIdParam}`);
        } else {
          // Legacy: parse from URL config parameter
          let configStr = urlConfigParam!;
          try {
            configStr = decodeURIComponent(urlConfigParam!);
          } catch {
            // Already decoded, use as-is
          }
          parsed = JSON.parse(configStr);
        }
        console.log("[LivePage] Parsed config from URL:", {
          responseModality: parsed.responseModality,
          agentMode: parsed.agentMode,
          personaId: parsed.personaId,
          lessonSessionId: parsed.lessonSessionId,
          hasAgentConfig: !!parsed.agentConfig,
        });

        // Step 2: Load ACP session data from sessionStorage if needed
        if (parsed.lessonSessionId && !parsed.lessonPlan) {
          console.log("[LivePage] Loading ACP session data from sessionStorage for session:", parsed.lessonSessionId);
          const storedData = sessionStorage.getItem(`acpSession_${parsed.lessonSessionId}`);
          if (storedData) {
            try {
              const sessionData = JSON.parse(storedData);
              console.log("[LivePage] Loaded ACP session data from sessionStorage");

              // Merge session data into parsed config
              parsed.lessonPlan = sessionData.lessonPlan;
              parsed.systemPrompt = sessionData.systemPrompt || parsed.systemPrompt;
              parsed.baseSystemPrompt = sessionData.baseSystemPrompt || parsed.baseSystemPrompt;
              parsed.enableAffectiveDialog = sessionData.enableAffectiveDialog ?? parsed.enableAffectiveDialog;
              parsed.enableProactiveAudio = sessionData.enableProactiveAudio ?? parsed.enableProactiveAudio;
              parsed.criticModel = sessionData.criticModel || parsed.criticModel;
              parsed.criticPromptTemplate = sessionData.criticPromptTemplate || parsed.criticPromptTemplate;  // Critic prompt template

              // Clean up sessionStorage after loading
              sessionStorage.removeItem(`acpSession_${parsed.lessonSessionId}`);
            } catch (err) {
              console.error("[LivePage] Failed to parse ACP session data from sessionStorage:", err);
            }
          } else {
            console.error("[LivePage] No ACP session data found in sessionStorage for session:", parsed.lessonSessionId);
          }
        }

        // Step 2b: Load Plan-Execute session data from sessionStorage if needed
        if (parsed.planExecuteSessionId && !parsed.plannerOutput) {
          console.log("[LivePage] Loading Plan-Execute session data from sessionStorage for session:", parsed.planExecuteSessionId);
          const storedData = sessionStorage.getItem(`peSession_${parsed.planExecuteSessionId}`);
          if (storedData) {
            try {
              const sessionData = JSON.parse(storedData);
              console.log("[LivePage] Loaded Plan-Execute session data from sessionStorage");

              // Merge session data into parsed config
              parsed.plannerOutput = sessionData.plannerOutput;
              parsed.systemPrompt = sessionData.systemPrompt || parsed.systemPrompt;
              parsed.maxTaskTurns = sessionData.maxTaskTurns || 10;
              parsed.peUserLanguage = sessionData.userLanguage;  // User's selected language for this session
              parsed.enableAffectiveDialog = sessionData.enableAffectiveDialog ?? parsed.enableAffectiveDialog;
              parsed.enableProactiveAudio = sessionData.enableProactiveAudio ?? parsed.enableProactiveAudio;

              // NOTE: Don't remove sessionStorage here - it may be needed if useEffect runs again
              // It will be cleaned up when the component unmounts or when the session ends
            } catch (err) {
              console.error("[LivePage] Failed to parse Plan-Execute session data from sessionStorage:", err);
            }
          } else {
            console.warn("[LivePage] No Plan-Execute session data found in sessionStorage for session:", parsed.planExecuteSessionId);
            // This can happen if page was refreshed after data was loaded - not a fatal error
          }
        }

        // Step 3: Fetch persona details from API if needed (non-ACP mode)
        const isACPMode = !!parsed.lessonSessionId;
        const needsSystemPrompt = !isACPMode && !parsed.systemPrompt && parsed.personaId;
        // Also fetch if we might need agentMode/agentConfig (personaId exists but agentMode not set)
        const needsAgentModeOrConfig = !isACPMode && !parsed.agentMode && parsed.personaId;
        // Also fetch if agentMode is linear-pipeline but agentConfig is missing
        const needsAgentConfig = !isACPMode && parsed.agentMode === 'linear-pipeline' && !parsed.agentConfig && parsed.personaId;

        if (needsSystemPrompt || needsAgentModeOrConfig || needsAgentConfig) {
          console.log("[LivePage] Fetching persona details from API:", {
            personaId: parsed.personaId,
            needsSystemPrompt,
            needsAgentModeOrConfig,
            needsAgentConfig,
          });

          try {
            const result = await getPersona(parsed.personaId);
            if (result.error || !result.data?.persona) {
              console.error("[LivePage] Failed to fetch persona:", result.error || result.message);
              setError("无法加载角色信息");
              return;
            }

            const persona = result.data.persona;

            // Debug: log full persona data
            console.log("[LivePage] Persona loaded:", {
              id: persona.id,
              name: persona.name,
              agent_mode: persona.agent_mode,
              agent_config_type: persona.agent_config?.type,
              agent_config: persona.agent_config,
            });

            // Get systemPrompt from persona.prompt
            if (needsSystemPrompt && persona.prompt) {
              parsed.systemPrompt = persona.prompt;
              console.log("[LivePage] Loaded systemPrompt from persona");
            }

            // Get agentMode from persona if not already set
            if (!parsed.agentMode && persona.agent_mode) {
              parsed.agentMode = persona.agent_mode;
              console.log("[LivePage] Loaded agentMode from persona:", persona.agent_mode);
            }

            // Get agentConfig if needed (for linear-pipeline mode)
            // Handle both parsed object and JSON string (in case API returns unparsed JSON)
            let agentConfig = persona.agent_config;
            if (typeof agentConfig === 'string') {
              try {
                agentConfig = JSON.parse(agentConfig);
                console.log("[LivePage] Parsed agentConfig from JSON string");
              } catch {
                console.warn("[LivePage] Failed to parse agentConfig JSON string");
              }
            }
            if (agentConfig && agentConfig.type === 'LINEAR_PIPELINE') {
              parsed.agentConfig = agentConfig as LinearPipelineAgentConfig;
              // Also set agentMode to linear-pipeline if not already set
              if (!parsed.agentMode) {
                parsed.agentMode = 'linear-pipeline';
                console.log("[LivePage] Auto-set agentMode to linear-pipeline based on agentConfig.type");
              }
              console.log("[LivePage] Loaded agentConfig from persona:", agentConfig.type);
            } else {
              console.log("[LivePage] No LINEAR_PIPELINE agentConfig found, agent_config:",
                typeof persona.agent_config, persona.agent_config?.type || 'no type');
            }

            // Get Live API advanced settings from persona
            if (persona.enable_affective_dialog !== undefined) {
              parsed.enableAffectiveDialog = persona.enable_affective_dialog;
            }
            if (persona.enable_proactive_audio !== undefined) {
              parsed.enableProactiveAudio = persona.enable_proactive_audio;
            }
          } catch (err) {
            console.error("[LivePage] Error fetching persona:", err);
            setError("加载角色信息失败");
            return;
          }
        }

        // Step 4: Initialize lesson state if lesson plan is present
        const lessonSteps = parsed.lessonPlan?.steps || parsed.lessonPlan?.stages || [];
        if (lessonSteps.length > 0) {
          setCurrentStageIndex(0);
          setCurrentStage(lessonSteps[0]);
          console.log("[Agent] Lesson plan loaded:", lessonSteps.length, "steps");
        }

        // Step 5: Set config ONCE with all data loaded
        console.log("[LivePage] Config fully initialized, setting state once");
        setConfig(parsed);

      } catch (err) {
        console.error("[LivePage] Failed to initialize config:", err);
        setError("配置解析失败");
      }
    }

    // Mark as initialized BEFORE calling async to prevent double execution in Strict Mode
    configInitializedRef.current = true;
    initializeConfig(configParam, sessionId);
  }, [searchParams]);

  // Start conversation when config is FULLY ready (including systemPrompt, agentConfig, lessonPlan, and userLanguage)
  useEffect(() => {
    if (!config || !user || authLoading) return;

    // Wait for systemPrompt - this is required to establish Live API connection
    // It can come from: URL (direct_conversation), sessionStorage (ACP), or persona API
    if (!config.systemPrompt && config.personaId) {
      console.log('[LivePage] Waiting for systemPrompt to be fetched from persona API...');
      return;
    }

    if (!config.systemPrompt) {
      console.error('[LivePage] No systemPrompt available and no personaId to fetch from');
      setError("缺少系统提示词");
      return;
    }

    // Note: For linear-pipeline mode, agentConfig is loaded from persona API in the config initialization useEffect.
    // If it's not available, the conversation can still proceed - post-conversation stage will check for it.
    if (config.agentMode === 'linear-pipeline' && !config.agentConfig) {
      console.log('[LivePage] linear-pipeline mode without agentConfig - post-conversation stage will be skipped');
    }

    // Wait for lessonPlan to be fetched if needed (for ACP mode)
    if (config.lessonSessionId && !config.lessonPlan) {
      console.log('[LivePage] Waiting for lessonPlan to be fetched from sessionStorage...');
      return;
    }

    // Prevent duplicate Live API connections
    // Check both ref (for initial rapid calls) and clientRef (for existing connection)
    if (connectionInitiatedRef.current || clientRef.current) {
      console.log('[LivePage] Connection already initiated or client exists, skipping...');
      return;
    }
    connectionInitiatedRef.current = true;

    const startConversation = async () => {
      try {
        const resolvedResponseModality = config.responseModality || config.agentConfig?.live?.responseModality;
        console.log('[LivePage] Starting conversation with config:', {
          responseModality: config.responseModality,
          agentConfigLiveResponseModality: config.agentConfig?.live?.responseModality,
          resolvedResponseModality,
          agentMode: config.agentMode,
        });

        const client = new GoogleLiveClient({
          config: {
            backendUrl: API_BASE_URL,
            systemPrompt: config.systemPrompt,
            voice: config.voice,
            userLanguage: userLanguage,  // User's language for {{USER_LANGUAGE}} placeholder
            responseModality: resolvedResponseModality,  // Response modality for Live API
            enableAffectiveDialog: config.enableAffectiveDialog,  // Gemini adjusts response based on emotional expression
            enableProactiveAudio: config.enableProactiveAudio,   // Gemini can decide not to respond if irrelevant
            // Direct connection mode: use user's own API key (bypasses backend, no token tracking)
            directApiKey: userApiKey || undefined,
            // Add tools based on agent mode:
            // - ACP mode: request_step_verification for Critic
            // - Plan-Execute mode: finish_task for task progression
            tools: config.lessonPlan ? [STEP_VERIFICATION_TOOL]
              : config.plannerOutput ? [FINISH_TASK_TOOL]
              : undefined,
          },
          meetingId: config.meetingId,
          onStatusChange: (newStatus) => {
            setStatus(newStatus);
            // Clear warning when reconnected successfully
            if (newStatus === "connected" || newStatus === "listening") {
              setSessionWarning(null);
            }
            // Record tokens before session reset/reconnect
            if (newStatus === "reconnecting") {
              recordTokenUsage("session_reset");
            }
            // Start agent when connected (ACP or Plan-Execute)
            if (newStatus === "listening") {
              if (supervisorAgentRef.current) {
                supervisorAgentRef.current.start();
              }
              if (planExecuteAgentRef.current) {
                planExecuteAgentRef.current.start();
              }
            }
          },
          onTranscript: (entry) => {
            setTranscripts((prev) => [...prev, entry]);
          },
          onError: (err) => {
            console.error("[Conversation] Error:", err);
            setError(err.message);
          },
          onSessionWarning: (_secondsLeft, message) => {
            console.log("[Conversation] Session warning:", message);
            setSessionWarning(message);
            // Auto-clear warning after 5 seconds
            setTimeout(() => setSessionWarning(null), 5000);
          },
          onUsageMetadata: (usage) => {
            console.log("[Token] Received from API:", usage);
            setTotalTokens(usage.totalTokenCount);
            setPromptTokens(usage.promptTokenCount);
            setResponseTokens(usage.responseTokenCount);
          },
          // Handle tool calls from Live API (ACP mode or Plan-Execute mode)
          onToolCall: (config.lessonPlan || config.plannerOutput)
            ? async (functionCalls: FunctionCall[]): Promise<FunctionResponse[]> => {
                // Add visual indicator for tool call in transcript
                for (const call of functionCalls) {
                  if (call.name === 'request_step_verification' || call.name === 'finish_task') {
                    const toolCallEntry: TranscriptEntry = {
                      role: 'assistant',
                      text: call.name === 'finish_task' ? '✅' : '🔧',
                      timestamp: Date.now(),
                      startTime: Date.now(),
                      endTime: Date.now(),
                      type: 'tool_call' as TranscriptEntry['type'],
                    };
                    setTranscripts((prev) => [...prev, toolCallEntry]);
                  }
                }

                // Route to appropriate agent based on tool call
                if (supervisorAgentRef.current) {
                  return await supervisorAgentRef.current.handleToolCall(functionCalls);
                }
                if (planExecuteAgentRef.current) {
                  return await planExecuteAgentRef.current.handleToolCall(functionCalls);
                }
                // Return error response if no agent available
                return functionCalls.map((call) => ({
                  id: call.id,
                  name: call.name,
                  response: { error: "Agent not initialized" },
                }));
              }
            : undefined,
        });

        clientRef.current = client;

        // Create Supervisor Agent if lesson plan is provided
        // All state is now maintained on frontend - no sessionId needed
        if (config.lessonPlan) {
          const agent = new SupervisorAgent({
            client,
            lessonPlan: config.lessonPlan,
            checkInInterval: 3,
            criticModel: config.criticModel,  // Custom model from agent_config
            criticPromptTemplate: config.criticPromptTemplate,  // Critic prompt template (frontend processes placeholders)
            dynamicSystemInstruction: config.dynamicSystemInstruction,  // Dynamic system instruction mode
            baseSystemPrompt: config.baseSystemPrompt,  // Base system prompt template
            onStageChange: (index, stage) => {
              setCurrentStageIndex(index);
              setCurrentStage(stage);
            },
            onStatusChange: (status, reason) => {
              console.log("[Agent] Status change:", status, reason);
              setSupervisorStatus(status);
            },
            onCheckInComplete: (response: SupervisorResponse) => {
              // Add log entry for supervisor check-in
              const logEntry: SupervisorLogEntry = {
                id: crypto.randomUUID(),
                timestamp: new Date(),
                status: response.status,
                reason: response.reason,
                instruction: response.dynamic_instruction || undefined,
              };
              setSupervisorLogs(prev => [...prev, logEntry]);
              console.log("[Agent] Check-in complete:", response);
            },
            onInstructionInjected: (instruction) => {
              console.log("[Agent] Instruction injected:", instruction.substring(0, 50));
              // Add log entry for instruction injection (including first step)
              const logEntry: SupervisorLogEntry = {
                id: crypto.randomUUID(),
                timestamp: new Date(),
                status: "CONTINUE" as SupervisorStatus,
                reason: "初始化：注入第一个步骤指令",
                instruction: instruction,
              };
              setSupervisorLogs(prev => {
                // Only add if this is the first log (initial injection)
                if (prev.length === 0) {
                  return [logEntry];
                }
                return prev;
              });
            },
            onError: (err) => {
              console.error("[Agent] Error:", err);
            },
          });
          supervisorAgentRef.current = agent;
        }

        // Create Plan-Execute Agent if planner output is provided
        if (config.plannerOutput) {
          const agent = new PlanExecuteAgent({
            client,
            plannerOutput: config.plannerOutput,
            maxTaskTurns: config.maxTaskTurns || 10,
            onTaskChange: (index, task) => {
              setCurrentTaskIndex(index);
              setCurrentTask(task);
              console.log("[PlanExecute] Task change:", index + 1, task.content.substring(0, 50));
            },
            onStatusChange: (status, taskNumber, totalTasks) => {
              console.log("[PlanExecute] Status:", status, `(${taskNumber}/${totalTasks})`);
              setPlanExecuteStatus(status);
            },
            onTaskInjected: (taskJson) => {
              console.log("[PlanExecute] Task injected:", taskJson.substring(0, 80));
            },
            onComplete: () => {
              console.log("[PlanExecute] All tasks completed");
            },
            onError: (err) => {
              console.error("[PlanExecute] Error:", err);
            },
          });
          planExecuteAgentRef.current = agent;
        }

        await client.start();
      } catch (err) {
        console.error("[Conversation] Start failed:", err);
        setError((err as Error).message);
      }
    };

    startConversation();

    // NOTE: Do NOT add cleanup here - it would run on every dependency change
    // and cause duplicate connections. Cleanup is handled by the unmount useEffect below.
    // connectionInitiatedRef/clientRef checks prevent duplicate connections even if deps change
  }, [config, user, authLoading, userLanguage, recordTokenUsage]);

  // Component unmount cleanup - only runs when component unmounts
  // Separate from the main useEffect to avoid cleanup running on dependency changes
  useEffect(() => {
    return () => {
      console.log('[LivePage] Component unmounting, cleaning up...');
      // Stop supervisor agent (ACP mode)
      if (supervisorAgentRef.current) {
        supervisorAgentRef.current.stop();
        supervisorAgentRef.current = null;
      }
      // Stop plan-execute agent
      if (planExecuteAgentRef.current) {
        planExecuteAgentRef.current.stop();
        planExecuteAgentRef.current = null;
      }
      // Stop client
      if (clientRef.current) {
        clientRef.current.stop().catch(console.error);
        clientRef.current = null;
      }
      // Reset connection flag to allow new connection on remount
      connectionInitiatedRef.current = false;
    };
  }, []); // Empty deps - only runs on unmount

  // Auto-scroll transcripts
  useEffect(() => {
    if (transcriptContainerRef.current) {
      transcriptContainerRef.current.scrollTop = transcriptContainerRef.current.scrollHeight;
    }
  }, [transcripts]);

  // Auto-scroll supervisor logs
  useEffect(() => {
    if (supervisorLogRef.current) {
      supervisorLogRef.current.scrollTop = supervisorLogRef.current.scrollHeight;
    }
  }, [supervisorLogs]);

  // Agent: Notify supervisor agent when transcripts are updated
  // Trigger on any active status (not just "listening") to catch [Finished] markers during AI speech
  useEffect(() => {
    const isActiveStatus = status === "listening" || status === "speaking" || status === "connected";
    if (supervisorAgentRef.current && isActiveStatus && transcripts.length > 0) {
      console.log('[LivePage] Notifying supervisor of transcript update:', {
        status,
        transcriptCount: transcripts.length,
        latestRole: transcripts[transcripts.length - 1]?.role,
        latestText: transcripts[transcripts.length - 1]?.text?.substring(0, 50),
      });
      supervisorAgentRef.current.onTranscriptsUpdated(transcripts);
    }
  }, [transcripts, status]);

  // Heartbeat: update duration and usage every minute
  // Skip heartbeat entirely in direct mode (user's own API key, no token tracking)
  useEffect(() => {
    if (!config?.meetingId || status === "idle" || status === "closed" || status === "error") {
      return;
    }

    // Skip heartbeat in direct mode - no token tracking needed
    if (isDirectMode) {
      console.log("[Conversation] Direct mode: skipping heartbeat (no token tracking)");
      return;
    }

    // Set start time when we first connect (includes reconnecting to keep timing)
    if (startTimeRef.current === null && (status === "connected" || status === "listening" || status === "speaking" || status === "reconnecting")) {
      startTimeRef.current = Date.now();
    }

    // Set up heartbeat interval (every 60 seconds)
    const sendHeartbeat = async () => {
      if (!config?.meetingId || startTimeRef.current === null) return;

      const durationSeconds = Math.floor((Date.now() - startTimeRef.current) / 1000);

      // Calculate incremental token usage since last heartbeat
      const usage = clientRef.current?.getTokenUsage();
      const currentTokens = usage?.totalTokenCount || 0;
      const currentPrompt = usage?.promptTokenCount || 0;
      const currentResponse = usage?.responseTokenCount || 0;

      const incrementalTokens = currentTokens - lastRecordedTokensRef.current;
      const incrementalPrompt = currentPrompt - lastRecordedPromptRef.current;
      const incrementalResponse = currentResponse - lastRecordedResponseRef.current;

      // Only include token usage if there are new tokens
      const tokenUsage = incrementalTokens > 0 ? {
        tokenType: 'gemini-live',
        tokenCount: incrementalTokens,
        promptTokenCount: incrementalPrompt,
        responseTokenCount: incrementalResponse,
      } : undefined;

      console.log("[Conversation] Sending heartbeat:", { meetingId: config.meetingId, durationSeconds, tokenUsage });

      try {
        const result = await meetingHeartbeat(config.meetingId, durationSeconds, tokenUsage);
        if (result.error) {
          console.error("[Conversation] Heartbeat failed:", result.error);
        } else {
          console.log("[Conversation] Heartbeat success:", result.data);
          // Update last recorded tokens on success
          if (tokenUsage) {
            lastRecordedTokensRef.current = currentTokens;
            lastRecordedPromptRef.current = currentPrompt;
            lastRecordedResponseRef.current = currentResponse;
          }

          // Check if user has insufficient tokens to continue
          if (result.data?.insufficientTokens) {
            console.warn("[Conversation] Insufficient tokens - ending session");
            setSessionWarning("Token 余额不足，对话将在30秒后结束...");

            // Give user 30 seconds warning, then end the call
            setTimeout(() => {
              if (clientRef.current) {
                handleEndCall();
              }
            }, 30000);
          } else if (result.data?.tokenBalance !== undefined && result.data.tokenBalance < 5000) {
            // Warn user when balance is getting low (less than 5000 tokens)
            setSessionWarning(`Token 余额较低: ${result.data.tokenBalance.toLocaleString()}`);
          }
        }
      } catch (err) {
        console.error("[Conversation] Heartbeat error:", err);
      }
    };

    // Clear any existing interval
    if (heartbeatIntervalRef.current) {
      clearInterval(heartbeatIntervalRef.current);
    }

    // Start heartbeat interval
    heartbeatIntervalRef.current = setInterval(sendHeartbeat, 60 * 1000);

    // Send first heartbeat after 1 minute (not immediately)
    return () => {
      if (heartbeatIntervalRef.current) {
        clearInterval(heartbeatIntervalRef.current);
        heartbeatIntervalRef.current = null;
      }
    };
  }, [config?.meetingId, status, isDirectMode]);

  // Track if conversation has actually started (has transcripts)
  useEffect(() => {
    if (transcripts.length > 0) {
      conversationStartedRef.current = true;
    }
  }, [transcripts]);

  // Handle page close/refresh - cleanup empty meetings or save progress
  useEffect(() => {
    if (!config?.meetingId) return;

    const meetingId = config.meetingId;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      const token = localStorage.getItem('auth_token');
      if (!token) return;

      const durationSeconds = startTimeRef.current
        ? Math.floor((Date.now() - startTimeRef.current) / 1000)
        : 0;

      // Use single beacon endpoint for cleanup
      // Backend will decide to delete (if empty) or complete (if has content)
      navigator.sendBeacon(
        `${API_BASE_URL}/api/meetings/${meetingId}/beacon-cleanup`,
        JSON.stringify({
          token,
          durationSeconds,
          action: conversationStartedRef.current ? 'complete' : 'delete'
        })
      );

      // Show confirmation dialog if conversation has content
      if (conversationStartedRef.current) {
        e.preventDefault();
        e.returnValue = '对话还在进行中，确定要离开吗？';
        return e.returnValue;
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [config?.meetingId]);

  const handleEndCall = useCallback(async () => {
    if (clientRef.current) {
      setIsEnding(true);
      setEndingStatus("正在结束对话...");

      // Stop supervisor agent first to prevent any more injections
      if (supervisorAgentRef.current) {
        supervisorAgentRef.current.stop();
        supervisorAgentRef.current = null;
      }

      let meetingId: string | undefined;
      let sessionTranscripts: TranscriptEntry[] = [];
      let durationSeconds = 0;
      let combinedAudioBlob: Blob | null = null;

      try {
        meetingId = clientRef.current.getMeetingId();
        const stopResult = await clientRef.current.stop();
        sessionTranscripts = stopResult.transcripts;
        durationSeconds = stopResult.durationSeconds;
        combinedAudioBlob = stopResult.combinedAudioBlob;
      } catch (err) {
        console.error("[Conversation] Failed to stop client:", err);
        // Try to get meetingId at least for partial completion
        meetingId = clientRef.current?.getMeetingId();
      }
      clientRef.current = null;

      // Linear Pipeline: Run post-conversation if enabled
      let finalTranscripts = sessionTranscripts;
      let voiceMemoData: { tag: string; title: string; content: string[] } | null = null;  // Track voice memo data for navigation

      // Run post-conversation if: agentMode is linear-pipeline AND post config exists (enabled defaults to true if not set)
      const shouldRunPost = config?.agentMode === 'linear-pipeline' &&
        config?.agentConfig?.post &&
        (config.agentConfig.post.enabled !== false) &&  // Only skip if explicitly disabled
        config.agentConfig.post.prompt;

      // Debug: log why post-conversation might not run
      console.log("[LinearPipeline] Post-conversation check:", {
        agentMode: config?.agentMode,
        isLinearPipeline: config?.agentMode === 'linear-pipeline',
        hasAgentConfig: !!config?.agentConfig,
        agentConfigType: config?.agentConfig?.type,
        hasPost: !!config?.agentConfig?.post,
        postEnabled: config?.agentConfig?.post?.enabled,
        hasPostPrompt: !!config?.agentConfig?.post?.prompt,
        shouldRunPost,
      });

      if (shouldRunPost) {
        setEndingStatus("正在生成对话总结...");
        console.log("[LinearPipeline] Running post-conversation stage...", {
          agentMode: config?.agentMode,
          hasPost: !!config?.agentConfig?.post,
          postEnabled: config?.agentConfig?.post?.enabled,
          hasPrompt: !!config?.agentConfig?.post?.prompt,
        });

        try {
          // Build transcript string
          const transcriptStr = sessionTranscripts
            .map(t => `${t.role === 'user' ? 'User' : 'AI'}: ${t.text}`)
            .join('\n');

          // Build prompt with placeholders replaced
          // We know agentConfig.post exists because shouldRunPost checked it
          const postConfig = config!.agentConfig!.post!;
          let postPrompt = postConfig.prompt || '';
          postPrompt = postPrompt.replace('{{CONVERSATION_TRANSCRIPT}}', transcriptStr);
          postPrompt = postPrompt.replace('{{USER_LANGUAGE}}', getLanguageLabel(userLanguage));
          postPrompt = postPrompt.replace('{{PRE_STAGE_OUTPUT}}', ''); // Pre-stage output not available in current implementation

          // Call the LLM - use direct API if user has their own API key
          const result = await generateLLMResponse({
            model: postConfig.model,
            prompt: postPrompt,
            apiKey: isDirectMode && userApiKey ? userApiKey : undefined,
          });

          if (result.data?.success && result.data.response) {
            console.log("[LinearPipeline] Post-conversation completed, summary length:", result.data.response.length);
            console.log("[LinearPipeline] Raw response (first 500 chars):", result.data.response.substring(0, 500));

            // Format the response - check if it's a voice memo JSON
            let formattedResponse = result.data.response;
            try {
              // Try to extract JSON from the response (might be wrapped in markdown code block)
              let jsonStr = result.data.response;
              const jsonMatch = jsonStr.match(/```json\s*([\s\S]*?)\s*```/);
              if (jsonMatch) {
                jsonStr = jsonMatch[1];
              }

              const parsed = JSON.parse(jsonStr);

              // Debug: log parsed JSON structure
              console.log("[LinearPipeline] Parsed JSON response:", {
                tag: parsed.tag,
                title: parsed.title,
                hasContent: !!parsed.content,
              });

              // Check if it's a structured memo format (has tag, title, and content)
              // Accept any tag format, not just '[voice memo]'
              if (parsed.tag && parsed.title && parsed.content) {
                // Check if this is a memo persona - if so, save data for memo page
                const isMemoPersona = config?.personaId && VOICE_MEMO_PERSONA_IDS.includes(config.personaId);
                console.log("[LinearPipeline] Memo persona check:", {
                  personaId: config?.personaId,
                  isInList: isMemoPersona,
                });
                if (isMemoPersona) {
                  voiceMemoData = {
                    tag: parsed.tag,
                    title: parsed.title,
                    content: Array.isArray(parsed.content) ? parsed.content : [parsed.content],
                  };
                  console.log("[LinearPipeline] Memo persona detected, saving for memo page:", parsed.title);
                }

                // Format as readable text for transcript
                const contentLines = Array.isArray(parsed.content)
                  ? parsed.content.map((item: string) => `• ${item}`).join('\n')
                  : parsed.content;
                formattedResponse = `📝 ${parsed.title}\n\n${contentLines}`;
                console.log("[LinearPipeline] Formatted memo:", parsed.title);
              }
            } catch (parseError) {
              // Not JSON or not voice memo format, use original response
              console.log("[LinearPipeline] Response is not voice memo JSON, using original. Error:", parseError);
            }

            // Append summary to transcripts
            const summaryEntry: TranscriptEntry = {
              role: 'assistant',
              text: `\n---\n📋 对话总结\n\n${formattedResponse}`,
              timestamp: Date.now(),
              startTime: sessionTranscripts.length > 0 ? sessionTranscripts[sessionTranscripts.length - 1].endTime : 0,
              endTime: sessionTranscripts.length > 0 ? sessionTranscripts[sessionTranscripts.length - 1].endTime : 0,
            };
            finalTranscripts = [...sessionTranscripts, summaryEntry];
            console.log("[LinearPipeline] Summary appended to transcripts");
          } else {
            console.error("[LinearPipeline] Post-conversation failed:", result.error || result.message);
          }
        } catch (err) {
          console.error("[LinearPipeline] Post-conversation error:", err);
        }
      }

      // Save session data to meeting if we have a meetingId
      if (meetingId) {
        try {
          // Skip token tracking in direct mode (user's own API key)
          let tokenUsage = undefined;
          if (!isDirectMode) {
            // Calculate final token usage (any tokens not yet recorded)
            const finalTokens = totalTokens - lastRecordedTokensRef.current;
            const finalPrompt = promptTokens - lastRecordedPromptRef.current;
            const finalResponse = responseTokens - lastRecordedResponseRef.current;

            console.log("[Token] End call token calculation:", {
              total: { current: totalTokens, last: lastRecordedTokensRef.current, final: finalTokens },
              prompt: { current: promptTokens, last: lastRecordedPromptRef.current, final: finalPrompt },
              response: { current: responseTokens, last: lastRecordedResponseRef.current, final: finalResponse },
            });

            tokenUsage = finalTokens > 0 ? {
              tokenType: 'gemini-live',
              tokenCount: finalTokens,
              promptTokenCount: finalPrompt,
              responseTokenCount: finalResponse,
            } : undefined;
          } else {
            console.log("[Conversation] Direct mode: skipping token tracking");
          }

          // First complete the meeting (transcripts are uploaded separately via uploadMeetingMedia)
          setEndingStatus("正在保存对话记录...");
          console.log("[Token] Calling completeMeeting with tokenUsage:", tokenUsage);
          await completeMeeting(meetingId, {
            durationSeconds,
            tokenUsage,
          });
          console.log("[Conversation] Meeting completed:", meetingId, tokenUsage ? `final tokens: ${tokenUsage.tokenCount}` : 'no token tracking');

          // Upload combined stereo recording and transcripts to R2
          // Skip upload if user has disabled upload_recordings in settings
          if (uploadRecordings && (combinedAudioBlob || finalTranscripts.length > 0)) {
            setEndingStatus("正在上传录音...");
            const uploadResult = await uploadMeetingMedia(meetingId, {
              combinedAudio: combinedAudioBlob,
              transcripts: finalTranscripts,
            });

            if (uploadResult.error) {
              console.error("[Conversation] Upload failed:", uploadResult.error);
            } else {
              console.log("[Conversation] Media uploaded:", uploadResult.data);
            }
          } else if (!uploadRecordings) {
            console.log("[Conversation] Upload disabled by user setting, skipping media upload");
          }
        } catch (err) {
          console.error("[Conversation] Failed to complete meeting:", err);
        }
      }

      // Navigate based purely on hardcoded persona ID - regardless of LLM response
      // This is outside the meetingId block to work in direct mode too
      const isVoiceMemoPersona = config?.personaId && VOICE_MEMO_PERSONA_IDS.includes(config.personaId);
      if (isVoiceMemoPersona) {
        // If we have voiceMemoData from LLM, pass it to memo page
        if (voiceMemoData) {
          sessionStorage.setItem("voiceMemoData", JSON.stringify(voiceMemoData));
          console.log("[Conversation] Voice memo persona - navigating with parsed data:", voiceMemoData.title);
        } else {
          console.log("[Conversation] Voice memo persona - navigating without parsed data");
        }
        router.push("/dashboard/memo");
        return;
      }
      router.push("/dashboard");
    }
  }, [router, totalTokens, promptTokens, responseTokens, config, userLanguage, isDirectMode, uploadRecordings, userApiKey]);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const newMuted = !prev;
      if (clientRef.current) {
        clientRef.current.setMuted(newMuted);
      }
      return newMuted;
    });
  }, []);

  // Build dynamic system prompt with current step details (for user-initiated skip)
  const buildDynamicSystemPrompt = useCallback((stepIndex: number): string => {
    if (!config?.baseSystemPrompt || !config?.lessonPlan) {
      return '';
    }

    const lessonSteps = config.lessonPlan.steps || [];
    const currentStep = lessonSteps[stepIndex];
    if (!currentStep) return '';

    // Build the dynamic content: lesson context + current step details
    const lessonContext = config.lessonPlan.live_api_context_summary || '';
    const stepInfo = `

## 当前步骤
**主题**: ${currentStep.topic}
**指令**: ${currentStep.instruction}

请按照当前步骤的指令引导用户完成学习。`;

    const dynamicContent = lessonContext + stepInfo;

    // Replace the placeholder with dynamic content
    return config.baseSystemPrompt.replace('{{PLANNER_GENERATED_SUMMARY}}', dynamicContent);
  }, [config]);

  // Handle skip step (user-initiated hard skip) - all state on frontend
  const handleSkipStep = useCallback(async () => {
    if (!config?.lessonPlan || isSkipping || supervisorStatus === "COMPLETE") {
      return;
    }

    const steps = config.lessonPlan.steps || [];
    const isLastStep = currentStageIndex >= steps.length - 1;

    if (isLastStep) {
      // Already at last step, mark as complete
      setSupervisorStatus("COMPLETE");
      const logEntry: SupervisorLogEntry = {
        id: crypto.randomUUID(),
        timestamp: new Date(),
        status: "COMPLETE",
        reason: "用户跳过：已是最后一步，课程完成",
      };
      setSupervisorLogs(prev => [...prev, logEntry]);
      return;
    }

    setIsSkipping(true);
    console.log("[Agent] User skipping step...");

    try {
      const newIndex = currentStageIndex + 1;
      const nextStep = steps[newIndex];

      // Update local state
      setCurrentStageIndex(newIndex);
      setCurrentStage(nextStep);
      setSupervisorStatus("NEXT");

      // Add log entry
      const logEntry: SupervisorLogEntry = {
        id: crypto.randomUUID(),
        timestamp: new Date(),
        status: "NEXT",
        reason: "用户跳过当前步骤",
        instruction: nextStep?.instruction,
      };
      setSupervisorLogs(prev => [...prev, logEntry]);

      // Inject next step instruction to Live API
      if (nextStep?.instruction && clientRef.current) {
        if (config.dynamicSystemInstruction && config.baseSystemPrompt) {
          // Dynamic mode: rebuild system prompt and reconnect
          const newSystemPrompt = buildDynamicSystemPrompt(newIndex);
          console.log("[Agent] Dynamic mode: updating system instruction for step", newIndex + 1);
          try {
            await clientRef.current.updateSystemInstruction(newSystemPrompt, '请继续');
          } catch (updateErr) {
            console.error("[Agent] Failed to update system instruction, falling back to clientContent:", updateErr);
            clientRef.current.sendClientContent(nextStep.instruction);
          }
        } else {
          // Original mode: inject via clientContent
          console.log("[Agent] Injecting skip instruction:", nextStep.instruction.substring(0, 50));
          clientRef.current.sendClientContent(nextStep.instruction);
        }
      }
    } catch (err) {
      console.error("[Agent] Skip error:", err);
    } finally {
      setIsSkipping(false);
    }
  }, [config, isSkipping, supervisorStatus, currentStageIndex, buildDynamicSystemPrompt]);

  // Handle skip task for Plan-Execute mode (user-initiated)
  const handleSkipTask = useCallback(() => {
    if (!planExecuteAgentRef.current || planExecuteStatus === "COMPLETE") {
      return;
    }

    const tasks = config?.plannerOutput?.tasks || [];
    const isLastTask = currentTaskIndex >= tasks.length - 1;

    if (isLastTask) {
      // Already at last task, mark as complete
      setPlanExecuteStatus("COMPLETE");
      console.log("[PlanExecute] User skipped last task, completing session");
      return;
    }

    console.log("[PlanExecute] User skipping task", currentTaskIndex + 1);
    planExecuteAgentRef.current.skipCurrentTask();
  }, [config?.plannerOutput?.tasks, currentTaskIndex, planExecuteStatus]);

  // Status display helpers
  const getStatusText = () => {
    switch (status) {
      case "idle":
        return "准备中";
      case "connecting":
        return "正在连接...";
      case "connected":
        return "已连接";
      case "listening":
        return "聆听中";
      case "speaking":
        return "AI 回复中";
      case "reconnecting":
        return "重连中...";
      case "error":
        return "连接错误";
      case "closed":
        return "已结束";
      default:
        return status;
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-slate-400">加载中...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center">
          <p className="text-slate-300 mb-4">请先登录</p>
          <Link href="/login" className="text-blue-400 hover:text-blue-300">
            前往登录
          </Link>
        </div>
      </div>
    );
  }

  if (error && status === "idle") {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center max-w-md">
          <div className="text-red-400 mb-4">{error}</div>
          <Link
            href="/conversation/start"
            className="text-blue-400 hover:text-blue-300"
          >
            返回重试
          </Link>
        </div>
      </div>
    );
  }

  // Check if ACP mode (has lesson plan with steps)
  const lessonSteps = config?.lessonPlan?.steps || [];
  const isACPMode = lessonSteps.length > 0;

  // Check if Plan-Execute mode (has planner output with tasks)
  const planExecuteTasks = config?.plannerOutput?.tasks || [];
  const isPlanExecuteMode = planExecuteTasks.length > 0;

  return (
    <div className="h-screen w-full bg-slate-950 flex flex-col overflow-hidden">
      {/* Main Layout - Three columns on desktop */}
      <div className={`flex-1 flex overflow-hidden relative ${isACPMode || isPlanExecuteMode ? 'md:flex-row' : ''} flex-col`}>

        {/* --- PANEL 1: COURSE PLAN (Left) - ACP Mode --- */}
        {isACPMode && showStagesPanel && (
          <div className="hidden md:flex w-1/4 border-r border-slate-800 bg-slate-950/30 flex-col min-h-0">
            <div className="p-4 border-b border-slate-800 shrink-0 bg-slate-950/50 backdrop-blur-sm">
              <div className="flex items-center gap-2 text-blue-400">
                <BookOpen className="w-5 h-5" />
                <h3 className="font-semibold">课程计划</h3>
                <span className="text-slate-500 text-sm ml-auto">
                  {currentStageIndex + 1}/{lessonSteps.length}
                </span>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 scroll-smooth">
              {lessonSteps.map((step, idx) => {
                const isCurrent = idx === currentStageIndex;
                const isDone = idx < currentStageIndex;
                const isExpanded = expandedStepIndex === idx;

                return (
                  <div
                    key={step.id || idx}
                    className={`rounded-xl border transition-all duration-300 ${
                      isCurrent
                        ? 'bg-blue-900/20 border-blue-500/50 shadow-lg shadow-blue-900/10 ring-1 ring-blue-500/30'
                        : isDone
                        ? 'bg-slate-900/20 border-green-900/30 opacity-70'
                        : 'bg-slate-900/30 border-slate-800 opacity-50'
                    }`}
                  >
                    {/* Header - clickable to expand */}
                    <div
                      onClick={() => setExpandedStepIndex(isExpanded ? null : idx)}
                      className="w-full p-4 text-left cursor-pointer hover:bg-white/5 transition-colors rounded-t-xl"
                    >
                      <div className="flex justify-between items-center mb-2">
                        <div className="flex items-center gap-2">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            isCurrent ? 'bg-blue-500 text-white' :
                            isDone ? 'bg-green-600 text-white' : 'bg-slate-700 text-slate-300'
                          }`}>
                            步骤 {idx + 1}
                          </span>
                          {isDone && (
                            <span className="flex items-center gap-1 text-green-500 text-[10px] font-medium uppercase tracking-wider">
                              <CheckCircle2 className="w-3 h-3" /> 完成
                            </span>
                          )}
                          {isCurrent && (
                            <span className="flex items-center gap-1 text-blue-400 text-[10px] font-medium uppercase tracking-wider animate-pulse">
                              当前
                            </span>
                          )}
                        </div>

                        {/* Expand/collapse icon */}
                        <div className="shrink-0">
                          {isExpanded ? (
                            <ChevronDown className={`w-4 h-4 ${isCurrent ? 'text-blue-300' : 'text-slate-500'}`} />
                          ) : (
                            <ChevronRight className={`w-4 h-4 ${isCurrent ? 'text-blue-300' : 'text-slate-500'}`} />
                          )}
                        </div>
                      </div>
                      <h4 className={`text-sm font-semibold ${isDone ? 'text-slate-400 line-through decoration-slate-600' : 'text-slate-200'}`}>
                        {step.topic}
                      </h4>
                    </div>

                    {/* Expanded instruction */}
                    {isExpanded && step.instruction && (
                      <div className="px-4 pb-4 pt-0 border-t border-slate-800/50">
                        <p className="text-xs text-slate-400 italic leading-relaxed mt-3">
                          {step.instruction}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Completion status */}
              {supervisorStatus === "COMPLETE" && (
                <div className="p-4 bg-emerald-900/20 border border-emerald-500/30 rounded-xl">
                  <p className="text-emerald-300 text-sm font-medium text-center">
                    🎉 课程已完成！
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* --- PANEL 1: TASK LIST (Left) - Plan-Execute Mode --- */}
        {isPlanExecuteMode && showStagesPanel && (
          <div className="hidden md:flex w-1/4 border-r border-slate-800 bg-slate-950/30 flex-col min-h-0">
            <div className="p-4 border-b border-slate-800 shrink-0 bg-slate-950/50 backdrop-blur-sm">
              <div className="flex items-center gap-2 text-purple-400">
                <ListChecks className="w-5 h-5" />
                <h3 className="font-semibold">任务列表</h3>
                <span className="text-slate-500 text-sm ml-auto">
                  {currentTaskIndex + 1}/{planExecuteTasks.length}
                </span>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 scroll-smooth">
              {planExecuteTasks.map((task, idx) => {
                const isCurrent = idx === currentTaskIndex;
                const isDone = idx < currentTaskIndex;
                const isExpanded = expandedStepIndex === idx;

                return (
                  <div
                    key={idx}
                    className={`rounded-xl border transition-all duration-300 ${
                      isCurrent
                        ? 'bg-purple-900/20 border-purple-500/50 shadow-lg shadow-purple-900/10 ring-1 ring-purple-500/30'
                        : isDone
                        ? 'bg-slate-900/20 border-green-900/30 opacity-70'
                        : 'bg-slate-900/30 border-slate-800 opacity-50'
                    }`}
                  >
                    {/* Header - clickable to expand */}
                    <div
                      onClick={() => setExpandedStepIndex(isExpanded ? null : idx)}
                      className="w-full p-4 text-left cursor-pointer hover:bg-white/5 transition-colors rounded-t-xl"
                    >
                      <div className="flex justify-between items-center mb-2">
                        <div className="flex items-center gap-2">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            isCurrent ? 'bg-purple-500 text-white' :
                            isDone ? 'bg-green-600 text-white' : 'bg-slate-700 text-slate-300'
                          }`}>
                            任务 {idx + 1}
                          </span>
                          {isDone && (
                            <span className="flex items-center gap-1 text-green-500 text-[10px] font-medium uppercase tracking-wider">
                              <CheckCircle2 className="w-3 h-3" /> 完成
                            </span>
                          )}
                          {isCurrent && (
                            <span className="flex items-center gap-1 text-purple-400 text-[10px] font-medium uppercase tracking-wider animate-pulse">
                              当前
                            </span>
                          )}
                        </div>

                        {/* Expand/collapse icon */}
                        <div className="shrink-0">
                          {isExpanded ? (
                            <ChevronDown className={`w-4 h-4 ${isCurrent ? 'text-purple-300' : 'text-slate-500'}`} />
                          ) : (
                            <ChevronRight className={`w-4 h-4 ${isCurrent ? 'text-purple-300' : 'text-slate-500'}`} />
                          )}
                        </div>
                      </div>
                      <h4 className={`text-sm font-semibold ${isDone ? 'text-slate-400 line-through decoration-slate-600' : 'text-slate-200'}`}>
                        {task.content.length > 60 ? task.content.substring(0, 60) + '...' : task.content}
                      </h4>
                    </div>

                    {/* Expanded instruction */}
                    {isExpanded && task.instructions && (
                      <div className="px-4 pb-4 pt-0 border-t border-slate-800/50">
                        <p className="text-xs text-slate-400 italic leading-relaxed mt-3">
                          {task.instructions}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Completion status */}
              {planExecuteStatus === "COMPLETE" && (
                <div className="p-4 bg-emerald-900/20 border border-emerald-500/30 rounded-xl">
                  <p className="text-emerald-300 text-sm font-medium text-center">
                    🎉 所有任务已完成！
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* --- PANEL 2: MAIN CHAT (Center) --- */}
        <div className={`flex-1 flex flex-col min-h-0 relative ${isACPMode || isPlanExecuteMode ? '' : 'w-full max-w-3xl mx-auto'}`}>

          {/* Header */}
          <div className="p-4 flex justify-between items-center shrink-0 z-20 border-b border-slate-800/50">
            <Link
              href="/conversation/start"
              className="text-xs text-slate-500 hover:text-white flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="w-3 h-3" /> 返回
            </Link>
            <h1 className="text-slate-200 font-medium">
              {config?.personaName || "AI 对话"}
            </h1>
            <div className="flex items-center gap-3">
              {/* Token Count */}
              {totalTokens > 0 && (
                <div
                  className="px-2 py-1 bg-slate-800 rounded text-xs font-mono text-slate-400"
                  title={`输入: ${(promptTokens / 1000).toFixed(1)}k | 输出: ${(responseTokens / 1000).toFixed(1)}k`}
                >
                  {(promptTokens / 1000).toFixed(1)}k↑ / {(responseTokens / 1000).toFixed(1)}k↓
                </div>
              )}
              {/* Status Badge */}
              <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium ${
                status === 'listening' || status === 'speaking' || status === 'connected'
                  ? 'bg-green-500/20 text-green-400'
                  : status === 'connecting' || status === 'reconnecting'
                  ? 'bg-yellow-500/20 text-yellow-400'
                  : 'bg-slate-800 text-slate-400'
              }`}>
                <div className={`w-2 h-2 rounded-full ${
                  status === 'listening' || status === 'speaking' || status === 'connected'
                    ? 'bg-green-500 animate-pulse'
                    : status === 'connecting' || status === 'reconnecting'
                    ? 'bg-yellow-500 animate-pulse'
                    : 'bg-slate-500'
                }`} />
                {getStatusText()}
              </div>
            </div>
          </div>

          {/* Visualizer (Fixed Height) */}
          <div className={`shrink-0 flex items-center justify-center transition-all duration-500 ${isACPMode ? 'h-48 border-b border-slate-800/50' : 'h-80'}`}>
            <Visualizer
              inputVolume={status === 'listening' ? 0.5 : 0}
              outputVolume={status === 'speaking' ? 0.7 : 0}
              isActive={status === 'connected' || status === 'listening' || status === 'speaking'}
              status={status}
            />
          </div>

          {/* Transcripts Area (Scrollable) */}
          <div
            ref={transcriptContainerRef}
            className="flex-1 overflow-y-auto p-4 space-y-4 scroll-smooth min-h-0"
          >
            {transcripts.length === 0 && status !== 'idle' && status !== 'connecting' && (
              <div className="text-center text-slate-600 text-sm mt-10 italic">
                准备就绪。请开始说话...
              </div>
            )}
            {transcripts.map((entry, i) => (
              <div key={i} className={`flex ${
                entry.type === 'tool_call' || entry.type === 'tool_response'
                  ? 'justify-center'
                  : entry.role === 'user' ? 'justify-end' : 'justify-start'
              }`}>
                <div className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm leading-relaxed ${
                  entry.role === 'user'
                    ? 'bg-blue-600 text-white rounded-br-sm'
                    : entry.type === 'thought'
                      ? 'bg-purple-900/50 text-purple-300 rounded-bl-sm italic border border-purple-700/50'
                      : entry.type === 'tool_call'
                        ? 'bg-amber-900/50 text-amber-300 rounded-lg border border-amber-700/50 text-center'
                        : entry.type === 'tool_response'
                          ? 'bg-green-900/50 text-green-300 rounded-lg border border-green-700/50 text-center'
                          : 'bg-slate-800 text-slate-200 rounded-bl-sm'
                }`}>
                  {entry.type === 'thought' && (
                    <span className="text-purple-400 text-xs font-medium mr-1">💭</span>
                  )}
                  <span className="whitespace-pre-wrap">{entry.text}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Session Warning Display */}
          {sessionWarning && (
            <div className="mx-4 mb-2 px-4 py-2 bg-yellow-500/20 border border-yellow-500/30 rounded-lg text-yellow-300 text-sm flex items-center gap-2">
              <div className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse" />
              {sessionWarning}
            </div>
          )}

          {/* Error Display */}
          {error && status !== "idle" && (
            <div className="mx-4 mb-2 px-4 py-2 bg-red-500/20 border border-red-500/30 rounded-lg text-red-300 text-sm">
              {error}
            </div>
          )}

          {/* Bottom Controls */}
          <div className="p-6 flex justify-center shrink-0 border-t border-slate-800/50 bg-slate-950/80 backdrop-blur-sm">
            {status === 'connected' || status === 'listening' || status === 'speaking' || status === 'reconnecting' ? (
              <div className="flex items-center gap-4">
                {/* Mute Button */}
                <button
                  onClick={handleToggleMute}
                  title={isMuted ? '取消静音' : '静音'}
                  className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${
                    isMuted
                      ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
                  }`}
                >
                  {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>

                {/* Skip Step Button (only show in ACP mode and not on last step) */}
                {isACPMode && supervisorStatus !== "COMPLETE" && currentStageIndex < (config?.lessonPlan?.steps?.length || 1) - 1 && (
                  <button
                    onClick={handleSkipStep}
                    disabled={isSkipping || isEnding}
                    title="跳过当前步骤"
                    className="w-12 h-12 rounded-full flex items-center justify-center transition-all bg-blue-500/20 text-blue-300 hover:bg-blue-500/30 border border-blue-500/30 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSkipping ? (
                      <div className="w-5 h-5 border-2 border-blue-300 border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <SkipForward className="w-5 h-5" />
                    )}
                  </button>
                )}

                {/* Skip Task Button (only show in Plan-Execute mode and not on last task) */}
                {isPlanExecuteMode && planExecuteStatus !== "COMPLETE" && currentTaskIndex < (config?.plannerOutput?.tasks?.length || 1) - 1 && (
                  <button
                    onClick={handleSkipTask}
                    disabled={isEnding}
                    title="跳过当前任务"
                    className="w-12 h-12 rounded-full flex items-center justify-center transition-all bg-purple-500/20 text-purple-300 hover:bg-purple-500/30 border border-purple-500/30 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <SkipForward className="w-5 h-5" />
                  </button>
                )}

                {/* End Session Button */}
                <button
                  onClick={handleEndCall}
                  disabled={isEnding}
                  className="group flex items-center gap-3 px-8 py-3 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 rounded-full transition-all shadow-lg shadow-red-900/20 disabled:opacity-50"
                >
                  {isEnding ? (
                    <div className="w-5 h-5 border-2 border-red-400 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Power className="w-5 h-5 group-hover:rotate-90 transition-transform" />
                  )}
                  <span className="font-semibold">{isEnding ? endingStatus || '结束中...' : '结束对话'}</span>
                </button>
              </div>
            ) : (
              <div className="text-center">
                <p className="text-slate-400 mb-4 text-sm">
                  {status === 'idle' && '准备中...'}
                  {status === 'connecting' && '正在连接...'}
                  {status === 'closed' && '对话已结束'}
                  {status === 'error' && '连接出错'}
                </p>
                {(status === 'closed' || status === 'error') && (
                  <Link
                    href="/conversation/start"
                    className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-full font-medium shadow-lg shadow-blue-900/20 transition-all"
                  >
                    返回重新开始
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>

        {/* --- PANEL 3: SUPERVISOR LOG (Right) --- */}
        {isACPMode && showSupervisorPanel && (
          <div className="hidden md:flex w-1/4 border-l border-slate-800 bg-slate-950/30 flex-col min-h-0">
            <div className="p-4 border-b border-slate-800 shrink-0 bg-slate-950/50 backdrop-blur-sm">
              <div className="flex items-center gap-2 text-purple-400">
                <Terminal className="w-5 h-5" />
                <h3 className="font-semibold">Supervisor 日志</h3>
              </div>
            </div>
            <div
              ref={supervisorLogRef}
              className="flex-1 overflow-y-auto p-4 space-y-3 scroll-smooth"
            >
              {supervisorLogs.length === 0 ? (
                <p className="text-slate-600 text-sm text-center mt-10">等待对话开始...</p>
              ) : (
                supervisorLogs.map((log) => (
                  <div
                    key={log.id}
                    className="bg-slate-900 border border-slate-800 rounded-lg p-3 text-sm space-y-2"
                  >
                    <div className="flex justify-between items-center">
                      <span className={`font-bold text-[10px] px-1.5 py-0.5 rounded uppercase ${
                        log.status === 'CONTINUE' ? 'bg-slate-700 text-slate-300' :
                        log.status === 'NEXT' ? 'bg-green-900 text-green-300' :
                        log.status === 'REDIRECT' ? 'bg-orange-900 text-orange-300' :
                        log.status === 'COMPLETE' ? 'bg-emerald-900 text-emerald-300' :
                        'bg-blue-900 text-blue-300'
                      }`}>
                        {log.status}
                      </span>
                      <span className="text-[10px] text-slate-600 font-mono">
                        {log.timestamp.toLocaleTimeString([], { minute: '2-digit', second: '2-digit' })}
                      </span>
                    </div>

                    <p className="text-slate-300 text-xs leading-relaxed">{log.reason}</p>

                    {log.instruction && (
                      <div className="mt-2 bg-slate-950/50 p-2.5 rounded border border-purple-500/20 shadow-inner">
                        <div className="text-[10px] text-slate-500 mb-1 uppercase tracking-wider font-semibold">注入指令:</div>
                        <p className="text-[11px] text-purple-300 font-mono break-words leading-relaxed">
                          {log.instruction.length > 150
                            ? log.instruction.substring(0, 150) + '...'
                            : log.instruction}
                        </p>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function LiveConversationPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-slate-400">加载中...</div>
      </div>
    }>
      <ConversationContent />
    </Suspense>
  );
}
