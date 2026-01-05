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
import { completeMeeting, uploadMeetingMedia, meetingHeartbeat, getYouTubeVideo, YouTubeCaption, YouTubeChapter, getSettings, getPreparedCaptions, getYouTubeCache, getPersona } from "@/lib/api";
import { PlanExecuteAgent, FINISH_TASK_TOOL, PlannerOutput, PlanExecuteTask, PlanExecuteStatus } from "@/lib/agent";
import { Mic, Power, ArrowLeft, ChevronDown, ChevronRight, MessageSquare, Play, Pause, Volume2, SkipForward, ListChecks, CheckCircle2, Languages, BookMarked, Maximize2, Minimize2, Subtitles, X } from "lucide-react";
import Link from "next/link";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "https://api.dolphone.us";

// YouTube Player API types
declare global {
  interface Window {
    YT: {
      Player: new (elementId: string, options: YTPlayerOptions) => YTPlayer;
      PlayerState: {
        PLAYING: number;
        PAUSED: number;
        ENDED: number;
        BUFFERING: number;
      };
    };
    onYouTubeIframeAPIReady: () => void;
  }
}

interface YTPlayerOptions {
  height?: string;
  width?: string;
  videoId: string;
  playerVars?: {
    autoplay?: number;
    controls?: number;
    rel?: number;
    modestbranding?: number;
    playsinline?: number;
  };
  events?: {
    onReady?: (event: YTPlayerEvent) => void;
    onStateChange?: (event: YTStateChangeEvent) => void;
    onError?: (event: YTPlayerEvent) => void;
  };
}

interface YTPlayer {
  playVideo: () => void;
  pauseVideo: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  getPlayerState: () => number;
  destroy: () => void;
}

interface YTPlayerEvent {
  target: YTPlayer;
}

interface YTStateChangeEvent {
  data: number;
  target: YTPlayer;
}

function YouTubeConversationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const { locale } = useLanguage();
  const { apiKey: userApiKey, isDirectMode } = useApiKey();

  // Live API states
  const [status, setStatus] = useState<GoogleLiveStatus>("idle");
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sessionWarning, setSessionWarning] = useState<string | null>(null);
  const [isEnding, setIsEnding] = useState(false);
  const [endingStatus, setEndingStatus] = useState<string>("");
  const [totalTokens, setTotalTokens] = useState(0);
  const [promptTokens, setPromptTokens] = useState(0);
  const [responseTokens, setResponseTokens] = useState(0);
  const [userLanguage, setUserLanguage] = useState<string>('');
  const [languageReady, setLanguageReady] = useState(false);
  const [uploadRecordings, setUploadRecordings] = useState<boolean>(true);

  // YouTube states
  const [videoId, setVideoId] = useState<string>("");
  const [videoTitle, setVideoTitle] = useState<string>("");
  const [captions, setCaptions] = useState<YouTubeCaption[]>([]);
  const [semanticCaptions, setSemanticCaptions] = useState<YouTubeCaption[]>([]);
  const [translatedCaptions, setTranslatedCaptions] = useState<YouTubeCaption[]>([]);
  const [chapters, setChapters] = useState<YouTubeChapter[]>([]);
  const [currentTime, setCurrentTime] = useState(0);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [isVideoLoaded, setIsVideoLoaded] = useState(false);
  const [isLoadingVideo, setIsLoadingVideo] = useState(false);
  const [isLoadingSemantic, setIsLoadingSemantic] = useState(false);
  const [isLoadingTranslation, setIsLoadingTranslation] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);

  // Explore mode (direct video ID access)
  const [isExploreMode, setIsExploreMode] = useState(false);
  const [captionTab, setCaptionTab] = useState<'original' | 'translated' | 'chapters'>('original');

  // Subtitle overlay mode: 'off' | 'original' | 'translated'
  const [subtitleMode, setSubtitleMode] = useState<'off' | 'original' | 'translated'>('translated');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const videoContainerRef = useRef<HTMLDivElement>(null);

  // Push-to-talk states (kept for backward compatibility)
  const [isPushToTalkActive, setIsPushToTalkActive] = useState(false);
  const [lastSentCaptionIndex, setLastSentCaptionIndex] = useState(-1);

  // Left panel visibility and tab selection
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [leftPanelTab, setLeftPanelTab] = useState<'tasks' | 'captions'>('tasks');
  // Keep legacy showCaptions for backward compatibility
  const [showCaptions, setShowCaptions] = useState(true);

  // Translation mode states
  const [isTranslationMode, setIsTranslationMode] = useState(false);
  const [translationCaptionIndex, setTranslationCaptionIndex] = useState(-1);
  const [isWaitingTranslation, setIsWaitingTranslation] = useState(false);
  const translationModeRef = useRef(false);  // Ref for use in callbacks
  const waitingTranslationRef = useRef(false);  // Ref for use in callbacks
  const translationCaptionIndexRef = useRef(-1);  // Ref to prevent duplicate sends before state updates
  const configLoadedRef = useRef(false);  // Ref to prevent double loading in React Strict Mode

  // Config from URL
  const [config, setConfig] = useState<{
    persona: string;
    systemPrompt: string;
    voice: string;
    personaName: string;
    meetingId?: string;
    videoId?: string;  // Pre-extracted video ID from task page
    // Plan-Execute mode
    planExecuteSessionId?: string;
    plannerOutput?: PlannerOutput;
    maxTaskTurns?: number;
  } | null>(null);

  // Plan-Execute states
  const [currentTaskIndex, setCurrentTaskIndex] = useState(0);
  const [currentTask, setCurrentTask] = useState<PlanExecuteTask | null>(null);
  const [planExecuteStatus, setPlanExecuteStatus] = useState<PlanExecuteStatus>('NEXT');
  const planExecuteAgentRef = useRef<PlanExecuteAgent | null>(null);

  const clientRef = useRef<GoogleLiveClient | null>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const transcriptContainerRef = useRef<HTMLDivElement>(null);
  const captionListRef = useRef<HTMLDivElement>(null);
  const startTimeRef = useRef<number | null>(null);
  const heartbeatIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastRecordedTokensRef = useRef<number>(0);
  const lastRecordedPromptRef = useRef<number>(0);
  const lastRecordedResponseRef = useRef<number>(0);
  const conversationStartedRef = useRef<boolean>(false);
  const connectionInitiatedRef = useRef<boolean>(false);
  const currentTimeIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Record token usage
  const recordTokenUsage = useCallback(async (reason: string) => {
    if (!config?.meetingId || !clientRef.current) return;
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
      if (!result.error) {
        lastRecordedTokensRef.current = usage.totalTokenCount;
        lastRecordedPromptRef.current = usage.promptTokenCount;
        lastRecordedResponseRef.current = usage.responseTokenCount;
      }
    } catch (err) {
      console.error(`[Token] Record error (${reason}):`, err);
    }
  }, [config?.meetingId, isDirectMode]);

  // Set language for non-logged-in users (use locale directly)
  useEffect(() => {
    if (!user && !authLoading && locale) {
      setUserLanguage(locale);
      setLanguageReady(true);
      console.log("[YouTube] Non-logged-in user, using locale:", locale);
    }
  }, [locale, user, authLoading]);

  // Fetch user settings for logged-in users
  useEffect(() => {
    if (!user || authLoading) return;

    getSettings().then((result) => {
      if (result.data?.language) {
        setUserLanguage(result.data.language);
      } else {
        setUserLanguage(locale || 'zh');
      }
      setLanguageReady(true);
      console.log("[YouTube] Logged-in user, language:", result.data?.language || locale);
      const shouldUpload = result.data?.upload_recordings !== false;
      setUploadRecordings(shouldUpload);
    }).catch(() => {
      setUserLanguage(locale || 'zh');
      setLanguageReady(true);
    });
  }, [user, authLoading, locale]);

  // Initialize config from URL or sessionStorage
  useEffect(() => {
    // Prevent double execution in React Strict Mode
    if (configLoadedRef.current) return;

    // Check for explore mode (direct video ID access)
    const directVideoId = searchParams.get("v");
    if (directVideoId) {
      console.log("[YouTube] Explore mode: direct video ID:", directVideoId);
      configLoadedRef.current = true;
      setIsExploreMode(true);
      setVideoId(directVideoId);

      // Fetch persona prompt from API
      const EXPLORE_PERSONA_ID = "b56ae4f7-7b4a-4291-9728-1911ab6666fd";
      const fallbackConfig = {
        persona: 'interpreter',
        systemPrompt: 'You are a helpful English learning assistant. Help users understand the video content and practice their English skills.',
        voice: 'Kore',
        personaName: 'English Learning Assistant',
      };

      getPersona(EXPLORE_PERSONA_ID).then((result) => {
        if (result.data?.persona) {
          const persona = result.data.persona;
          console.log("[YouTube] Explore mode: loaded persona:", persona.name);
          setConfig({
            persona: persona.id,
            systemPrompt: persona.prompt || fallbackConfig.systemPrompt,
            voice: persona.voice || fallbackConfig.voice,
            personaName: persona.name || fallbackConfig.personaName,
          });
        } else {
          console.error("[YouTube] Failed to load explore persona:", result.error);
          setConfig(fallbackConfig);
        }
      }).catch((err) => {
        console.error("[YouTube] Error fetching explore persona:", err);
        setConfig(fallbackConfig);
      });
      return;
    }

    // First try to load from session ID (new shorter URL format)
    const sessionId = searchParams.get("s");
    if (sessionId) {
      console.log("[YouTube] Loading config from sessionStorage:", sessionId);
      const storedConfig = sessionStorage.getItem(`convSession_${sessionId}`);
      if (storedConfig) {
        try {
          const parsed = JSON.parse(storedConfig);
          console.log("[YouTube] Loaded config from sessionStorage");
          configLoadedRef.current = true;  // Mark as loaded before removing
          setConfig(parsed);
          if (parsed.videoId) {
            setVideoId(parsed.videoId);
          }
          // Clean up sessionStorage after loading
          sessionStorage.removeItem(`convSession_${sessionId}`);
          return;
        } catch (err) {
          console.error("[YouTube] Failed to parse sessionStorage config:", err);
        }
      }
      setError("Session expired. Please start again.");
      return;
    }

    // Fallback: try legacy config parameter for backward compatibility
    const configParam = searchParams.get("config");
    if (!configParam) {
      setError("Missing configuration");
      return;
    }

    try {
      let configStr = configParam;
      try {
        configStr = decodeURIComponent(configParam);
      } catch {
        // Already decoded
      }
      const parsed = JSON.parse(configStr);

      // Load Plan-Execute session data from sessionStorage if available
      if (parsed.planExecuteSessionId && !parsed.plannerOutput) {
        console.log("[YouTube] Loading Plan-Execute session data from sessionStorage:", parsed.planExecuteSessionId);
        const storedData = sessionStorage.getItem(`peSession_${parsed.planExecuteSessionId}`);
        if (storedData) {
          try {
            const sessionData = JSON.parse(storedData);
            console.log("[YouTube] Loaded Plan-Execute session data");
            parsed.plannerOutput = sessionData.plannerOutput;
            parsed.systemPrompt = sessionData.systemPrompt || parsed.systemPrompt;
            parsed.maxTaskTurns = sessionData.maxTaskTurns || 10;
          } catch (err) {
            console.error("[YouTube] Failed to parse Plan-Execute session data:", err);
          }
        }
      }

      setConfig(parsed);

      // If video ID is directly provided, use it
      if (parsed.videoId) {
        setVideoId(parsed.videoId);
      }
    } catch (err) {
      console.error("[YouTube] Failed to parse config:", err);
      setError("Configuration parsing failed");
    }
  }, [searchParams, userLanguage]);

  // Load YouTube IFrame API
  useEffect(() => {
    if (typeof window.YT !== 'undefined') return;

    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    const firstScriptTag = document.getElementsByTagName('script')[0];
    firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);
  }, []);

  // Load video and captions when videoId changes
  const loadVideo = useCallback(async () => {
    if (!videoId) return;

    setIsLoadingVideo(true);
    setVideoError(null);

    try {
      // In explore mode
      if (isExploreMode) {
        setIsLoadingSemantic(true);
        setIsLoadingTranslation(true);

        const targetLang = userLanguage.split('-')[0] || 'zh';

        // Non-logged-in users can only view cached data (no LLM calls)
        if (!user) {
          console.log("[YouTube] Explore mode (cache only) - Non-logged-in user");
          const cacheResult = await getYouTubeCache(videoId);

          if (cacheResult.error) {
            setVideoError(cacheResult.error);
            setIsLoadingSemantic(false);
            setIsLoadingTranslation(false);
            return;
          }

          if (cacheResult.data?.video) {
            const video = cacheResult.data.video;
            setVideoTitle(video.title);
            setChapters(video.chapters || []);

            // Use translations if available for user's language
            const translations = video.translations || {};
            if (translations[targetLang] && translations[targetLang].length > 0) {
              setTranslatedCaptions(translations[targetLang]);
              setSemanticCaptions(video.semantic_captions || []);
              setCaptions(video.semantic_captions || video.captions || []);
              console.log("[YouTube] Cache mode - Using translation:", targetLang,
                "Translated:", translations[targetLang].length);
            } else if (video.semantic_captions && video.semantic_captions.length > 0) {
              setSemanticCaptions(video.semantic_captions);
              setTranslatedCaptions([]);
              setCaptions(video.semantic_captions);
              console.log("[YouTube] Cache mode - Using semantic captions:", video.semantic_captions.length);
            } else {
              setCaptions(video.captions || []);
              setSemanticCaptions([]);
              setTranslatedCaptions([]);
              console.log("[YouTube] Cache mode - Using original captions:", video.captions?.length || 0);
            }
            console.log("[YouTube] Cache mode - Video:", video.title, "Chapters:", video.chapters?.length || 0);
          } else {
            setVideoError("This video is not available. Please try another video.");
          }

          setIsLoadingSemantic(false);
          setIsLoadingTranslation(false);
        } else {
          // Logged-in users can use LLM for translation
          console.log("[YouTube] Explore mode (with LLM) - Logged-in user");
          const result = await getPreparedCaptions(videoId, targetLang);

          if (result.error) {
            setVideoError(result.error);
            setIsLoadingSemantic(false);
            setIsLoadingTranslation(false);
            return;
          }

          if (result.data) {
            setVideoTitle(result.data.video.title);
            setSemanticCaptions(result.data.semantic_captions);
            setTranslatedCaptions(result.data.translated_captions);
            setChapters(result.data.video.chapters || []);
            // Use semantic captions as the main captions for navigation
            setCaptions(result.data.semantic_captions);
            console.log("[YouTube] Explore mode - Video:", result.data.video.title,
              "Semantic:", result.data.semantic_captions.length,
              "Translated:", result.data.translated_captions.length,
              "Chapters:", result.data.video.chapters?.length || 0,
              "Cached:", result.data.cached);
          }

          setIsLoadingSemantic(false);
          setIsLoadingTranslation(false);
        }
      } else {
        // Normal mode: fetch video and captions from our service
        const result = await getYouTubeVideo(videoId, userLanguage.split('-')[0]);

        if (result.error) {
          setVideoError(result.error);
          return;
        }

        if (result.data?.video) {
          setVideoTitle(result.data.video.title);
          setCaptions(result.data.video.captions || []);
          setChapters(result.data.video.chapters || []);
          console.log("[YouTube] Video loaded:", result.data.video.title, "Captions:", result.data.video.captions?.length || 0, "Chapters:", result.data.video.chapters?.length || 0);
        }
      }

      // Initialize YouTube player
      const initPlayer = () => {
        if (playerRef.current) {
          playerRef.current.destroy();
        }

        playerRef.current = new window.YT.Player('youtube-player', {
          height: '100%',
          width: '100%',
          videoId: videoId,
          playerVars: {
            autoplay: 0,
            controls: 1,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
          },
          events: {
            onReady: () => {
              console.log("[YouTube] Player ready");
              setIsVideoLoaded(true);
            },
            onStateChange: (event: YTStateChangeEvent) => {
              if (event.data === window.YT.PlayerState.PLAYING) {
                setIsVideoPlaying(true);
              } else {
                setIsVideoPlaying(false);
              }
            },
            onError: (event: YTPlayerEvent) => {
              console.error("[YouTube] Player error:", event);
              setVideoError("Failed to load video");
            },
          },
        });
      };

      // Wait for YT API to be ready
      if (typeof window.YT !== 'undefined' && window.YT.Player) {
        initPlayer();
      } else {
        window.onYouTubeIframeAPIReady = initPlayer;
      }

    } catch (err) {
      console.error("[YouTube] Load error:", err);
      setVideoError("Failed to load video");
    } finally {
      setIsLoadingVideo(false);
    }
  }, [videoId, userLanguage, isExploreMode, user]);

  useEffect(() => {
    // Wait for language settings to be ready before loading video
    if (videoId && languageReady) {
      console.log("[YouTube] Language ready, loading video with language:", userLanguage);
      loadVideo();
    }
  }, [videoId, languageReady, loadVideo]);

  // Track current time for caption highlighting
  useEffect(() => {
    if (isVideoPlaying && playerRef.current) {
      currentTimeIntervalRef.current = setInterval(() => {
        if (playerRef.current) {
          setCurrentTime(playerRef.current.getCurrentTime());
        }
      }, 100);
    } else if (currentTimeIntervalRef.current) {
      clearInterval(currentTimeIntervalRef.current);
    }

    return () => {
      if (currentTimeIntervalRef.current) {
        clearInterval(currentTimeIntervalRef.current);
      }
    };
  }, [isVideoPlaying]);

  // Auto-scroll captions
  useEffect(() => {
    if (!captionListRef.current || captions.length === 0) return;

    const currentCaptionIndex = captions.findIndex(
      (cap) => currentTime >= cap.start && currentTime < cap.start + cap.duration
    );

    if (currentCaptionIndex >= 0) {
      const captionElement = captionListRef.current.children[currentCaptionIndex] as HTMLElement;
      if (captionElement) {
        captionElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [currentTime, captions]);

  // Translation mode: monitor caption timing and trigger translation
  useEffect(() => {
    // Only process in translation mode when video is playing and not waiting for translation
    // Use ref for waitingTranslation check to prevent race conditions
    if (!isTranslationMode || !isVideoPlaying || waitingTranslationRef.current || captions.length === 0) {
      return;
    }

    // Find current caption
    const currentCaptionIdx = captions.findIndex(
      (cap) => currentTime >= cap.start && currentTime < cap.start + cap.duration
    );

    // Skip if no current caption or already processed this caption
    // Use ref for immediate check to prevent duplicate sends before state updates
    if (currentCaptionIdx < 0 || currentCaptionIdx <= translationCaptionIndexRef.current) {
      return;
    }

    const currentCaption = captions[currentCaptionIdx];
    const captionEndTime = currentCaption.start + currentCaption.duration;

    // Check if we're near the end of this caption (within 200ms tolerance)
    if (currentTime >= captionEndTime - 0.2) {
      // IMMEDIATELY update ref to prevent duplicate sends (before async state updates)
      translationCaptionIndexRef.current = currentCaptionIdx;
      waitingTranslationRef.current = true;

      console.log(`[YouTube] Translation mode: caption ${currentCaptionIdx} ended, sending for translation`);

      // Update state (async, for UI updates)
      setTranslationCaptionIndex(currentCaptionIdx);
      setIsWaitingTranslation(true);

      // Pause video
      if (playerRef.current) {
        playerRef.current.pauseVideo();
      }

      // Send caption to Live API for translation
      if (clientRef.current && status === 'listening') {
        // Get human-readable language name
        const languageNames: Record<string, string> = {
          'en': 'English',
          'zh': '中文 (Chinese)',
          'zh-CN': '中文 (Chinese)',
          'ja': '日本語 (Japanese)',
          'ko': '한국어 (Korean)',
          'es': 'Español (Spanish)',
          'fr': 'Français (French)',
          'de': 'Deutsch (German)',
        };
        const targetLanguage = languageNames[userLanguage] || userLanguage || 'English';

        const translationRequest = JSON.stringify({
          instructions: `把给定内容翻译并用${targetLanguage}读出`,
          content: currentCaption.text
        });

        const sent = clientRef.current.sendClientContent(translationRequest, 'user');
        console.log(`[YouTube] Translation request sent:`, sent, `caption: "${currentCaption.text.substring(0, 50)}..."`);
      }
    }
  }, [currentTime, captions, isTranslationMode, isVideoPlaying, status, userLanguage]);

  // Sync translation mode ref with state - ONLY when isTranslationMode changes
  // DO NOT include currentTime in deps - that would reset the index on every time update!
  const prevTranslationModeRef = useRef(false);
  useEffect(() => {
    translationModeRef.current = isTranslationMode;

    // Only reset when translation mode is TURNED ON (false -> true)
    if (isTranslationMode && !prevTranslationModeRef.current) {
      // Find current caption index to start from
      const currentIdx = captions.findIndex(
        (cap) => currentTime >= cap.start && currentTime < cap.start + cap.duration
      );
      const startIdx = currentIdx >= 0 ? currentIdx - 1 : -1;
      setTranslationCaptionIndex(startIdx);
      translationCaptionIndexRef.current = startIdx;
      waitingTranslationRef.current = false;
      console.log(`[YouTube] Translation mode ON, starting from caption index: ${startIdx}`);
    } else if (!isTranslationMode && prevTranslationModeRef.current) {
      // Reset refs when turning OFF (true -> false)
      translationCaptionIndexRef.current = -1;
      waitingTranslationRef.current = false;
      console.log("[YouTube] Translation mode OFF, refs reset");
    }

    prevTranslationModeRef.current = isTranslationMode;
  }, [isTranslationMode, captions, currentTime]);

  // Start Live API connection when video is loaded
  const startLiveConnection = useCallback(async () => {
    if (!config || connectionInitiatedRef.current || clientRef.current) {
      return;
    }

    if (!config.systemPrompt) {
      console.error('[YouTube] No systemPrompt available');
      setError("Missing system prompt");
      return;
    }

    connectionInitiatedRef.current = true;

    try {
      const client = new GoogleLiveClient({
        config: {
          backendUrl: API_BASE_URL,
          systemPrompt: config.systemPrompt,  // Pre-stage context already included from task page
          voice: config.voice,
          userLanguage: userLanguage,
          responseModality: 'AUDIO',
          directApiKey: userApiKey || undefined,
          // Add tools for Plan-Execute mode
          tools: config.plannerOutput ? [FINISH_TASK_TOOL] : undefined,
          // Disable automatic VAD for push-to-talk mode
          disableAutoVAD: true,
        },
        meetingId: config.meetingId,
        onStatusChange: (newStatus) => {
          setStatus(newStatus);
          if (newStatus === "connected" || newStatus === "listening") {
            setSessionWarning(null);
          }
          if (newStatus === "reconnecting") {
            recordTokenUsage("session_reset");
          }
          // Start Plan-Execute agent when listening
          if (newStatus === "listening" && planExecuteAgentRef.current) {
            planExecuteAgentRef.current.start();
          }
        },
        onTranscript: (entry) => {
          setTranscripts((prev) => [...prev, entry]);

          // Translation mode: resume video when AI finishes speaking
          // Note: TranscriptEntry uses 'assistant' role (not 'model') and 'speech' type for spoken responses
          if (entry.role === 'assistant' && entry.type === 'speech' && translationModeRef.current && waitingTranslationRef.current) {
            console.log("[YouTube] Translation complete, resuming video");
            waitingTranslationRef.current = false;
            setIsWaitingTranslation(false);
            // Resume video playback
            if (playerRef.current) {
              playerRef.current.playVideo();
            }
          }
        },
        onError: (err) => {
          console.error("[YouTube] Live API Error:", err);
          setError(err.message);
        },
        onSessionWarning: (_secondsLeft, message) => {
          setSessionWarning(message);
          setTimeout(() => setSessionWarning(null), 5000);
        },
        onUsageMetadata: (usage) => {
          setTotalTokens(usage.totalTokenCount);
          setPromptTokens(usage.promptTokenCount);
          setResponseTokens(usage.responseTokenCount);
        },
        // Handle tool calls from Live API (Plan-Execute mode)
        onToolCall: config.plannerOutput
          ? async (functionCalls: FunctionCall[]): Promise<FunctionResponse[]> => {
              // Add visual indicator for tool call in transcript
              for (const call of functionCalls) {
                if (call.name === 'finish_task') {
                  const toolCallEntry: TranscriptEntry = {
                    role: 'assistant',
                    text: '\u2705',  // Checkmark emoji
                    timestamp: Date.now(),
                    startTime: Date.now(),
                    endTime: Date.now(),
                    type: 'tool_call' as TranscriptEntry['type'],
                  };
                  setTranscripts((prev) => [...prev, toolCallEntry]);
                }
              }

              // Route to Plan-Execute agent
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

      // Create Plan-Execute Agent if planner output is provided
      if (config.plannerOutput) {
        const agent = new PlanExecuteAgent({
          client,
          plannerOutput: config.plannerOutput,
          maxTaskTurns: config.maxTaskTurns || 10,
          onTaskChange: (index, task) => {
            setCurrentTaskIndex(index);
            setCurrentTask(task);
            console.log("[YouTube PlanExecute] Task change:", index + 1, task.content.substring(0, 50));
          },
          onStatusChange: (status, taskNumber, totalTasks) => {
            console.log("[YouTube PlanExecute] Status:", status, `(${taskNumber}/${totalTasks})`);
            setPlanExecuteStatus(status);
          },
          onTaskInjected: (taskJson) => {
            console.log("[YouTube PlanExecute] Task injected:", taskJson.substring(0, 80));
          },
          onComplete: () => {
            console.log("[YouTube PlanExecute] All tasks completed");
          },
          onError: (err) => {
            console.error("[YouTube PlanExecute] Error:", err);
          },
        });
        planExecuteAgentRef.current = agent;
        console.log("[YouTube] PlanExecuteAgent created with", config.plannerOutput.tasks?.length, "tasks");
      }

      // Start muted - audio only sent when push-to-talk is active
      await client.start();
      client.setMuted(true);
      console.log("[YouTube] Live API connected, muted by default");

    } catch (err) {
      console.error("[YouTube] Failed to start Live API:", err);
      setError((err as Error).message);
      connectionInitiatedRef.current = false;
    }
  }, [config, userLanguage, userApiKey, recordTokenUsage]);

  // Connect to Live API only when translation mode is enabled
  // Disconnect when translation mode is disabled
  useEffect(() => {
    if (isTranslationMode && isVideoLoaded && !connectionInitiatedRef.current) {
      console.log("[YouTube] Translation mode enabled, connecting Live API...");
      startLiveConnection();
    } else if (!isTranslationMode && clientRef.current) {
      console.log("[YouTube] Translation mode disabled, disconnecting Live API...");
      // Stop plan-execute agent if running
      if (planExecuteAgentRef.current) {
        planExecuteAgentRef.current.stop();
        planExecuteAgentRef.current = null;
      }
      // Disconnect Live API
      clientRef.current.stop().catch(console.error);
      clientRef.current = null;
      connectionInitiatedRef.current = false;
      setStatus("idle");
    }
  }, [isTranslationMode, isVideoLoaded, startLiveConnection]);

  // Fullscreen change detection
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, []);

  // Toggle fullscreen
  const toggleFullscreen = useCallback(() => {
    if (!videoContainerRef.current) return;

    if (!document.fullscreenElement) {
      videoContainerRef.current.requestFullscreen?.() ||
        (videoContainerRef.current as HTMLDivElement & { webkitRequestFullscreen?: () => void }).webkitRequestFullscreen?.();
    } else {
      document.exitFullscreen?.() ||
        (document as Document & { webkitExitFullscreen?: () => void }).webkitExitFullscreen?.();
    }
  }, []);

  // Cycle subtitle mode: off -> original -> translated -> off
  const cycleSubtitleMode = useCallback(() => {
    setSubtitleMode((prev) => {
      if (prev === 'off') return 'original';
      if (prev === 'original') return translatedCaptions.length > 0 ? 'translated' : 'off';
      return 'off';
    });
  }, [translatedCaptions.length]);

  // Get current caption text based on subtitle mode and currentTime
  const getCurrentCaption = useCallback(() => {
    if (subtitleMode === 'off') return null;

    const captionsToUse = subtitleMode === 'translated' && translatedCaptions.length > 0
      ? translatedCaptions
      : (semanticCaptions.length > 0 ? semanticCaptions : captions);

    const currentCaption = captionsToUse.find(
      (cap) => currentTime >= cap.start && currentTime < cap.start + cap.duration
    );

    return currentCaption?.text || null;
  }, [subtitleMode, translatedCaptions, semanticCaptions, captions, currentTime]);

  // Component unmount cleanup
  useEffect(() => {
    return () => {
      if (currentTimeIntervalRef.current) {
        clearInterval(currentTimeIntervalRef.current);
      }
      if (playerRef.current) {
        playerRef.current.destroy();
      }
      // Stop plan-execute agent
      if (planExecuteAgentRef.current) {
        planExecuteAgentRef.current.stop();
        planExecuteAgentRef.current = null;
      }
      if (clientRef.current) {
        clientRef.current.stop().catch(console.error);
        clientRef.current = null;
      }
      connectionInitiatedRef.current = false;
    };
  }, []);

  // Auto-scroll transcripts
  useEffect(() => {
    if (transcriptContainerRef.current) {
      transcriptContainerRef.current.scrollTop = transcriptContainerRef.current.scrollHeight;
    }
  }, [transcripts]);

  // Heartbeat for token tracking
  useEffect(() => {
    if (!config?.meetingId || status === "idle" || status === "closed" || status === "error") {
      return;
    }

    if (isDirectMode) {
      return;
    }

    if (startTimeRef.current === null && (status === "connected" || status === "listening" || status === "speaking")) {
      startTimeRef.current = Date.now();
    }

    heartbeatIntervalRef.current = setInterval(async () => {
      if (!config?.meetingId || startTimeRef.current === null) return;

      const durationSeconds = Math.floor((Date.now() - startTimeRef.current) / 1000);
      const usage = clientRef.current?.getTokenUsage();
      const incrementalTokens = (usage?.totalTokenCount || 0) - lastRecordedTokensRef.current;

      const tokenUsage = incrementalTokens > 0 ? {
        tokenType: 'gemini-live',
        tokenCount: incrementalTokens,
        promptTokenCount: (usage?.promptTokenCount || 0) - lastRecordedPromptRef.current,
        responseTokenCount: (usage?.responseTokenCount || 0) - lastRecordedResponseRef.current,
      } : undefined;

      try {
        const result = await meetingHeartbeat(config.meetingId, durationSeconds, tokenUsage);
        if (!result.error && tokenUsage) {
          lastRecordedTokensRef.current = usage?.totalTokenCount || 0;
          lastRecordedPromptRef.current = usage?.promptTokenCount || 0;
          lastRecordedResponseRef.current = usage?.responseTokenCount || 0;
        }
      } catch (err) {
        console.error("[YouTube] Heartbeat error:", err);
      }
    }, 60 * 1000);

    return () => {
      if (heartbeatIntervalRef.current) {
        clearInterval(heartbeatIntervalRef.current);
      }
    };
  }, [config?.meetingId, status, isDirectMode]);

  // Track conversation started
  useEffect(() => {
    if (transcripts.length > 0) {
      conversationStartedRef.current = true;
    }
  }, [transcripts]);

  // Get captions up to current time that haven't been sent yet
  const getIncrementalCaptions = useCallback(() => {
    if (!playerRef.current || captions.length === 0) return "";

    const currentPlayerTime = playerRef.current.getCurrentTime();
    const newCaptions: string[] = [];

    for (let i = lastSentCaptionIndex + 1; i < captions.length; i++) {
      if (captions[i].start <= currentPlayerTime) {
        newCaptions.push(captions[i].text);
        setLastSentCaptionIndex(i);
      } else {
        break;
      }
    }

    return newCaptions.join(" ");
  }, [captions, lastSentCaptionIndex]);

  // Push-to-talk handlers (manual VAD mode)
  // In manual VAD mode, we control when user is speaking via activityStart/activityEnd
  // Flow: activityStart → send audio → activityEnd
  // Note: Don't send clientContent in this flow - it can confuse the API
  // IMPORTANT: Track activityStarted to prevent orphaned activityEnd messages
  const activityStartedRef = useRef(false);

  const handlePushToTalkStart = useCallback(() => {
    console.log("[YouTube] handlePushToTalkStart called - status:", status, "activityStarted:", activityStartedRef.current);

    // Don't allow push-to-talk if not in listening state
    if (status !== 'listening') {
      console.log("[YouTube] Push-to-talk start ignored - not in listening state:", status);
      return;
    }

    if (!clientRef.current) {
      console.log("[YouTube] Push-to-talk start ignored - no client");
      return;
    }

    // Prevent duplicate starts
    if (activityStartedRef.current) {
      console.log("[YouTube] Push-to-talk start ignored - already active");
      return;
    }

    // 1. Send caption context BEFORE activityStart (as system context)
    // This gives the AI knowledge of what the user has watched
    const incrementalCaptions = getIncrementalCaptions();
    if (incrementalCaptions && clientRef.current) {
      const contextMessage = JSON.stringify({
        type: "video_context",
        instructions: "The user is watching a YouTube video. Below is the transcript of what they have watched so far. Use this context to understand their questions.",
        content: incrementalCaptions
      });
      const contextSent = clientRef.current.sendClientContent(contextMessage, 'user');
      console.log("[YouTube] Caption context sent:", contextSent, "length:", incrementalCaptions.length);
    }

    // 2. Signal activity start (manual VAD) - tells API user is about to speak
    const sent = clientRef.current.sendActivityStart();
    if (!sent) {
      console.log("[YouTube] Push-to-talk start failed - could not send activityStart (WebSocket not ready)");
      return;
    }

    // 3. Only update state after successful send
    activityStartedRef.current = true;
    setIsPushToTalkActive(true);

    // 4. Pause YouTube
    if (playerRef.current && isVideoPlaying) {
      playerRef.current.pauseVideo();
    }

    // 5. Unmute to start sending audio
    clientRef.current.setMuted(false);
    console.log("[YouTube] Push-to-talk started successfully");
  }, [status, isVideoPlaying, getIncrementalCaptions]);

  const handlePushToTalkEnd = useCallback(() => {
    console.log("[YouTube] handlePushToTalkEnd called - activityStarted:", activityStartedRef.current);

    // Only process if we actually started an activity
    if (!activityStartedRef.current) {
      console.log("[YouTube] Push-to-talk end ignored - no active session");
      setIsPushToTalkActive(false);
      return;
    }

    if (!clientRef.current) {
      console.log("[YouTube] Push-to-talk end - no client, resetting state");
      activityStartedRef.current = false;
      setIsPushToTalkActive(false);
      return;
    }

    // 1. Mute FIRST to stop sending audio
    clientRef.current.setMuted(true);

    // 2. Signal activity end (manual VAD) - tells API user finished speaking
    // API will now process the audio and generate a response
    const sent = clientRef.current.sendActivityEnd();

    // 3. Reset state regardless of send success
    activityStartedRef.current = false;
    setIsPushToTalkActive(false);

    if (sent) {
      console.log("[YouTube] Push-to-talk ended successfully");
    } else {
      console.log("[YouTube] Push-to-talk ended but activityEnd send failed (WebSocket may have closed)");
    }

    // Note: Don't send clientContent after activityEnd - it can interfere with API processing
    // The AI will respond based on user's speech alone
  }, []);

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
      console.log("[YouTube PlanExecute] User skipped last task, completing session");
      return;
    }

    console.log("[YouTube PlanExecute] User skipping task", currentTaskIndex + 1);
    planExecuteAgentRef.current.skipCurrentTask();
  }, [config?.plannerOutput?.tasks, currentTaskIndex, planExecuteStatus]);

  // Handle end call
  const handleEndCall = useCallback(async () => {
    if (clientRef.current) {
      setIsEnding(true);
      setEndingStatus("Ending conversation...");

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
        console.error("[YouTube] Failed to stop client:", err);
        meetingId = clientRef.current?.getMeetingId();
      }
      clientRef.current = null;

      // Stop video
      if (playerRef.current) {
        playerRef.current.pauseVideo();
      }

      // Save session data
      if (meetingId) {
        try {
          let tokenUsage = undefined;
          if (!isDirectMode) {
            const finalTokens = totalTokens - lastRecordedTokensRef.current;
            const finalPrompt = promptTokens - lastRecordedPromptRef.current;
            const finalResponse = responseTokens - lastRecordedResponseRef.current;

            tokenUsage = finalTokens > 0 ? {
              tokenType: 'gemini-live',
              tokenCount: finalTokens,
              promptTokenCount: finalPrompt,
              responseTokenCount: finalResponse,
            } : undefined;
          }

          setEndingStatus("Saving conversation...");
          await completeMeeting(meetingId, { durationSeconds, tokenUsage });

          if (uploadRecordings && (combinedAudioBlob || sessionTranscripts.length > 0)) {
            setEndingStatus("Uploading recording...");
            await uploadMeetingMedia(meetingId, {
              combinedAudio: combinedAudioBlob,
              transcripts: sessionTranscripts,
            });
          }
        } catch (err) {
          console.error("[YouTube] Failed to complete meeting:", err);
        }
      }

      router.push("/dashboard");
    }
  }, [router, totalTokens, promptTokens, responseTokens, isDirectMode, uploadRecordings]);

  // Caption click handler
  const handleCaptionClick = useCallback((start: number) => {
    if (playerRef.current) {
      playerRef.current.seekTo(start, true);
    }
  }, []);

  // Get current caption index
  const getCurrentCaptionIndex = () => {
    return captions.findIndex(
      (cap) => currentTime >= cap.start && currentTime < cap.start + cap.duration
    );
  };

  // Status display
  const getStatusText = () => {
    switch (status) {
      case "idle": return "Ready";
      case "connecting": return "Connecting...";
      case "connected": return "Connected";
      case "listening": return "Listening";
      case "speaking": return "AI Speaking";
      case "reconnecting": return "Reconnecting...";
      case "error": return "Error";
      case "closed": return "Closed";
      default: return status;
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-slate-400">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center">
          <p className="text-slate-300 mb-4">Please log in first</p>
          <Link href="/login" className="text-blue-400 hover:text-blue-300">
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  if (error && status === "idle" && !isVideoLoaded) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center max-w-md">
          <div className="text-red-400 mb-4">{error}</div>
          <Link href="/dashboard" className="text-blue-400 hover:text-blue-300">
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const currentCaptionIndex = getCurrentCaptionIndex();

  // Check if Plan-Execute mode (has planner output with tasks)
  const planExecuteTasks = config?.plannerOutput?.tasks || [];
  const isPlanExecuteMode = planExecuteTasks.length > 0;

  return (
    <div className="h-screen w-full bg-slate-950 flex flex-col overflow-hidden">
      {/* Main Layout */}
      <div className="flex-1 flex overflow-hidden relative md:flex-row flex-col">

        {/* --- LEFT PANEL: TASKS / CAPTIONS (only in Plan-Execute mode) --- */}
        {isPlanExecuteMode && showLeftPanel && (
          <div className="hidden md:flex w-80 border-r border-slate-800 bg-slate-950/30 flex-col min-h-0">
            {/* Tab Header */}
            <div className="p-3 border-b border-slate-800 shrink-0 bg-slate-950/50 backdrop-blur-sm">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setLeftPanelTab('tasks')}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    leftPanelTab === 'tasks'
                      ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <ListChecks className="w-4 h-4" />
                  Tasks
                  <span className="text-xs text-slate-500">{currentTaskIndex + 1}/{planExecuteTasks.length}</span>
                </button>
                <button
                  onClick={() => setLeftPanelTab('captions')}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    leftPanelTab === 'captions'
                      ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <MessageSquare className="w-4 h-4" />
                  Captions
                  <span className="text-xs text-slate-500">{captions.length}</span>
                </button>
              </div>
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2 scroll-smooth">
              {leftPanelTab === 'tasks' ? (
                /* Task List */
                <>
                  {planExecuteTasks.map((task, idx) => {
                    const isCurrent = idx === currentTaskIndex;
                    const isDone = idx < currentTaskIndex;

                    return (
                      <div
                        key={idx}
                        className={`rounded-xl border transition-all duration-300 p-3 ${
                          isCurrent
                            ? 'bg-purple-900/20 border-purple-500/50 shadow-lg shadow-purple-900/10'
                            : isDone
                            ? 'bg-slate-900/20 border-green-900/30 opacity-70'
                            : 'bg-slate-900/30 border-slate-800 opacity-50'
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            isCurrent ? 'bg-purple-500 text-white' :
                            isDone ? 'bg-green-600 text-white' : 'bg-slate-700 text-slate-300'
                          }`}>
                            Task {idx + 1}
                          </span>
                          {isDone && (
                            <span className="flex items-center gap-1 text-green-500 text-[10px] font-medium">
                              <CheckCircle2 className="w-3 h-3" /> Done
                            </span>
                          )}
                          {isCurrent && (
                            <span className="text-purple-400 text-[10px] font-medium animate-pulse">
                              Current
                            </span>
                          )}
                        </div>
                        <p className={`text-sm ${isDone ? 'text-slate-400 line-through' : 'text-slate-200'}`}>
                          {task.content.length > 80 ? task.content.substring(0, 80) + '...' : task.content}
                        </p>
                      </div>
                    );
                  })}

                  {/* Completion status */}
                  {planExecuteStatus === "COMPLETE" && (
                    <div className="p-4 bg-emerald-900/20 border border-emerald-500/30 rounded-xl">
                      <p className="text-emerald-300 text-sm font-medium text-center">
                        All tasks completed!
                      </p>
                    </div>
                  )}
                </>
              ) : (
                /* Caption List */
                <>
                  {captions.length === 0 ? (
                    <p className="text-slate-600 text-sm text-center mt-10">
                      {isLoadingVideo ? 'Loading captions...' : 'No captions available'}
                    </p>
                  ) : (
                    captions.map((cap, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleCaptionClick(cap.start)}
                        className={`w-full text-left p-2 rounded-lg transition-all text-sm ${
                          idx === currentCaptionIndex
                            ? 'bg-blue-900/30 border border-blue-500/50 text-blue-200'
                            : idx < currentCaptionIndex
                            ? 'bg-slate-900/30 text-slate-500 hover:bg-slate-800/50'
                            : 'bg-slate-900/50 text-slate-400 hover:bg-slate-800/50'
                        }`}
                      >
                        <span className="text-[10px] text-slate-600 block mb-1">
                          {Math.floor(cap.start / 60)}:{String(Math.floor(cap.start % 60)).padStart(2, '0')}
                        </span>
                        <span>{cap.text}</span>
                      </button>
                    ))
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* --- CENTER: VIDEO + CONTROLS --- */}
        <div className="flex-1 flex flex-col min-h-0 min-w-0">
          {/* Header */}
          <div className="p-4 flex justify-between items-center shrink-0 z-20 border-b border-slate-800/50">
            <Link
              href={isExploreMode ? "/explore/youtube" : "/dashboard"}
              className="text-xs text-slate-500 hover:text-white flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="w-3 h-3" /> {isExploreMode ? "Explore" : "Back"}
            </Link>
            <h1 className="text-slate-200 font-medium truncate max-w-md">
              {videoTitle || config?.personaName || "YouTube Learning"}
            </h1>
            <div className="flex items-center gap-3">
              {totalTokens > 0 && (
                <div className="px-2 py-1 bg-slate-800 rounded text-xs font-mono text-slate-400">
                  {(promptTokens / 1000).toFixed(1)}k / {(responseTokens / 1000).toFixed(1)}k
                </div>
              )}
              {status !== "idle" && (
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
              )}
            </div>
          </div>

          {/* Scrollable Content Area */}
          <div className="flex-1 overflow-y-auto min-h-0">
            {/* Video Player - constrained max height */}
            <div
              ref={videoContainerRef}
              className={`relative bg-black w-full ${isFullscreen ? 'fixed inset-0 z-50' : ''}`}
              style={isFullscreen ? {} : { maxHeight: '40vh' }}
            >
              <div className={`relative w-full ${isFullscreen ? 'h-full' : ''}`} style={isFullscreen ? {} : { paddingTop: '56.25%', maxHeight: '40vh' }}>
                <div className="absolute inset-0">
                  {isLoadingVideo && (
                    <div className="absolute inset-0 flex items-center justify-center bg-slate-900/80 z-10">
                      <div className="text-slate-400">Loading video...</div>
                    </div>
                  )}
                  {videoError && (
                    <div className="absolute inset-0 flex items-center justify-center bg-slate-900/80 z-10">
                      <div className="text-red-400">{videoError}</div>
                    </div>
                  )}
                  <div id="youtube-player" className="w-full h-full" />

                  {/* Caption Overlay */}
                  {subtitleMode !== 'off' && getCurrentCaption() && (
                    <div className="absolute bottom-8 left-0 right-0 flex justify-center pointer-events-none z-20">
                      <div className="bg-black/80 text-white px-6 py-3 rounded-lg text-2xl max-w-[80%] text-center font-medium">
                        {getCurrentCaption()}
                      </div>
                    </div>
                  )}

                  {/* Floating controls (right side) - show in both fullscreen and non-fullscreen */}
                  {isVideoLoaded && (
                    <div className={`absolute right-4 top-1/2 -translate-y-1/2 flex flex-col gap-3 z-30 ${isFullscreen ? '' : 'opacity-80 hover:opacity-100'}`}>
                      {/* Fullscreen Toggle */}
                      <button
                        onClick={toggleFullscreen}
                        className="w-12 h-12 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition-all border border-white/20"
                        title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                      >
                        {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
                      </button>

                      {/* Toggle Subtitles */}
                      <button
                        onClick={cycleSubtitleMode}
                        className={`w-12 h-12 rounded-full flex items-center justify-center transition-all border ${
                          subtitleMode === 'off'
                            ? 'bg-black/60 text-white/50 border-white/20'
                            : subtitleMode === 'original'
                            ? 'bg-blue-500/60 text-white border-blue-400/50'
                            : 'bg-green-500/60 text-white border-green-400/50'
                        }`}
                        title={
                          subtitleMode === 'off'
                            ? 'Subtitles: OFF'
                            : subtitleMode === 'original'
                            ? 'Subtitles: Original'
                            : 'Subtitles: Translated'
                        }
                      >
                        <Subtitles className="w-5 h-5" />
                      </button>

                      {/* Play/Pause Video */}
                      <button
                        onClick={() => {
                          if (playerRef.current) {
                            if (isVideoPlaying) {
                              playerRef.current.pauseVideo();
                            } else {
                              playerRef.current.playVideo();
                            }
                          }
                        }}
                        className="w-12 h-12 rounded-full flex items-center justify-center transition-all bg-black/60 text-white hover:bg-black/80 border border-white/20"
                        title={isVideoPlaying ? 'Pause video' : 'Play video'}
                      >
                        {isVideoPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                      </button>

                      {/* Translation Mode Toggle */}
                      <button
                        onClick={() => setIsTranslationMode(!isTranslationMode)}
                        disabled={isTranslationMode && status !== 'listening' && status !== 'speaking'}
                        className={`w-12 h-12 rounded-full flex items-center justify-center transition-all border disabled:opacity-50 ${
                          isTranslationMode
                            ? status === 'listening' || status === 'speaking'
                              ? 'bg-green-500/60 text-white border-green-400/50'
                              : 'bg-yellow-500/60 text-white border-yellow-400/50'
                            : 'bg-black/60 text-white border-white/20 hover:bg-black/80'
                        }`}
                        title={
                          isTranslationMode
                            ? status === 'listening' || status === 'speaking'
                              ? 'Translation ON'
                              : 'Connecting...'
                            : 'Enable translation'
                        }
                      >
                        <Languages className={`w-5 h-5 ${isTranslationMode && status !== 'listening' && status !== 'speaking' ? 'animate-pulse' : ''}`} />
                      </button>

                      {/* Skip Task Button (only show in Plan-Execute mode and not on last task) */}
                      {isPlanExecuteMode && planExecuteStatus !== "COMPLETE" && currentTaskIndex < planExecuteTasks.length - 1 && (
                        <button
                          onClick={handleSkipTask}
                          disabled={isEnding}
                          className="w-12 h-12 rounded-full flex items-center justify-center transition-all bg-purple-500/60 text-white hover:bg-purple-500/80 border border-purple-400/50 disabled:opacity-50"
                          title="Skip current task"
                        >
                          <SkipForward className="w-5 h-5" />
                        </button>
                      )}

                      {/* End Session (only when Live API connected) */}
                      {(status === 'connected' || status === 'listening' || status === 'speaking' || status === 'reconnecting') && (
                        <button
                          onClick={handleEndCall}
                          disabled={isEnding}
                          className="w-12 h-12 rounded-full bg-red-500/60 hover:bg-red-500/80 text-white flex items-center justify-center transition-all border border-red-400/50 disabled:opacity-50"
                          title={isEnding ? endingStatus : "End session"}
                        >
                          {isEnding ? (
                            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <Power className="w-5 h-5" />
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Transcripts */}
            <div
              ref={transcriptContainerRef}
              className="p-4 space-y-3"
            >
              {transcripts.length === 0 && status !== 'idle' && status !== 'connecting' && (
                <div className="text-center text-slate-600 text-sm mt-4 italic">
                  Press and hold the microphone button to ask a question...
                </div>
              )}
              {transcripts.map((entry, i) => (
                <div key={i} className={`flex ${entry.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm leading-relaxed ${
                    entry.role === 'user'
                      ? 'bg-blue-600 text-white rounded-br-sm'
                      : 'bg-slate-800 text-slate-200 rounded-bl-sm'
                  }`}>
                    <span className="whitespace-pre-wrap">{entry.text}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Session Warning */}
          {sessionWarning && (
            <div className="mx-4 mb-2 px-4 py-2 bg-yellow-500/20 border border-yellow-500/30 rounded-lg text-yellow-300 text-sm flex items-center gap-2 shrink-0">
              <div className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse" />
              {sessionWarning}
            </div>
          )}

        </div>

        {/* --- RIGHT: CAPTIONS PANEL (only show when NOT in Plan-Execute mode) --- */}
        {!isPlanExecuteMode && (
          <div className={`${showCaptions ? 'w-80' : 'w-12'} border-l border-slate-800 bg-slate-950/30 flex flex-col min-h-0 transition-all duration-300`}>
            {/* Toggle Header */}
            <div className="p-3 border-b border-slate-800 shrink-0 bg-slate-950/50 backdrop-blur-sm">
              <button
                onClick={() => setShowCaptions(!showCaptions)}
                className="w-full flex items-center gap-2 text-slate-400 hover:text-white transition-colors"
              >
                {showCaptions ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                {showCaptions && (
                  <>
                    <MessageSquare className="w-4 h-4" />
                    <span className="text-sm font-medium">Captions</span>
                    <span className="text-xs text-slate-600 ml-auto">
                      {captionTab === 'original' ? (semanticCaptions.length || captions.length) : translatedCaptions.length}
                    </span>
                  </>
                )}
              </button>
            </div>

            {/* Caption Tabs (show if has translations or chapters) */}
            {showCaptions && ((isExploreMode && translatedCaptions.length > 0) || chapters.length > 0) && (
              <div className="p-2 border-b border-slate-800 shrink-0 bg-slate-900/30">
                <div className="flex gap-1">
                  <button
                    onClick={() => setCaptionTab('original')}
                    className={`flex-1 px-2 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      captionTab === 'original'
                        ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    <MessageSquare className="w-3 h-3 inline mr-1" />
                    Captions
                  </button>
                  {isExploreMode && translatedCaptions.length > 0 && (
                    <button
                      onClick={() => setCaptionTab('translated')}
                      className={`flex-1 px-2 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        captionTab === 'translated'
                          ? 'bg-green-500/20 text-green-300 border border-green-500/30'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800'
                      }`}
                    >
                      Translated
                    </button>
                  )}
                  {chapters.length > 0 && (
                    <button
                      onClick={() => setCaptionTab('chapters')}
                      className={`flex-1 px-2 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        captionTab === 'chapters'
                          ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800'
                      }`}
                    >
                      <BookMarked className="w-3 h-3 inline mr-1" />
                      Chapters
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Loading indicators for explore mode */}
            {showCaptions && isExploreMode && (isLoadingSemantic || isLoadingTranslation) && (
              <div className="px-3 py-2 bg-slate-900/50 border-b border-slate-800">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <div className="w-3 h-3 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                  {isLoadingSemantic ? 'Generating semantic captions...' : 'Translating captions...'}
                </div>
              </div>
            )}

            {/* Caption/Chapters List */}
            {showCaptions && (
              <div
                ref={captionListRef}
                className="flex-1 overflow-y-auto p-3 space-y-2 scroll-smooth"
              >
                {captionTab === 'chapters' ? (
                  // Chapters view
                  chapters.length === 0 ? (
                    <p className="text-slate-600 text-sm text-center mt-10">
                      No chapters available
                    </p>
                  ) : (
                    chapters.map((chapter, idx) => {
                      const isCurrentChapter = currentTime >= chapter.start_time && currentTime < chapter.end_time;
                      const isPastChapter = currentTime >= chapter.end_time;
                      return (
                        <button
                          key={idx}
                          onClick={() => handleCaptionClick(chapter.start_time)}
                          className={`w-full text-left p-3 rounded-lg transition-all ${
                            isCurrentChapter
                              ? 'bg-purple-900/30 border border-purple-500/50 text-purple-200'
                              : isPastChapter
                              ? 'bg-slate-900/30 text-slate-500 hover:bg-slate-800/50'
                              : 'bg-slate-900/50 text-slate-400 hover:bg-slate-800/50'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-600 font-mono shrink-0">
                              {Math.floor(chapter.start_time / 60)}:{String(Math.floor(chapter.start_time % 60)).padStart(2, '0')}
                            </span>
                            <span className="text-sm font-medium">{chapter.title}</span>
                          </div>
                        </button>
                      );
                    })
                  )
                ) : (
                  // Captions view (original or translated)
                  (() => {
                    // Determine which captions to show
                    const displayCaptions = captionTab === 'translated' && translatedCaptions.length > 0
                      ? translatedCaptions
                      : (isExploreMode && semanticCaptions.length > 0 ? semanticCaptions : captions);

                    // Find current caption index for the displayed captions
                    const displayCaptionIndex = displayCaptions.findIndex(
                      (cap) => currentTime >= cap.start && currentTime < cap.start + cap.duration
                    );

                    if (displayCaptions.length === 0) {
                      return (
                        <p className="text-slate-600 text-sm text-center mt-10">
                          {isLoadingVideo || isLoadingSemantic || isLoadingTranslation
                            ? 'Loading captions...'
                            : 'No captions available'}
                        </p>
                      );
                    }

                    return displayCaptions.map((cap, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleCaptionClick(cap.start)}
                        className={`w-full text-left p-2 rounded-lg transition-all text-sm ${
                          idx === displayCaptionIndex
                            ? captionTab === 'translated'
                              ? 'bg-green-900/30 border border-green-500/50 text-green-200'
                              : 'bg-blue-900/30 border border-blue-500/50 text-blue-200'
                            : idx < displayCaptionIndex
                            ? 'bg-slate-900/30 text-slate-500 hover:bg-slate-800/50'
                            : 'bg-slate-900/50 text-slate-400 hover:bg-slate-800/50'
                        }`}
                      >
                        <span className="text-[10px] text-slate-600 block mb-1">
                          {Math.floor(cap.start / 60)}:{String(Math.floor(cap.start % 60)).padStart(2, '0')}
                        </span>
                        <span>{cap.text}</span>
                      </button>
                    ));
                  })()
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function YouTubeConversationPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-slate-400">Loading...</div>
      </div>
    }>
      <YouTubeConversationContent />
    </Suspense>
  );
}
