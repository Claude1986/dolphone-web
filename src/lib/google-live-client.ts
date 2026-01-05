/**
 * Google Live API Client for Browser
 * Handles WebSocket connection to Google Gemini Live API
 * Streams audio from microphone and plays back AI responses
 */

export type GoogleLiveStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'listening'
  | 'speaking'
  | 'reconnecting'  // Session resumption in progress
  | 'error'
  | 'closed';

// Tool-related types for Live API function calling
export interface FunctionDeclaration {
  name: string;
  description?: string;
  parameters?: {
    type: string;
    properties?: Record<string, { type: string; description?: string }>;
    required?: string[];
  };
}

export interface FunctionCall {
  id: string;
  name: string;
  args?: Record<string, unknown>;
}

export interface FunctionResponse {
  id: string;
  name: string;
  response: Record<string, unknown>;
}

export interface GoogleLiveConfig {
  backendUrl: string;
  systemPrompt: string;
  voice: string;
  userLanguage?: string;  // User's language setting for {{USER_LANGUAGE}} placeholder replacement
  responseModality?: 'AUDIO' | 'TEXT';  // Response modality: AUDIO (default) or TEXT
  enableAffectiveDialog?: boolean;  // Gemini adjusts response based on emotional expression
  enableProactiveAudio?: boolean;   // Gemini can decide not to respond if irrelevant
  tools?: FunctionDeclaration[];    // Function declarations for tool calling
  /** User's own Gemini API key for direct connection mode (bypasses backend, no token tracking) */
  directApiKey?: string;
  /** Model name for direct connection mode (defaults to gemini-2.5-flash-native-audio-preview-12-2025) */
  directModel?: string;
  /** Disable automatic Voice Activity Detection - client controls when user is speaking via activityStart/activityEnd */
  disableAutoVAD?: boolean;
}

export interface TranscriptEntry {
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;  // Legacy: single timestamp for backward compatibility
  startTime: number;  // Start time in ms relative to session start
  endTime: number;    // End time in ms relative to session start
  type?: 'speech' | 'thought' | 'tool_call' | 'tool_response';  // 'speech' = audio transcript, 'thought' = model thinking, 'tool_call'/'tool_response' = function calling
}

// Token usage details by modality
export interface TokenModalityDetail {
  modality: string;  // 'TEXT', 'AUDIO', 'IMAGE', etc.
  tokenCount: number;
}

// Detailed token usage from Live API
export interface LiveApiTokenUsage {
  promptTokenCount: number;      // Input tokens
  responseTokenCount: number;    // Output tokens (including thoughts)
  thoughtsTokenCount?: number;   // Thinking tokens (for thinking models)
  totalTokenCount: number;       // Total tokens
  promptTokensDetails?: TokenModalityDetail[];    // Input tokens by modality
  responseTokensDetails?: TokenModalityDetail[];  // Output tokens by modality
}

export interface GoogleLiveClientOptions {
  config: GoogleLiveConfig;
  meetingId?: string;  // For database persistence
  onStatusChange?: (status: GoogleLiveStatus) => void;
  onTranscript?: (entry: TranscriptEntry) => void;
  onError?: (error: Error) => void;
  onSessionWarning?: (secondsLeft: number, message: string) => void;  // Warning before timeout
  onUsageMetadata?: (usage: LiveApiTokenUsage) => void;  // Detailed token usage updates from Live API
  onToolCall?: (functionCalls: FunctionCall[]) => Promise<FunctionResponse[]>;  // Handle tool calls from Live API
  onTTSComplete?: () => void;  // Called when TTS audio playback completes
}

interface LiveToken {
  clientSecret: string;
  connectUrl: string;
  expiresAt: string;
  model: string;
  setupEmbedded?: boolean;
  config?: { systemPrompt?: string; voice?: string };
}

export class GoogleLiveClient {
  private options: GoogleLiveClientOptions;
  private ws: WebSocket | null = null;
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private status: GoogleLiveStatus = 'idle';

  // TTS playback
  private ttsAudioContext: AudioContext | null = null;
  private audioQueue: Float32Array[] = [];
  private isPlaying = false;

  // Session setup tracking
  private isSetupComplete = false;
  private token: LiveToken | null = null;

  // Mute state
  private isMuted = false;

  // Transcript accumulation
  private pendingUserTranscript = '';
  private pendingAITranscript = '';      // outputTranscription.text - actual spoken speech
  private pendingAIModelText = '';       // modelTurn.parts[].text - includes thinking + speech
  private allTranscripts: TranscriptEntry[] = [];

  // Precise timestamp tracking (relative to session start)
  private userSpeechStartTime: number = 0;  // When user starts speaking
  private aiSpeechStartTime: number = 0;    // When AI starts speaking

  // Meeting
  private startTime: number = 0;

  // Audio recording
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private mediaRecorderStartTime: number = 0;  // When MediaRecorder started (relative to session start)
  // Completed audio blobs from previous sessions (reconnects create new MediaRecorder instances)
  // Each blob is a complete WebM file from one MediaRecorder session
  private sessionAudioBlobs: Blob[] = [];
  // TTS audio chunks with timestamps for proper alignment
  private ttsAudioSegments: { startTime: number; chunks: ArrayBuffer[] }[] = [];
  private currentTtsSegment: { startTime: number; chunks: ArrayBuffer[] } | null = null;

  // Session resumption
  private sessionResumptionToken: string | null = null;
  private isSessionResumable = true;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;

  // Token usage tracking (current session)
  private totalTokenCount = 0;
  private promptTokenCount = 0;      // Input tokens
  private responseTokenCount = 0;    // Output tokens
  private thoughtsTokenCount = 0;    // Thinking tokens
  private promptTokensDetails: TokenModalityDetail[] = [];
  private responseTokensDetails: TokenModalityDetail[] = [];
  // Token usage from previous sessions (accumulated across reconnects)
  private prevSessionTotalTokens = 0;
  private prevSessionPromptTokens = 0;
  private prevSessionResponseTokens = 0;
  private prevSessionThoughtsTokens = 0;

  // Session timeout management (Google Live has ~10 minute connection limit)
  // We use 9 minutes to safely reconnect before the limit
  private sessionTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
  private sessionWarningTimer: ReturnType<typeof setTimeout> | null = null;
  private embeddedSetupFallbackTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly SESSION_TIMEOUT_MS = 9 * 60 * 1000;   // 9 minutes (before 10-minute connection limit)
  private readonly SESSION_WARNING_MS = 8 * 60 * 1000;   // Warn at 8 minutes

  // Direct mode (using user's own API key, bypasses backend)
  private isDirectMode = false;

  constructor(options: GoogleLiveClientOptions) {
    this.options = options;
    // Check if direct mode is enabled (user has their own API key)
    this.isDirectMode = !!options.config.directApiKey;
  }

  /**
   * Check if the client is in direct mode (using user's own API key)
   */
  getIsDirectMode(): boolean {
    return this.isDirectMode;
  }

  private setStatus(status: GoogleLiveStatus) {
    this.status = status;
    this.options.onStatusChange?.(status);
  }

  async start(): Promise<void> {
    try {
      this.setStatus('connecting');
      // Note: startTime is set in setupComplete handler to align with recording start
      this.allTranscripts = [];

      // Get microphone access
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 16000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        }
      });

      // Connect to Google Live
      await this.connectGoogleLive();

    } catch (error) {
      console.error('[GoogleLive] Start error:', error);
      this.setStatus('error');
      this.options.onError?.(error as Error);
      throw error;
    }
  }

  private async connectGoogleLive(): Promise<void> {
    const { backendUrl, systemPrompt, voice, userLanguage, responseModality = 'AUDIO', enableAffectiveDialog, enableProactiveAudio, tools, directApiKey, directModel } = this.options.config;

    // DIRECT MODE: Connect directly to Google's API with user's own API key
    if (this.isDirectMode && directApiKey) {
      console.log('[GoogleLive] DIRECT MODE - Connecting with user API key, responseModality:', responseModality, 'toolsCount:', tools?.length || 0);

      // Use the BidiGenerateContent endpoint directly with API key
      // Model defaults to gemini-2.5-flash-native-audio-preview-12-2025 if not specified
      const model = directModel || 'gemini-2.5-flash-native-audio-preview-12-2025';
      // Note: v1alpha endpoint requires model in URL path, while setup message also needs model
      const wsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(directApiKey)}`;

      // Create a fake token for direct mode (needed for sendSetupMessage to work)
      this.token = {
        clientSecret: directApiKey,
        connectUrl: wsUrl,
        expiresAt: new Date(Date.now() + 3600000).toISOString(), // 1 hour from now
        model: `models/${model}`,
        setupEmbedded: false, // Always send full setup in direct mode
      };

      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        console.log('[GoogleLive] DIRECT MODE - WebSocket connected');
        this.setStatus('connected');
        this.isSetupComplete = false;

        // In direct mode, always send full setup message
        console.log('[GoogleLive] DIRECT MODE - Sending full setup message...');
        this.sendSetupMessage();
      };

      this.ws.onmessage = (event) => {
        this.handleWebSocketMessage(event);
      };

      this.ws.onerror = (error) => {
        console.error('[GoogleLive] DIRECT MODE - WebSocket error:', error);
        this.setStatus('error');
        this.options.onError?.(new Error('Direct connection WebSocket error. Please check your API key.'));
      };

      this.ws.onclose = (event) => {
        console.log('[GoogleLive] ========================================');
        console.log('[GoogleLive] === DIRECT MODE WEBSOCKET CLOSED ===');
        console.log('[GoogleLive] Close code:', event.code);
        console.log('[GoogleLive] Close reason:', event.reason || '(no reason)');
        console.log('[GoogleLive] Was clean:', event.wasClean);
        console.log('[GoogleLive] Current status:', this.status);
        console.log('[GoogleLive] Setup complete:', this.isSetupComplete);
        console.log('[GoogleLive] ========================================');

        if (event.code === 1011) {
          console.log('[GoogleLive] DIRECT MODE - Server internal error (1011), will attempt reconnect');
          this.options.onSessionWarning?.(0, '连接中断，正在重连...');
        }

        if (this.status !== 'closed') {
          this.handleDisconnect();
        }
      };

      return;
    }

    // BACKEND MODE: Fetch token from backend (original flow)
    const { disableAutoVAD } = this.options.config;
    console.log('[GoogleLive] Requesting token with responseModality:', responseModality, 'resumeToken:', !!this.sessionResumptionToken, 'affectiveDialog:', enableAffectiveDialog, 'proactiveAudio:', enableProactiveAudio, 'toolsCount:', tools?.length || 0, 'disableAutoVAD:', disableAutoVAD);

    // Fetch token from backend
    // Include sessionResumptionToken for session resumption (embedded in token setup)
    // Include tools for function calling (e.g., step verification in ACP mode)
    // Include disableAutoVAD for manual VAD mode (push-to-talk)
    const response = await fetch(`${backendUrl}/api/google-live/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemPrompt,
        voice,
        userLanguage,
        responseModality,
        enableAffectiveDialog,
        enableProactiveAudio,
        sessionResumptionToken: this.sessionResumptionToken,  // For session resumption
        tools,  // Function declarations for tool calling
        disableAutoVAD,  // Manual VAD mode for push-to-talk
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to get Google Live token: ${response.status}`);
    }

    const token: LiveToken = await response.json();
    this.token = token;
    console.log('[GoogleLive] Token received:', { model: token.model, setupEmbedded: token.setupEmbedded });

    // Connect WebSocket
    const wsUrl = `${token.connectUrl}?access_token=${encodeURIComponent(token.clientSecret)}`;
    this.ws = new WebSocket(wsUrl);

    this.ws.onopen = () => {
      console.log('[GoogleLive] WebSocket connected');
      this.setStatus('connected');
      this.isSetupComplete = false;

      const { responseModality = 'AUDIO', disableAutoVAD } = this.options.config;

      // Check if setup is embedded in the token (BidiGenerateContentConstrained endpoint)
      // When disableAutoVAD is requested, the backend now embeds it in the token,
      // so we can use minimal setup for both cases
      if (token.setupEmbedded) {
        console.log(`[GoogleLive] ${responseModality} mode - sending minimal setup for embedded token (disableAutoVAD: ${!!disableAutoVAD})...`);
        this.sendMinimalSetup();
      } else {
        // BidiGenerateContent endpoint - client must send full setup message
        console.log('[GoogleLive] Sending full setup message...');
        this.sendSetupMessage();
      }
    };

    this.ws.onmessage = (event) => {
      this.handleWebSocketMessage(event);
    };

    this.ws.onerror = (error) => {
      console.error('[GoogleLive] WebSocket error:', error);
      this.setStatus('error');
      this.options.onError?.(new Error('WebSocket connection error'));
    };

    this.ws.onclose = (event) => {
      console.log('[GoogleLive] ========================================');
      console.log('[GoogleLive] === WEBSOCKET CLOSED ===');
      console.log('[GoogleLive] Close code:', event.code);
      console.log('[GoogleLive] Close reason:', event.reason || '(no reason)');
      console.log('[GoogleLive] Was clean:', event.wasClean);
      console.log('[GoogleLive] Current status:', this.status);
      console.log('[GoogleLive] Setup complete:', this.isSetupComplete);
      console.log('[GoogleLive] ========================================');

      // Handle specific close codes
      if (event.code === 1011) {
        // Internal server error - usually timeout or server-side issue
        console.log('[GoogleLive] Server internal error (1011), will attempt reconnect');
        this.options.onSessionWarning?.(0, '连接中断，正在重连...');
      }

      if (this.status !== 'closed') {
        this.handleDisconnect();
      }
    };
  }

  private sendSetupMessage(): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.token) {
      console.error('[GoogleLive] Cannot send setup - WebSocket not open or no token');
      return;
    }

    const { systemPrompt, voice, responseModality = 'AUDIO', enableAffectiveDialog, enableProactiveAudio, tools, disableAutoVAD } = this.options.config;
    const model = this.token.model || 'models/gemini-2.5-flash-native-audio-preview-12-2025';

    console.log('[GoogleLive] Setup config:', {
      responseModality,
      rawConfig: this.options.config.responseModality,
      voice,
      enableAffectiveDialog,
      enableProactiveAudio,
      toolsCount: tools?.length || 0,
      disableAutoVAD,
    });

    // Build generation config based on response modality
    // Format: array with uppercase values, e.g., ["AUDIO"] or ["TEXT"]
    // Reference: https://ai.google.dev/gemini-api/docs/live
    const generationConfig: Record<string, unknown> = {
      responseModalities: [responseModality],  // array with uppercase value
    };

    // Only include speechConfig if response modality is AUDIO
    if (responseModality === 'AUDIO') {
      generationConfig.speechConfig = {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: voice || 'Aoede',
          },
        },
      };
    }

    // Affective Dialog - Gemini adjusts response based on emotional expression and tone
    // This goes inside generationConfig
    if (enableAffectiveDialog) {
      generationConfig.enableAffectiveDialog = true;
    }

    // Build tools array if function declarations are provided
    const toolsConfig = tools && tools.length > 0
      ? [{ functionDeclarations: tools }]
      : undefined;

    const setupPayload: Record<string, unknown> = {
      setup: {
        model: model,
        generationConfig,
        // Proactive Audio - at setup level, NOT in generationConfig
        // Gemini can intelligently decide when to respond
        ...(enableProactiveAudio ? { proactivity: { proactiveAudio: true } } : {}),
        // Enable transcription for meeting transcript
        inputAudioTranscription: {},  // User speech transcription (always needed)
        // Only include outputAudioTranscription for AUDIO mode (TEXT mode has no audio output)
        ...(responseModality === 'AUDIO' ? { outputAudioTranscription: {} } : {}),
        // Enable context window compression for extended sessions
        contextWindowCompression: {
          slidingWindow: {},
          triggerTokens: 25000,
        },
        // Enable session resumption to handle 10-minute connection limit
        // Only include handle when resuming an existing session
        ...(this.sessionResumptionToken
          ? { sessionResumption: { handle: this.sessionResumptionToken } }
          : { sessionResumption: {} }),  // Empty object enables resumption for new sessions
        ...(systemPrompt
          ? {
              systemInstruction: {
                parts: [{ text: systemPrompt }],
              },
            }
          : {}),
        // Include tools if function declarations are provided
        ...(toolsConfig ? { tools: toolsConfig } : {}),
        // Disable automatic VAD for push-to-talk mode
        // Client is responsible for sending activityStart/activityEnd signals
        ...(disableAutoVAD ? {
          realtimeInputConfig: {
            automaticActivityDetection: {
              disabled: true,
            },
          },
        } : {}),
      },
    };

    try {
      this.ws.send(JSON.stringify(setupPayload));
      console.log('[GoogleLive] ========================================');
      console.log('[GoogleLive] === SETUP MESSAGE SENT ===');
      console.log('[GoogleLive] Mode:', this.isDirectMode ? 'DIRECT' : 'BACKEND');
      console.log('[GoogleLive] Session:', this.sessionResumptionToken ? 'RESUME' : 'NEW');
      console.log('[GoogleLive] Tools:', toolsConfig ? `${tools?.length} declared` : 'NONE');
      if (toolsConfig) {
        console.log('[GoogleLive] Tools config:', JSON.stringify(toolsConfig, null, 2));
      }
      console.log('[GoogleLive] Full setup payload:', JSON.stringify(setupPayload, null, 2));
      console.log('[GoogleLive] ========================================');
    } catch (error) {
      console.error('[GoogleLive] Failed to send setup message:', error);
      this.setStatus('error');
      this.options.onError?.(new Error('Failed to send setup message'));
    }
  }

  /**
   * Send a minimal setup message for BidiGenerateContentConstrained endpoint.
   * TEXT and AUDIO modes use identical config - only responseModalities value differs.
   */
  private sendMinimalSetup(): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.token) {
      console.error('[GoogleLive] Cannot send minimal setup - WebSocket not open or no token');
      return;
    }

    const model = this.token.model || 'models/gemini-2.5-flash-native-audio-preview-12-2025';
    const { responseModality = 'AUDIO', voice, enableAffectiveDialog, enableProactiveAudio, tools, disableAutoVAD } = this.options.config;

    // Build generation config
    const generationConfig: Record<string, unknown> = {
      responseModalities: [responseModality],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: voice || 'Aoede',
          },
        },
      },
    };

    // Affective Dialog - Gemini adjusts response based on emotional expression and tone
    // This goes inside generationConfig
    if (enableAffectiveDialog) {
      generationConfig.enableAffectiveDialog = true;
    }

    // Build tools array if function declarations are provided
    const toolsConfig = tools && tools.length > 0
      ? [{ functionDeclarations: tools }]
      : undefined;

    // TEXT and AUDIO use identical setup - only responseModalities value differs
    const setupPayload: Record<string, unknown> = {
      setup: {
        model: model,
        generationConfig,
        // Proactive Audio - at setup level, NOT in generationConfig
        ...(enableProactiveAudio ? { proactivity: { proactiveAudio: true } } : {}),
        // Include tools if function declarations are provided
        ...(toolsConfig ? { tools: toolsConfig } : {}),
        // Disable automatic VAD for push-to-talk mode
        ...(disableAutoVAD ? {
          realtimeInputConfig: {
            automaticActivityDetection: {
              disabled: true,
            },
          },
        } : {}),
      },
    };

    try {
      this.ws.send(JSON.stringify(setupPayload));
      console.log('[GoogleLive] ========================================');
      console.log('[GoogleLive] === MINIMAL SETUP MESSAGE SENT ===');
      console.log('[GoogleLive] Mode:', this.isDirectMode ? 'DIRECT' : 'BACKEND');
      console.log('[GoogleLive] Response modality:', responseModality);
      console.log('[GoogleLive] Tools:', toolsConfig ? `${tools?.length} declared` : 'NONE');
      if (toolsConfig) {
        console.log('[GoogleLive] Tools config:', JSON.stringify(toolsConfig, null, 2));
      }
      console.log('[GoogleLive] Full setup payload:', JSON.stringify(setupPayload, null, 2));
      console.log('[GoogleLive] ========================================');
    } catch (error) {
      console.error('[GoogleLive] Failed to send minimal setup message:', error);
      this.setStatus('error');
      this.options.onError?.(new Error('Failed to send setup message'));
    }
  }

  private setupAudioCapture(): void {
    if (!this.mediaStream) return;

    // Create AudioContext at 16kHz for Google Live
    this.audioContext = new AudioContext({ sampleRate: 16000 });
    this.source = this.audioContext.createMediaStreamSource(this.mediaStream);

    // Use ScriptProcessorNode to capture audio data
    this.processor = this.audioContext.createScriptProcessor(4096, 1, 1);

    this.processor.onaudioprocess = (event) => {
      if (this.ws?.readyState !== WebSocket.OPEN || !this.isSetupComplete || this.isMuted) return;

      const inputData = event.inputBuffer.getChannelData(0);
      const pcmData = this.float32ToInt16(inputData);
      this.sendAudioData(pcmData);
    };

    this.source.connect(this.processor);
    this.processor.connect(this.audioContext.destination);

    // Setup MediaRecorder for user audio recording
    this.setupMediaRecorder();

    this.setStatus('listening');
    console.log('[GoogleLive] Audio capture started');
  }

  private setupMediaRecorder(): void {
    if (!this.mediaStream) return;

    // Check for supported mime types
    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/mp4';

    try {
      this.mediaRecorder = new MediaRecorder(this.mediaStream, { mimeType });
      // Each MediaRecorder session starts fresh - chunks from previous sessions are saved as complete blobs
      this.recordedChunks = [];
      this.mediaRecorderStartTime = Date.now() - this.startTime;  // Track offset from session start
      console.log('[GoogleLive] MediaRecorder initialized at offset:', this.mediaRecorderStartTime, 'ms, previous sessions:', this.sessionAudioBlobs.length);

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          this.recordedChunks.push(event.data);
        }
      };

      this.mediaRecorder.onerror = (error) => {
        console.error('[GoogleLive] MediaRecorder error:', error);
      };

      // Start recording with timeslice for periodic data
      this.mediaRecorder.start(1000);  // Get data every second
      console.log('[GoogleLive] MediaRecorder started:', mimeType);
    } catch (error) {
      console.error('[GoogleLive] Failed to setup MediaRecorder:', error);
    }
  }

  private float32ToInt16(float32Array: Float32Array): Int16Array {
    const int16Array = new Int16Array(float32Array.length);
    for (let i = 0; i < float32Array.length; i++) {
      const s = Math.max(-1, Math.min(1, float32Array[i]));
      int16Array[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return int16Array;
  }

  private int16ToFloat32(int16Array: Int16Array): Float32Array {
    const float32Array = new Float32Array(int16Array.length);
    for (let i = 0; i < int16Array.length; i++) {
      float32Array[i] = int16Array[i] / 32768.0;
    }
    return float32Array;
  }

  private sendAudioData(pcmData: Int16Array): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    const uint8Array = new Uint8Array(pcmData.buffer);
    const base64Audio = btoa(String.fromCharCode(...uint8Array));

    const message = {
      realtimeInput: {
        mediaChunks: [{
          mimeType: 'audio/pcm;rate=16000',
          data: base64Audio,
        }],
      },
    };

    try {
      this.ws.send(JSON.stringify(message));
    } catch (error) {
      // Silently ignore send errors for audio data - connection may be closing
      // This prevents triggering reconnect from audio send failures
    }
  }

  private handleWebSocketMessage(event: MessageEvent): void {
    try {
      if (typeof event.data === 'string') {
        this.handleMessage(JSON.parse(event.data));
      } else if (event.data instanceof Blob) {
        event.data.arrayBuffer().then(buffer => {
          const uint8View = new Uint8Array(buffer);
          // Check if it starts with '{' (0x7b) - likely JSON
          if (uint8View[0] === 0x7b) {
            const text = new TextDecoder().decode(buffer);
            try {
              this.handleMessage(JSON.parse(text));
            } catch {
              // Not JSON, might be binary audio
            }
          }
        });
      } else if (event.data instanceof ArrayBuffer) {
        const uint8View = new Uint8Array(event.data);
        if (uint8View[0] === 0x7b) {
          const text = new TextDecoder().decode(event.data);
          try {
            this.handleMessage(JSON.parse(text));
          } catch {
            // Not JSON, might be binary audio
          }
        }
      }
    } catch (e) {
      console.error('[GoogleLive] Failed to parse message:', e);
    }
  }

  private normalizeText(text: string): string {
    // Trim and collapse multiple spaces
    let normalized = text.trim().replace(/\s+/g, ' ');

    // Remove spaces between CJK characters (Chinese, Japanese, Korean)
    normalized = normalized.replace(/([\u4e00-\u9fff\u3400-\u4dbf])\s+([\u4e00-\u9fff\u3400-\u4dbf])/g, '$1$2');

    // Apply multiple times to handle consecutive CJK characters with spaces
    while (/([\u4e00-\u9fff\u3400-\u4dbf])\s+([\u4e00-\u9fff\u3400-\u4dbf])/.test(normalized)) {
      normalized = normalized.replace(/([\u4e00-\u9fff\u3400-\u4dbf])\s+([\u4e00-\u9fff\u3400-\u4dbf])/g, '$1$2');
    }

    return normalized;
  }

  private handleMessage(data: unknown): void {
    const msg = data as Record<string, unknown>;

    // Debug: Log all message keys to help diagnose tool call issues
    const msgKeys = Object.keys(msg);
    if (!msgKeys.includes('serverContent') && !msgKeys.includes('usageMetadata')) {
      console.log('[GoogleLive] Received message with keys:', msgKeys);
    }

    // Setup complete - now start audio capture
    if (msg.setupComplete !== undefined) {
      console.log('[GoogleLive] Setup complete received from server');
      // Clear the fallback timer since we got setupComplete
      if (this.embeddedSetupFallbackTimer) {
        clearTimeout(this.embeddedSetupFallbackTimer);
        this.embeddedSetupFallbackTimer = null;
      }
      this.isSetupComplete = true;
      this.reconnectAttempts = 0; // Reset on successful setup

      // Set startTime on initial connection (not on reconnects) to align timestamps with recording
      // This ensures transcript timestamps and audio recording are properly aligned
      if (this.startTime === 0) {
        this.startTime = Date.now();
        console.log('[GoogleLive] Session startTime set at setupComplete');
      }

      this.startSessionTimers();
      this.setupAudioCapture();

      // Handle intentional reconnect for system instruction update
      if (this.isIntentionalReconnect) {
        this.isIntentionalReconnect = false;
        console.log('[GoogleLive] System instruction updated successfully');

        // Send trigger message if provided (e.g., "请继续" to make AI speak)
        if (this.pendingTriggerMessage) {
          // Small delay to ensure audio capture is ready
          setTimeout(() => {
            if (this.pendingTriggerMessage) {
              this.sendClientContent(this.pendingTriggerMessage);
              this.pendingTriggerMessage = undefined;
            }
          }, 500);
        }

        // Resolve the pending promise
        this.pendingReconnectResolve?.();
        this.pendingReconnectResolve = null;
        this.pendingReconnectReject = null;
      }
      return;
    }

    // Session resumption token
    if (msg.sessionResumptionUpdate) {
      const update = msg.sessionResumptionUpdate as { newHandle?: string; resumable?: boolean };
      if (update.newHandle) {
        this.sessionResumptionToken = update.newHandle;
        console.log('[GoogleLive] Session resumption token updated');
      }
      if (update.resumable !== undefined) {
        this.isSessionResumable = update.resumable;
        console.log('[GoogleLive] Session resumable:', this.isSessionResumable);
      }
      return;
    }

    // Go away - need to reconnect before session expires
    if (msg.goAway) {
      const goAway = msg.goAway as { timeLeft?: { seconds?: number; nanos?: number } };
      const secondsLeft = goAway.timeLeft?.seconds || 0;
      console.log(`[GoogleLive] Received goAway, ${secondsLeft}s left, will reconnect`);

      // Notify UI about impending disconnection
      if (secondsLeft > 0) {
        this.options.onSessionWarning?.(secondsLeft, '会话即将超时，正在自动重连...');
      }

      this.clearSessionTimers();
      this.handleDisconnect();
      return;
    }

    // Tool call from the model - the model wants to call a function
    if (msg.toolCall) {
      const toolCall = msg.toolCall as { functionCalls?: Array<{ id: string; name: string; args?: Record<string, unknown> }> };
      if (toolCall.functionCalls && toolCall.functionCalls.length > 0) {
        console.log('[GoogleLive] ========================================');
        console.log('[GoogleLive] === TOOL CALL RECEIVED ===');
        console.log('[GoogleLive] Mode:', this.isDirectMode ? 'DIRECT' : 'BACKEND');
        console.log('[GoogleLive] Tool calls:', toolCall.functionCalls.map(fc => fc.name));
        console.log('[GoogleLive] ========================================');

        // If there's a handler, call it and send the response
        if (this.options.onToolCall) {
          const functionCalls: FunctionCall[] = toolCall.functionCalls.map(fc => ({
            id: fc.id,
            name: fc.name,
            args: fc.args,
          }));

          // Handle tool call asynchronously
          this.options.onToolCall(functionCalls)
            .then((responses) => {
              this.sendToolResponse(responses);
            })
            .catch((error) => {
              console.error('[GoogleLive] Tool call handler error:', error);
              // Send error response for each function call
              const errorResponses: FunctionResponse[] = functionCalls.map(fc => ({
                id: fc.id,
                name: fc.name,
                response: { error: error.message || 'Tool call failed' },
              }));
              this.sendToolResponse(errorResponses);
            });
        } else {
          console.warn('[GoogleLive] Received tool call but no handler configured');
        }
      }
      return;
    }

    // Token usage metadata - can come as top-level or within serverContent
    if (msg.usageMetadata) {
      const usage = msg.usageMetadata as {
        promptTokenCount?: number;
        responseTokenCount?: number;
        thoughtsTokenCount?: number;
        totalTokenCount?: number;
        promptTokensDetails?: Array<{ modality: string; tokenCount: number }>;
        responseTokensDetails?: Array<{ modality: string; tokenCount: number }>;
      };

      // Update token counts (API returns cumulative values, not incremental)
      if (usage.totalTokenCount !== undefined) {
        this.totalTokenCount = usage.totalTokenCount;
      }
      if (usage.promptTokenCount !== undefined) {
        this.promptTokenCount = usage.promptTokenCount;
      }
      if (usage.responseTokenCount !== undefined) {
        this.responseTokenCount = usage.responseTokenCount;
      }
      if (usage.thoughtsTokenCount !== undefined) {
        this.thoughtsTokenCount = usage.thoughtsTokenCount;
      }
      // Details are per-call, keep latest for reference
      if (usage.promptTokensDetails) {
        this.promptTokensDetails = usage.promptTokensDetails;
      }
      if (usage.responseTokensDetails) {
        this.responseTokensDetails = usage.responseTokensDetails;
      }

      // Calculate total across all sessions (previous + current)
      const totalPrompt = this.prevSessionPromptTokens + this.promptTokenCount;
      const totalResponse = this.prevSessionResponseTokens + this.responseTokenCount;
      const totalThoughts = this.prevSessionThoughtsTokens + this.thoughtsTokenCount;
      const totalAll = this.prevSessionTotalTokens + this.totalTokenCount;

      console.log('[GoogleLive] Token usage:', {
        currentSession: { total: this.totalTokenCount, prompt: this.promptTokenCount, response: this.responseTokenCount },
        allSessions: { total: totalAll, prompt: totalPrompt, response: totalResponse },
      });

      // Notify with accumulated usage across all sessions
      this.options.onUsageMetadata?.({
        promptTokenCount: totalPrompt,
        responseTokenCount: totalResponse,
        thoughtsTokenCount: totalThoughts,
        totalTokenCount: totalAll,
        promptTokensDetails: this.promptTokensDetails,
        responseTokensDetails: this.responseTokensDetails,
      });
    }

    // Process server content
    if (msg.serverContent) {
      const serverContent = msg.serverContent as {
        inputTranscription?: { text: string };
        outputTranscription?: { text: string };
        modelTurn?: { parts?: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> };
        turnComplete?: boolean;
      };

      const now = Date.now();
      const relativeTime = now - this.startTime;

      // User speech transcript - accumulate
      if (serverContent.inputTranscription?.text) {
        // Record start time when first transcript chunk arrives
        if (this.pendingUserTranscript === '') {
          this.userSpeechStartTime = relativeTime;
        }
        this.pendingUserTranscript += serverContent.inputTranscription.text;
        this.setStatus('listening');
      }

      // AI response transcript - accumulate
      if (serverContent.outputTranscription?.text) {
        // When first AI transcript arrives, finalize user transcript
        if (this.pendingUserTranscript && this.pendingAITranscript === '') {
          this.aiSpeechStartTime = relativeTime;  // AI starts speaking now
          const userText = this.normalizeText(this.pendingUserTranscript);
          const userEntry: TranscriptEntry = {
            role: 'user',
            text: userText,
            timestamp: now,
            startTime: this.userSpeechStartTime,
            endTime: this.aiSpeechStartTime,  // User ends when AI starts
          };
          console.log('[Transcript] 👤 User:', userText, `(${this.userSpeechStartTime}ms - ${this.aiSpeechStartTime}ms)`);
          this.allTranscripts.push(userEntry);
          this.options.onTranscript?.(userEntry);
          this.pendingUserTranscript = '';
        }

        // Accumulate AI transcript
        this.pendingAITranscript += serverContent.outputTranscription.text;
        this.setStatus('speaking');
      }

      // AI response (text or audio)
      if (serverContent.modelTurn?.parts) {
        for (const part of serverContent.modelTurn.parts) {
          // Handle text response (model's full output including thinking)
          if (part.text) {
            // Finalize user transcript when first AI text arrives
            if (this.pendingUserTranscript && this.pendingAIModelText === '') {
              this.aiSpeechStartTime = relativeTime;  // AI starts speaking now
              const userText = this.normalizeText(this.pendingUserTranscript);
              const userEntry: TranscriptEntry = {
                role: 'user',
                text: userText,
                timestamp: now,
                startTime: this.userSpeechStartTime,
                endTime: this.aiSpeechStartTime,
              };
              console.log('[Transcript] 👤 User:', userText, `(${this.userSpeechStartTime}ms - ${this.aiSpeechStartTime}ms)`);
              this.allTranscripts.push(userEntry);
              this.options.onTranscript?.(userEntry);
              this.pendingUserTranscript = '';
            }
            // Accumulate model's full text (includes thinking + speech)
            this.pendingAIModelText += part.text;
            this.setStatus('speaking');  // Also set speaking status for text responses
          }

          // Handle audio response
          if (part.inlineData?.mimeType?.includes('audio')) {
            this.handleTTSAudio(part.inlineData);
            this.setStatus('speaking');
          }
        }
      }

      // Turn complete - output complete AI transcript
      if (serverContent.turnComplete) {
        const aiEndTime = relativeTime;

        // Debug logging for raw data
        console.log('[Transcript] 📊 Turn complete - Raw data:', {
          outputTranscription: this.pendingAITranscript,
          modelText: this.pendingAIModelText,
          outputLength: this.pendingAITranscript.length,
          modelTextLength: this.pendingAIModelText.length,
        });

        // Speech = outputTranscription.text (actual TTS spoken text)
        // Thought = modelTurn.parts[].text that isn't in outputTranscription
        const speechText = this.normalizeText(this.pendingAITranscript);

        // Extract thinking: parts of modelText that aren't in the speech
        let thoughtText = '';
        if (this.pendingAIModelText && this.pendingAIModelText !== this.pendingAITranscript) {
          // If we have both, thinking is the model text excluding the speech part
          const normalizedModelText = this.pendingAIModelText;
          const normalizedSpeech = this.pendingAITranscript;

          // Find where the speech starts in the model text
          if (normalizedSpeech && normalizedModelText.includes(normalizedSpeech)) {
            thoughtText = normalizedModelText.replace(normalizedSpeech, '').trim();
          } else if (normalizedSpeech) {
            // Speech not found in model text - model text is all thinking
            // This happens when outputTranscription differs from modelTurn text
            thoughtText = normalizedModelText.trim();
          } else {
            // No speech, all model text is thinking
            thoughtText = normalizedModelText.trim();
          }
        }

        // Add thinking entry first (if any)
        if (thoughtText) {
          const thoughtEntry: TranscriptEntry = {
            role: 'assistant',
            text: thoughtText,
            timestamp: now,
            startTime: this.aiSpeechStartTime,
            endTime: aiEndTime,
            type: 'thought',
          };
          console.log('[Transcript] 💭 AI Thought:', thoughtText.substring(0, 100) + (thoughtText.length > 100 ? '...' : ''));
          this.allTranscripts.push(thoughtEntry);
          this.options.onTranscript?.(thoughtEntry);
        }

        // Add speech entry (if any)
        if (speechText) {
          const speechEntry: TranscriptEntry = {
            role: 'assistant',
            text: speechText,
            timestamp: now,
            startTime: this.aiSpeechStartTime,
            endTime: aiEndTime,
            type: 'speech',
          };
          console.log('[Transcript] 🤖 AI Speech:', speechText.substring(0, 100) + (speechText.length > 100 ? '...' : ''), `(${this.aiSpeechStartTime}ms - ${aiEndTime}ms)`);
          this.allTranscripts.push(speechEntry);
          this.options.onTranscript?.(speechEntry);
        }

        // Reset both accumulators
        this.pendingAITranscript = '';
        this.pendingAIModelText = '';

        // Finalize current TTS segment
        if (this.currentTtsSegment && this.currentTtsSegment.chunks.length > 0) {
          this.ttsAudioSegments.push(this.currentTtsSegment);
          this.currentTtsSegment = null;
        }

        this.setStatus('listening');
      }
    }
  }

  private handleTTSAudio(inlineData: { mimeType: string; data: string }): void {
    try {
      const binaryString = atob(inlineData.data);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      // Store raw TTS audio for recording with timing info
      // Start a new segment when first audio chunk arrives
      if (!this.currentTtsSegment) {
        // Use current time when audio actually arrives, not when transcript arrived
        const audioArrivalTime = Date.now() - this.startTime;
        this.currentTtsSegment = {
          startTime: audioArrivalTime,
          chunks: [],
        };
        console.log('[GoogleLive] AI audio segment started at:', audioArrivalTime, 'ms');
      }
      this.currentTtsSegment.chunks.push(bytes.buffer.slice(0));

      // Convert to Int16 then Float32 for Web Audio
      const int16Data = new Int16Array(bytes.buffer);
      const float32Data = this.int16ToFloat32(int16Data);

      this.audioQueue.push(float32Data);
      this.playQueuedAudio();
    } catch (error) {
      console.error('[GoogleLive] TTS audio decode error:', error);
    }
  }

  private async playQueuedAudio(): Promise<void> {
    if (this.isPlaying || this.audioQueue.length === 0) return;

    this.isPlaying = true;

    // Initialize TTS AudioContext at 24kHz (Google Live output rate)
    if (!this.ttsAudioContext) {
      this.ttsAudioContext = new AudioContext({ sampleRate: 24000 });
    }

    while (this.audioQueue.length > 0) {
      const audioData = this.audioQueue.shift()!;

      const buffer = this.ttsAudioContext.createBuffer(1, audioData.length, 24000);
      buffer.getChannelData(0).set(audioData);

      const source = this.ttsAudioContext.createBufferSource();
      source.buffer = buffer;
      source.connect(this.ttsAudioContext.destination);

      await new Promise<void>((resolve) => {
        source.onended = () => resolve();
        source.start();
      });
    }

    this.isPlaying = false;
    this.setStatus('listening');
    // Notify that TTS playback has completed
    this.options.onTTSComplete?.();
  }

  private handleDisconnect(): void {
    // Log call stack to help diagnose what triggered the reconnect
    console.log('[GoogleLive] handleDisconnect called - stack trace:');
    console.trace();

    // Check if session was explicitly marked as non-resumable by the server
    if (!this.isSessionResumable) {
      console.log('[GoogleLive] Server marked session as non-resumable, not reconnecting');
      this.setStatus('closed');
      return;
    }

    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('[GoogleLive] Max reconnect attempts reached');
      this.setStatus('error');
      this.options.onError?.(new Error('Connection lost after max retries'));
      return;
    }

    // Save current session tokens before reconnect (API resets token count on new session)
    this.prevSessionTotalTokens += this.totalTokenCount;
    this.prevSessionPromptTokens += this.promptTokenCount;
    this.prevSessionResponseTokens += this.responseTokenCount;
    this.prevSessionThoughtsTokens += this.thoughtsTokenCount;
    console.log('[GoogleLive] Saving session tokens before reconnect:', {
      currentSession: { total: this.totalTokenCount, prompt: this.promptTokenCount, response: this.responseTokenCount },
      accumulated: { total: this.prevSessionTotalTokens, prompt: this.prevSessionPromptTokens, response: this.prevSessionResponseTokens },
    });
    // Reset current session counters (new session will start fresh)
    this.totalTokenCount = 0;
    this.promptTokenCount = 0;
    this.responseTokenCount = 0;
    this.thoughtsTokenCount = 0;

    this.reconnectAttempts++;
    this.isSetupComplete = false;
    this.setStatus('reconnecting');  // Notify UI of reconnection

    // Clear embedded setup fallback timer
    if (this.embeddedSetupFallbackTimer) {
      clearTimeout(this.embeddedSetupFallbackTimer);
      this.embeddedSetupFallbackTimer = null;
    }

    // Log whether we have a resumption token
    if (this.sessionResumptionToken) {
      console.log(`[GoogleLive] Reconnecting (attempt ${this.reconnectAttempts}) with session resumption token`);
    } else {
      console.log(`[GoogleLive] Reconnecting (attempt ${this.reconnectAttempts}) without token (fresh session)`);
    }

    // Cleanup WebSocket
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }

    // Save current session's audio blob before stopping MediaRecorder
    // This is critical: WebM chunks from different MediaRecorder instances can't be concatenated
    // Each MediaRecorder session produces a complete WebM file with its own header
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      // Create a blob from current chunks and save it
      if (this.recordedChunks.length > 0) {
        const mimeType = this.mediaRecorder.mimeType || 'audio/webm';
        const sessionBlob = new Blob(this.recordedChunks, { type: mimeType });
        this.sessionAudioBlobs.push(sessionBlob);
        console.log('[GoogleLive] Saved session audio blob:', sessionBlob.size, 'bytes, total sessions:', this.sessionAudioBlobs.length);
        this.recordedChunks = [];  // Reset for next session
      }
      this.mediaRecorder.stop();
      console.log('[GoogleLive] MediaRecorder stopped for reconnect');
    }
    this.mediaRecorder = null;

    // Cleanup audio (will be re-setup after reconnect)
    if (this.processor) {
      this.processor.disconnect();
      this.processor = null;
    }
    if (this.source) {
      this.source.disconnect();
      this.source = null;
    }
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }

    // Reconnect after delay (with exponential backoff capped at 5 seconds)
    const delay = Math.min(1000 * this.reconnectAttempts, 5000);
    setTimeout(() => {
      this.connectGoogleLive().catch((error) => {
        console.error('[GoogleLive] Reconnect failed:', error);
        this.handleDisconnect();
      });
    }, delay);
  }

  private startSessionTimers(): void {
    this.clearSessionTimers();

    // Warn user 1 minute before session timeout
    this.sessionWarningTimer = setTimeout(() => {
      const remainingSeconds = Math.floor((this.SESSION_TIMEOUT_MS - this.SESSION_WARNING_MS) / 1000);
      console.log(`[GoogleLive] Session warning: ${remainingSeconds}s remaining`);
      this.options.onSessionWarning?.(remainingSeconds, `会话将在 ${remainingSeconds} 秒后自动重连以保持对话`);
    }, this.SESSION_WARNING_MS);

    // Proactively reconnect slightly before timeout if we have a resumption token
    this.sessionTimeoutTimer = setTimeout(() => {
      if (this.sessionResumptionToken && this.isSessionResumable) {
        console.log('[GoogleLive] Proactive reconnect before timeout');
        this.options.onSessionWarning?.(0, '正在自动重连以延长会话...');
        this.clearSessionTimers();
        this.handleDisconnect();
      }
    }, this.SESSION_TIMEOUT_MS - 30000); // Reconnect 30 seconds before timeout
  }

  private clearSessionTimers(): void {
    if (this.sessionWarningTimer) {
      clearTimeout(this.sessionWarningTimer);
      this.sessionWarningTimer = null;
    }
    if (this.sessionTimeoutTimer) {
      clearTimeout(this.sessionTimeoutTimer);
      this.sessionTimeoutTimer = null;
    }
  }

  async stop(): Promise<{
    transcripts: TranscriptEntry[];
    durationSeconds: number;
    combinedAudioBlob: Blob | null;
  }> {
    console.log('[GoogleLive] Stopping...');
    this.setStatus('closed');
    this.isSessionResumable = false;  // Prevent reconnection attempts

    // Clear session timers
    this.clearSessionTimers();

    // Clear embedded setup fallback timer
    if (this.embeddedSetupFallbackTimer) {
      clearTimeout(this.embeddedSetupFallbackTimer);
      this.embeddedSetupFallbackTimer = null;
    }

    // Calculate duration first (needed for audio processing)
    const durationMs = this.startTime > 0 ? Date.now() - this.startTime : 0;
    const durationSeconds = Math.floor(durationMs / 1000);

    // Finalize any pending TTS segment
    if (this.currentTtsSegment && this.currentTtsSegment.chunks.length > 0) {
      this.ttsAudioSegments.push(this.currentTtsSegment);
      this.currentTtsSegment = null;
    }

    // Stop MediaRecorder and get all user audio blobs (from all sessions across reconnects)
    const userAudioBlobs = await this.stopMediaRecorder();

    // Create combined stereo audio (user on left, AI on right)
    let combinedAudioBlob: Blob | null = null;
    if (userAudioBlobs.length > 0 || this.ttsAudioSegments.length > 0) {
      combinedAudioBlob = await this.createCombinedStereoBlob(userAudioBlobs, durationMs);
    }

    // Stop audio capture
    if (this.processor) {
      this.processor.disconnect();
      this.processor = null;
    }

    if (this.source) {
      this.source.disconnect();
      this.source = null;
    }

    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }

    if (this.ttsAudioContext) {
      this.ttsAudioContext.close();
      this.ttsAudioContext = null;
    }

    // Stop media stream
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
      this.mediaStream = null;
    }

    // Close WebSocket
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }

    // Capture transcripts before reset
    const transcripts = [...this.allTranscripts];

    // Reset state
    this.audioQueue = [];
    this.isSetupComplete = false;
    this.token = null;
    this.pendingUserTranscript = '';
    this.pendingAITranscript = '';
    this.startTime = 0;
    this.sessionResumptionToken = null;
    this.isSessionResumable = true;
    this.reconnectAttempts = 0;
    this.userSpeechStartTime = 0;
    this.aiSpeechStartTime = 0;
    this.recordedChunks = [];
    this.sessionAudioBlobs = [];
    this.mediaRecorderStartTime = 0;
    this.ttsAudioSegments = [];
    this.currentTtsSegment = null;
    this.mediaRecorder = null;

    return { transcripts, durationSeconds, combinedAudioBlob };
  }

  private stopMediaRecorder(): Promise<Blob[]> {
    return new Promise((resolve) => {
      // First, collect all previously saved session blobs
      const allBlobs = [...this.sessionAudioBlobs];

      if (!this.mediaRecorder || this.mediaRecorder.state === 'inactive') {
        // No active MediaRecorder, just return saved blobs
        console.log('[GoogleLive] No active MediaRecorder, returning', allBlobs.length, 'saved session blobs');
        resolve(allBlobs);
        return;
      }

      this.mediaRecorder.onstop = () => {
        // Add current session's chunks as a blob
        if (this.recordedChunks.length > 0) {
          const mimeType = this.mediaRecorder?.mimeType || 'audio/webm';
          const currentBlob = new Blob(this.recordedChunks, { type: mimeType });
          allBlobs.push(currentBlob);
          console.log('[GoogleLive] Final session audio:', currentBlob.size, 'bytes');
        }
        console.log('[GoogleLive] Total user audio sessions:', allBlobs.length);
        resolve(allBlobs);
      };

      this.mediaRecorder.stop();
    });
  }

  /**
   * Create a combined stereo WAV file with user audio on left channel and AI audio on right channel
   *
   * Timing alignment:
   * - User audio blobs are from multiple MediaRecorder sessions (across reconnects)
   * - Each blob is a complete WebM file that must be decoded separately
   * - AI audio timestamps are relative to session start (this.startTime)
   */
  private async createCombinedStereoBlob(userAudioBlobs: Blob[], durationMs: number): Promise<Blob | null> {
    const SAMPLE_RATE = 24000;  // Use TTS sample rate
    const totalSamples = Math.ceil((durationMs / 1000) * SAMPLE_RATE);

    if (totalSamples <= 0) return null;

    // Create stereo buffers (left = user, right = AI)
    const leftChannel = new Float32Array(totalSamples);  // User audio
    const rightChannel = new Float32Array(totalSamples); // AI audio

    // Decode and concatenate all user audio blobs to left channel
    // Blobs are in chronological order from multiple MediaRecorder sessions
    if (userAudioBlobs.length > 0) {
      let currentOffset = 0;
      for (let i = 0; i < userAudioBlobs.length; i++) {
        const blob = userAudioBlobs[i];
        if (blob.size > 0) {
          try {
            const pcm = await this.decodeAudioBlob(blob, SAMPLE_RATE);
            if (pcm) {
              // Copy to left channel at current offset
              const copyLength = Math.min(pcm.length, totalSamples - currentOffset);
              if (copyLength > 0) {
                leftChannel.set(pcm.subarray(0, copyLength), currentOffset);
                console.log(`[GoogleLive] User audio session ${i + 1}/${userAudioBlobs.length} decoded:`, copyLength, 'samples at offset', currentOffset);
                currentOffset += pcm.length;
              }
            }
          } catch (error) {
            console.error(`[GoogleLive] Failed to decode user audio blob ${i + 1}:`, error);
          }
        }
      }
      console.log('[GoogleLive] Total user audio samples:', currentOffset);
    }

    // Place AI audio segments on right channel at correct timestamps
    for (const segment of this.ttsAudioSegments) {
      const startSample = Math.floor((segment.startTime / 1000) * SAMPLE_RATE);

      // Skip if out of bounds
      if (startSample >= totalSamples) {
        console.warn('[GoogleLive] AI segment outside duration, skipping');
        continue;
      }

      // Combine all chunks in this segment
      const totalBytes = segment.chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0);
      const combinedPcm = new Int16Array(totalBytes / 2);
      let offset = 0;
      for (const chunk of segment.chunks) {
        const int16View = new Int16Array(chunk);
        combinedPcm.set(int16View, offset);
        offset += int16View.length;
      }

      // Convert to float and place at correct position
      for (let i = 0; i < combinedPcm.length && startSample + i < totalSamples; i++) {
        rightChannel[startSample + i] = combinedPcm[i] / 32768.0;
      }
    }

    console.log('[GoogleLive] Creating stereo WAV:', totalSamples, 'samples,', userAudioBlobs.length, 'user sessions,', this.ttsAudioSegments.length, 'AI segments');

    // Create stereo WAV
    return this.createStereoWavBlob(leftChannel, rightChannel, SAMPLE_RATE);
  }

  /**
   * Decode an audio blob to PCM Float32Array at target sample rate
   */
  private async decodeAudioBlob(blob: Blob, targetSampleRate: number): Promise<Float32Array | null> {
    try {
      const arrayBuffer = await blob.arrayBuffer();

      // Create an offline audio context for decoding
      const audioContext = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

      // Get the first channel
      const channelData = audioBuffer.getChannelData(0);

      // Resample if needed
      if (audioBuffer.sampleRate !== targetSampleRate) {
        const resampledLength = Math.floor(channelData.length * targetSampleRate / audioBuffer.sampleRate);
        const resampled = new Float32Array(resampledLength);

        for (let i = 0; i < resampledLength; i++) {
          const srcIndex = i * audioBuffer.sampleRate / targetSampleRate;
          const srcIndexFloor = Math.floor(srcIndex);
          const srcIndexCeil = Math.min(srcIndexFloor + 1, channelData.length - 1);
          const fraction = srcIndex - srcIndexFloor;

          // Linear interpolation
          resampled[i] = channelData[srcIndexFloor] * (1 - fraction) + channelData[srcIndexCeil] * fraction;
        }

        audioContext.close();
        return resampled;
      }

      audioContext.close();
      return channelData;
    } catch (error) {
      console.error('[GoogleLive] Audio decode error:', error);
      return null;
    }
  }

  /**
   * Create a stereo WAV blob from two Float32 channel arrays
   */
  private createStereoWavBlob(leftChannel: Float32Array, rightChannel: Float32Array, sampleRate: number): Blob {
    const numChannels = 2;
    const bitsPerSample = 16;
    const numSamples = leftChannel.length;
    const byteRate = sampleRate * numChannels * bitsPerSample / 8;
    const blockAlign = numChannels * bitsPerSample / 8;
    const dataSize = numSamples * blockAlign;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    // RIFF header
    this.writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    this.writeString(view, 8, 'WAVE');

    // fmt chunk
    this.writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);  // PCM
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);

    // data chunk
    this.writeString(view, 36, 'data');
    view.setUint32(40, dataSize, true);

    // Interleave stereo samples (left, right, left, right, ...)
    let offset = 44;
    for (let i = 0; i < numSamples; i++) {
      // Left channel
      const leftSample = Math.max(-1, Math.min(1, leftChannel[i]));
      view.setInt16(offset, leftSample < 0 ? leftSample * 0x8000 : leftSample * 0x7FFF, true);
      offset += 2;

      // Right channel
      const rightSample = Math.max(-1, Math.min(1, rightChannel[i]));
      view.setInt16(offset, rightSample < 0 ? rightSample * 0x8000 : rightSample * 0x7FFF, true);
      offset += 2;
    }

    const blob = new Blob([buffer], { type: 'audio/wav' });
    console.log('[GoogleLive] Combined stereo WAV created:', blob.size, 'bytes');
    return blob;
  }

  private writeString(view: DataView, offset: number, str: string): void {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  }

  getStatus(): GoogleLiveStatus {
    return this.status;
  }

  setMuted(muted: boolean): void {
    this.isMuted = muted;
    console.log('[GoogleLive] Mute:', muted);
  }

  getMuted(): boolean {
    return this.isMuted;
  }

  /**
   * Check if TTS audio is currently playing
   */
  isTTSPlaying(): boolean {
    return this.isPlaying;
  }

  getTranscripts(): TranscriptEntry[] {
    return [...this.allTranscripts];
  }

  getDurationSeconds(): number {
    if (this.startTime === 0) return 0;
    return Math.floor((Date.now() - this.startTime) / 1000);
  }

  getMeetingId(): string | undefined {
    return this.options.meetingId;
  }

  getTotalTokenCount(): number {
    return this.prevSessionTotalTokens + this.totalTokenCount;
  }

  getPromptTokenCount(): number {
    return this.prevSessionPromptTokens + this.promptTokenCount;
  }

  getResponseTokenCount(): number {
    return this.prevSessionResponseTokens + this.responseTokenCount;
  }

  getThoughtsTokenCount(): number {
    return this.prevSessionThoughtsTokens + this.thoughtsTokenCount;
  }

  getTokenUsage(): LiveApiTokenUsage {
    return {
      promptTokenCount: this.prevSessionPromptTokens + this.promptTokenCount,
      responseTokenCount: this.prevSessionResponseTokens + this.responseTokenCount,
      thoughtsTokenCount: this.prevSessionThoughtsTokens + this.thoughtsTokenCount,
      totalTokenCount: this.prevSessionTotalTokens + this.totalTokenCount,
      promptTokensDetails: this.promptTokensDetails,
      responseTokensDetails: this.responseTokensDetails,
    };
  }

  /**
   * Send text content to the Live API
   * This is a basic Live API capability for injecting text into the conversation.
   *
   * @param text - The text content to send
   * @param role - The role of the message, defaults to 'user' which the AI will respond to
   */
  sendClientContent(text: string, role: 'user' | 'model' = 'user'): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.isSetupComplete) {
      console.warn('[GoogleLive] Cannot send client content - WebSocket not ready');
      return false;
    }

    const message = {
      clientContent: {
        turns: [
          {
            role: role,
            parts: [{ text: text }]
          }
        ],
        turnComplete: true
      }
    };

    try {
      this.ws.send(JSON.stringify(message));
      console.log('[GoogleLive] Sent client content:', text.substring(0, 50) + (text.length > 50 ? '...' : ''));
      return true;
    } catch (error) {
      console.warn('[GoogleLive] Failed to send client content:', error);
      return false;
    }
  }

  /**
   * Send tool response back to the Live API after handling a tool call.
   * This must be called after receiving a toolCall message.
   *
   * @param functionResponses - Array of function responses matching the function calls
   */
  sendToolResponse(functionResponses: FunctionResponse[]): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.isSetupComplete) {
      console.warn('[GoogleLive] Cannot send tool response - WebSocket not ready');
      return false;
    }

    const message = {
      toolResponse: {
        functionResponses: functionResponses.map(fr => ({
          id: fr.id,
          name: fr.name,
          response: fr.response,
        })),
      },
    };

    try {
      this.ws.send(JSON.stringify(message));
      console.log('[GoogleLive] Sent tool response:', functionResponses.map(fr => fr.name));
      return true;
    } catch (error) {
      console.warn('[GoogleLive] Failed to send tool response:', error);
      return false;
    }
  }

  /**
   * Signal start of user speech activity (for manual VAD mode).
   * Must be called before sending audio when disableAutoVAD is enabled.
   * @returns true if sent successfully, false if WebSocket not ready
   */
  sendActivityStart(): boolean {
    console.log('[GoogleLive] sendActivityStart called - wsState:', this.ws?.readyState, 'setupComplete:', this.isSetupComplete, 'status:', this.status);

    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.isSetupComplete) {
      console.warn('[GoogleLive] Cannot send activityStart - WebSocket not ready (may be reconnecting)');
      return false;
    }

    const message = {
      realtimeInput: {
        activityStart: {},
      },
    };

    try {
      this.ws.send(JSON.stringify(message));
      console.log('[GoogleLive] Sent activityStart successfully');
      return true;
    } catch (error) {
      console.warn('[GoogleLive] Failed to send activityStart:', error);
      return false;
    }
  }

  /**
   * Signal end of user speech activity (for manual VAD mode).
   * Must be called after user stops speaking when disableAutoVAD is enabled.
   * @returns true if sent successfully, false if WebSocket not ready
   */
  sendActivityEnd(): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.isSetupComplete) {
      // This is expected during reconnection - just log a warning, not an error
      console.warn('[GoogleLive] Cannot send activityEnd - WebSocket not ready (may be reconnecting)');
      return false;
    }

    const message = {
      realtimeInput: {
        activityEnd: {},
      },
    };

    try {
      this.ws.send(JSON.stringify(message));
      console.log('[GoogleLive] Sent activityEnd');
      return true;
    } catch (error) {
      console.warn('[GoogleLive] Failed to send activityEnd:', error);
      return false;
    }
  }

  /**
   * Update the system instruction by reconnecting with a new setup message.
   * Uses session resumption to maintain conversation context.
   *
   * @param newSystemPrompt - The new system instruction to use
   * @param triggerMessage - Optional message to send after reconnect to trigger AI response (e.g., "请继续")
   * @returns Promise that resolves when reconnection is complete
   */
  async updateSystemInstruction(newSystemPrompt: string, triggerMessage?: string): Promise<void> {
    console.log('[GoogleLive] Updating system instruction...');

    // Store the new system prompt
    this.options.config.systemPrompt = newSystemPrompt;

    // Store trigger message to send after reconnect
    this.pendingTriggerMessage = triggerMessage;

    // Clear session timers (will be restarted after reconnect)
    this.clearSessionTimers();

    // Don't count this as a reconnect attempt (it's intentional)
    // Keep the reconnectAttempts as-is to not affect the actual error handling

    // Store the flag that this is an intentional reconnect for system instruction update
    this.isIntentionalReconnect = true;

    return new Promise((resolve, reject) => {
      this.pendingReconnectResolve = resolve;
      this.pendingReconnectReject = reject;

      // Cleanup current WebSocket
      if (this.ws) {
        this.ws.onclose = null;  // Prevent handleDisconnect from being called
        this.ws.close();
        this.ws = null;
      }

      // Save current session's audio blob before stopping MediaRecorder
      if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
        if (this.recordedChunks.length > 0) {
          const mimeType = this.mediaRecorder.mimeType || 'audio/webm';
          const sessionBlob = new Blob(this.recordedChunks, { type: mimeType });
          this.sessionAudioBlobs.push(sessionBlob);
          console.log('[GoogleLive] Saved session audio blob for system update:', sessionBlob.size, 'bytes');
          this.recordedChunks = [];
        }
        this.mediaRecorder.stop();
        console.log('[GoogleLive] MediaRecorder stopped for system instruction update');
      }
      this.mediaRecorder = null;

      // Cleanup audio processing (will be re-setup after reconnect)
      if (this.processor) {
        this.processor.disconnect();
        this.processor = null;
      }
      if (this.source) {
        this.source.disconnect();
        this.source = null;
      }
      if (this.audioContext) {
        this.audioContext.close();
        this.audioContext = null;
      }

      this.isSetupComplete = false;
      this.setStatus('reconnecting');

      // Reconnect with new system instruction
      this.connectGoogleLive().catch((error) => {
        console.error('[GoogleLive] Reconnect for system instruction update failed:', error);
        this.isIntentionalReconnect = false;
        this.pendingReconnectReject?.(error);
        this.pendingReconnectResolve = null;
        this.pendingReconnectReject = null;
      });
    });
  }

  // Private properties for updateSystemInstruction
  private isIntentionalReconnect = false;
  private pendingTriggerMessage?: string;
  private pendingReconnectResolve: ((value: void) => void) | null = null;
  private pendingReconnectReject: ((reason: Error) => void) | null = null;
}

// Voice options for Google Live (30 voices)
export const GOOGLE_LIVE_VOICES = [
  // Higher pitch voices
  { value: 'Zephyr', label: 'Zephyr (明亮, 高音)' },
  { value: 'Leda', label: 'Leda (年轻, 高音)' },
  { value: 'Laomedeia', label: 'Laomedeia (活泼, 高音)' },
  { value: 'Achernar', label: 'Achernar (柔和, 高音)' },
  // Middle pitch voices
  { value: 'Puck', label: 'Puck (欢快, 中音)' },
  { value: 'Kore', label: 'Kore (坚定, 中音)' },
  { value: 'Aoede', label: 'Aoede (轻柔, 中音)' },
  { value: 'Callirrhoe', label: 'Callirrhoe (随和, 中音)' },
  { value: 'Autonoe', label: 'Autonoe (明亮, 中音)' },
  { value: 'Despina', label: 'Despina (平滑, 中音)' },
  { value: 'Erinome', label: 'Erinome (清晰, 中音)' },
  { value: 'Rasalgethi', label: 'Rasalgethi (知性, 中音)' },
  { value: 'Gacrux', label: 'Gacrux (成熟, 中音)' },
  { value: 'Pulcherrima', label: 'Pulcherrima (前卫, 中音)' },
  { value: 'Vindemiatrix', label: 'Vindemiatrix (温柔, 中音)' },
  { value: 'Sadaltager', label: 'Sadaltager (博学, 中音)' },
  { value: 'Sulafat', label: 'Sulafat (温暖, 中音)' },
  // Lower middle pitch voices
  { value: 'Fenrir', label: 'Fenrir (兴奋, 中低音)' },
  { value: 'Orus', label: 'Orus (坚定, 中低音)' },
  { value: 'Iapetus', label: 'Iapetus (清晰, 中低音)' },
  { value: 'Umbriel', label: 'Umbriel (随和, 中低音)' },
  { value: 'Alnilam', label: 'Alnilam (坚定, 中低音)' },
  { value: 'Schedar', label: 'Schedar (平稳, 中低音)' },
  { value: 'Achird', label: 'Achird (友好, 中低音)' },
  { value: 'Zubenelgenubi', label: 'Zubenelgenubi (随意, 中低音)' },
  // Lower pitch voices
  { value: 'Charon', label: 'Charon (知性, 低音)' },
  { value: 'Enceladus', label: 'Enceladus (呼吸感, 低音)' },
  { value: 'Algieba', label: 'Algieba (平滑, 低音)' },
  { value: 'Algenib', label: 'Algenib (沙哑, 低音)' },
  { value: 'Sadachbia', label: 'Sadachbia (活泼, 低音)' },
];

// Default AI personas
export const AI_PERSONAS = [
  {
    id: 'assistant',
    name: '智能助手',
    description: '通用AI助手，可以回答各种问题',
    systemPrompt: '你是一个友好、专业的AI助手。用简洁清晰的语言回答用户问题，必要时提供详细解释。请用中文回答。',
    voice: 'Aoede',
    icon: '🤖',
  },
  {
    id: 'english-tutor',
    name: '英语老师',
    description: '帮助你练习英语口语',
    systemPrompt: 'You are an encouraging English tutor. Help the user practice English conversation. Correct their mistakes gently and offer better expressions. Speak mostly in English but can explain in Chinese if needed.',
    voice: 'Zephyr',
    icon: '📚',
  },
  {
    id: 'storyteller',
    name: '故事大师',
    description: '讲述精彩的故事',
    systemPrompt: '你是一个富有想象力的故事大师。用生动、有趣的语言讲述故事，让听众沉浸其中。可以根据用户的提示创作新故事，或者继续现有的故事情节。请用中文讲述。',
    voice: 'Charon',
    icon: '📖',
  },
  {
    id: 'interviewer',
    name: '面试官',
    description: '模拟工作面试',
    systemPrompt: '你是一位专业的面试官，正在进行技术面试。根据候选人的回答提出follow-up问题，评估他们的技术能力和表达能力。提供建设性的反馈。',
    voice: 'Kore',
    icon: '💼',
  },
];
