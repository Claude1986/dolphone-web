/**
 * Linear Pipeline Agent Module
 *
 * Implements a 3-stage linear pipeline architecture for conversations:
 * 1. Pre-conversation (optional): Preparation/analysis before the conversation starts
 * 2. Conversation: Real-time voice conversation using Live API
 * 3. Post-conversation (optional): Summary/wrap-up after the conversation ends
 *
 * Each stage can have its own model and prompt configuration.
 * Only the Live API stage (conversation) is required.
 */

import { GoogleLiveClient, TranscriptEntry } from '../google-live-client';

// Available models for each stage
export const LINEAR_PIPELINE_MODELS = {
  // Pre and Post stages use text LLMs
  text: [
    { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
    { value: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite' },
    { value: 'gemini-3-pro-preview', label: 'Gemini 3 Pro Preview' },
  ],
  // Live API stage uses audio-native models
  liveApi: [
    { value: 'gemini-2.5-flash-native-audio-preview-12-2025', label: 'Gemini 2.5 Flash Native Audio (Dec 2025)' },
    { value: 'gemini-2.5-flash-native-audio-preview-09-2025', label: 'Gemini 2.5 Flash Native Audio (Sep 2025)' },
  ],
};

// Default models for each stage
export const LINEAR_PIPELINE_DEFAULTS = {
  pre: {
    enabled: false,
    model: 'gemini-2.5-flash',
  },
  live: {
    model: 'gemini-2.5-flash-native-audio-preview-12-2025',
    responseModality: 'AUDIO' as const,
  },
  inline: {
    enabled: false,
    model: 'gemini-2.5-flash-lite',
  },
  post: {
    enabled: false,
    model: 'gemini-2.5-flash',
  },
};

/**
 * Pre-conversation stage configuration
 * Optional stage that runs before the Live API conversation
 */
export interface PreConversationConfig {
  /** Whether this stage is enabled */
  enabled: boolean;
  /** Model to use for pre-conversation processing */
  model: string;
  /** Prompt template for pre-conversation processing */
  prompt: string;
}

/** Response modality options for Live API */
export type LiveResponseModality = 'AUDIO' | 'TEXT';

/**
 * Live API conversation stage configuration
 * Required stage for real-time voice conversation
 */
export interface LiveConversationConfig {
  /** Model to use for Live API (audio-native model) */
  model: string;
  /** System instruction for the Live API session */
  systemInstruction: string;
  /** Response modality: AUDIO (default) or TEXT */
  responseModality?: LiveResponseModality;
}

/**
 * Inline processing stage configuration
 * Optional stage that triggers after each Live API text response
 */
export interface InlineProcessingConfig {
  /** Whether this stage is enabled */
  enabled: boolean;
  /** Model to use for inline processing (fast, lightweight model recommended) */
  model: string;
  /** Prompt template for inline processing */
  prompt: string;
}

/**
 * Post-conversation stage configuration
 * Optional stage that runs after the Live API conversation ends
 */
export interface PostConversationConfig {
  /** Whether this stage is enabled */
  enabled: boolean;
  /** Model to use for post-conversation processing */
  model: string;
  /** Prompt template for post-conversation summary/processing */
  prompt: string;
}

/**
 * Complete Linear Pipeline Agent configuration
 * Stored in persona's agent_config field
 */
export interface LinearPipelineAgentConfig {
  type: 'LINEAR_PIPELINE';
  /** Pre-conversation stage (optional) */
  pre: PreConversationConfig;
  /** Live API conversation stage (required) */
  live: LiveConversationConfig;
  /** Inline processing stage (optional) - triggers after each Live API response */
  inline: InlineProcessingConfig;
  /** Post-conversation stage (optional) */
  post: PostConversationConfig;
}

/**
 * Result from pre-conversation processing
 */
export interface PreConversationResult {
  success: boolean;
  /** Processed context to inject into Live API session */
  context?: string;
  /** Optional enriched system instruction */
  enrichedSystemInstruction?: string;
  /** Raw response from the pre-conversation LLM */
  rawResponse?: string;
  /** YouTube video ID extracted from pre-stage output (for YouTube source mode) */
  videoId?: string;
  error?: string;
}

/**
 * Result from inline processing (after each Live API response)
 */
export interface InlineProcessingResult {
  success: boolean;
  /** Processed output from inline stage */
  output?: string;
  /** Raw response from the inline LLM */
  rawResponse?: string;
  error?: string;
}

/**
 * Result from post-conversation processing
 */
export interface PostConversationResult {
  success: boolean;
  /** Summary of the conversation */
  summary?: string;
  /** Key points or takeaways */
  keyPoints?: string[];
  /** Any follow-up recommendations */
  recommendations?: string;
  /** Raw response from the post-conversation LLM */
  rawResponse?: string;
  error?: string;
}

/**
 * Configuration for LinearPipelineAgent instance
 */
export interface LinearPipelineAgentInstanceConfig {
  /** The GoogleLiveClient instance for live conversation */
  client: GoogleLiveClient;
  /** The pipeline configuration from persona */
  pipelineConfig: LinearPipelineAgentConfig;
  /** Optional user-provided context/material for pre-processing */
  userContext?: string;
  /** Callback when pre-conversation completes */
  onPreComplete?: (result: PreConversationResult) => void;
  /** Callback when inline processing completes (after each AI response) */
  onInlineComplete?: (result: InlineProcessingResult) => void;
  /** Callback when post-conversation completes */
  onPostComplete?: (result: PostConversationResult) => void;
  /** Callback on error */
  onError?: (error: Error, stage: 'pre' | 'live' | 'inline' | 'post') => void;
}

/**
 * Placeholder constants for Linear Pipeline prompts
 */
export const LINEAR_PIPELINE_PLACEHOLDERS = {
  // Pre-conversation placeholders
  pre: {
    /** User-provided context or material */
    USER_CONTEXT: '{{USER_CONTEXT}}',
    /** User's language setting */
    USER_LANGUAGE: '{{USER_LANGUAGE}}',
  },
  // Live API placeholders
  live: {
    /** Output from pre-conversation stage (if enabled) */
    PRE_STAGE_OUTPUT: '{{PRE_STAGE_OUTPUT}}',
    /** User's language setting */
    USER_LANGUAGE: '{{USER_LANGUAGE}}',
  },
  // Inline processing placeholders
  inline: {
    /** The latest AI response text from Live API */
    AI_RESPONSE: '{{AI_RESPONSE}}',
    /** Recent conversation history */
    RECENT_HISTORY: '{{RECENT_HISTORY}}',
    /** Output from pre-conversation stage (if enabled) */
    PRE_STAGE_OUTPUT: '{{PRE_STAGE_OUTPUT}}',
    /** User's language setting */
    USER_LANGUAGE: '{{USER_LANGUAGE}}',
  },
  // Post-conversation placeholders
  post: {
    /** Full conversation transcript */
    CONVERSATION_TRANSCRIPT: '{{CONVERSATION_TRANSCRIPT}}',
    /** Output from pre-conversation stage (if enabled) */
    PRE_STAGE_OUTPUT: '{{PRE_STAGE_OUTPUT}}',
    /** User's language setting */
    USER_LANGUAGE: '{{USER_LANGUAGE}}',
  },
};

/**
 * LinearPipelineAgent Class
 *
 * Manages the 3-stage linear pipeline for conversations.
 * Handles coordination between pre-conversation, live conversation, and post-conversation stages.
 */
export class LinearPipelineAgent {
  private client: GoogleLiveClient;
  private pipelineConfig: LinearPipelineAgentConfig;
  private userContext?: string;

  // Stage state
  private preResult: PreConversationResult | null = null;
  private transcripts: TranscriptEntry[] = [];
  private isRunning: boolean = false;

  // Callbacks
  private onPreComplete?: LinearPipelineAgentInstanceConfig['onPreComplete'];
  private onInlineComplete?: LinearPipelineAgentInstanceConfig['onInlineComplete'];
  private onPostComplete?: LinearPipelineAgentInstanceConfig['onPostComplete'];
  private onError?: LinearPipelineAgentInstanceConfig['onError'];

  constructor(config: LinearPipelineAgentInstanceConfig) {
    this.client = config.client;
    this.pipelineConfig = config.pipelineConfig;
    this.userContext = config.userContext;
    this.onPreComplete = config.onPreComplete;
    this.onInlineComplete = config.onInlineComplete;
    this.onPostComplete = config.onPostComplete;
    this.onError = config.onError;

    console.log('[LinearPipelineAgent] Initialized with config:', {
      preEnabled: this.pipelineConfig.pre.enabled,
      liveModel: this.pipelineConfig.live.model,
      inlineEnabled: this.pipelineConfig.inline?.enabled ?? false,
      postEnabled: this.pipelineConfig.post.enabled,
    });
  }

  /**
   * Run pre-conversation stage if enabled
   * Should be called before starting the Live API session
   *
   * @param apiCall - Function to call the backend API for pre-processing
   * @param userLanguage - User's language setting
   * @returns PreConversationResult or null if stage is disabled
   */
  async runPreConversation(
    apiCall: (model: string, prompt: string) => Promise<{ success: boolean; response?: string; error?: string }>,
    userLanguage: string = 'English'
  ): Promise<PreConversationResult | null> {
    if (!this.pipelineConfig.pre.enabled) {
      console.log('[LinearPipelineAgent] Pre-conversation stage disabled, skipping');
      return null;
    }

    console.log('[LinearPipelineAgent] Running pre-conversation stage');

    try {
      // Build prompt with placeholders replaced
      let prompt = this.pipelineConfig.pre.prompt || '';
      prompt = prompt.replace(LINEAR_PIPELINE_PLACEHOLDERS.pre.USER_CONTEXT, this.userContext || '');
      prompt = prompt.replace(LINEAR_PIPELINE_PLACEHOLDERS.pre.USER_LANGUAGE, userLanguage);

      // Call the API
      const result = await apiCall(this.pipelineConfig.pre.model, prompt);

      if (!result.success || !result.response) {
        const error = result.error || 'Pre-conversation processing failed';
        this.preResult = { success: false, error };
        this.onError?.(new Error(error), 'pre');
        return this.preResult;
      }

      // Try to parse JSON from the response to extract video_id
      let videoId: string | undefined;
      try {
        let jsonStr = result.response;
        // Try to extract JSON from markdown code blocks
        const jsonMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
        if (jsonMatch) {
          jsonStr = jsonMatch[1].trim();
        }
        const parsed = JSON.parse(jsonStr);
        if (parsed.video_id) {
          videoId = parsed.video_id;
          console.log('[LinearPipelineAgent] Extracted video_id from pre-stage:', videoId);
        }
      } catch {
        // Not JSON or no video_id field, that's fine
      }

      this.preResult = {
        success: true,
        context: result.response,
        rawResponse: result.response,
        videoId,
      };

      this.onPreComplete?.(this.preResult);
      console.log('[LinearPipelineAgent] Pre-conversation completed successfully');

      return this.preResult;
    } catch (error) {
      const err = error as Error;
      this.preResult = { success: false, error: err.message };
      this.onError?.(err, 'pre');
      return this.preResult;
    }
  }

  /**
   * Get the system instruction for Live API session
   * Incorporates pre-conversation output if available
   *
   * @param userLanguage - User's language setting
   * @returns Processed system instruction for Live API
   */
  getSystemInstruction(userLanguage: string = 'English'): string {
    let instruction = this.pipelineConfig.live.systemInstruction || '';

    // Replace placeholders
    instruction = instruction.replace(
      LINEAR_PIPELINE_PLACEHOLDERS.live.PRE_STAGE_OUTPUT,
      this.preResult?.context || ''
    );
    instruction = instruction.replace(
      LINEAR_PIPELINE_PLACEHOLDERS.live.USER_LANGUAGE,
      userLanguage
    );

    return instruction;
  }

  /**
   * Start monitoring the live conversation
   */
  start(): void {
    this.isRunning = true;
    console.log('[LinearPipelineAgent] Started monitoring live conversation');
  }

  /**
   * Stop monitoring the live conversation
   */
  stop(): void {
    this.isRunning = false;
    console.log('[LinearPipelineAgent] Stopped monitoring');
  }

  /**
   * Update transcripts during live conversation
   * Call this whenever transcripts are updated
   */
  updateTranscripts(transcripts: TranscriptEntry[]): void {
    this.transcripts = transcripts;
  }

  /**
   * Run inline processing after each Live API response (if enabled)
   * Should be called after each AI response is received
   *
   * @param apiCall - Function to call the backend API for inline processing
   * @param aiResponse - The latest AI response text from Live API
   * @param userLanguage - User's language setting
   * @returns InlineProcessingResult or null if stage is disabled
   */
  async runInlineProcessing(
    apiCall: (model: string, prompt: string) => Promise<{ success: boolean; response?: string; error?: string }>,
    aiResponse: string,
    userLanguage: string = 'English'
  ): Promise<InlineProcessingResult | null> {
    if (!this.pipelineConfig.inline?.enabled) {
      return null;
    }

    console.log('[LinearPipelineAgent] Running inline processing');

    try {
      // Build recent history string (last 5 entries)
      const recentHistory = this.transcripts
        .slice(-5)
        .map(t => `${t.role === 'user' ? 'User' : 'AI'}: ${t.text}`)
        .join('\n');

      // Build prompt with placeholders replaced
      let prompt = this.pipelineConfig.inline.prompt || '';
      prompt = prompt.replace(LINEAR_PIPELINE_PLACEHOLDERS.inline.AI_RESPONSE, aiResponse);
      prompt = prompt.replace(LINEAR_PIPELINE_PLACEHOLDERS.inline.RECENT_HISTORY, recentHistory);
      prompt = prompt.replace(LINEAR_PIPELINE_PLACEHOLDERS.inline.PRE_STAGE_OUTPUT, this.preResult?.context || '');
      prompt = prompt.replace(LINEAR_PIPELINE_PLACEHOLDERS.inline.USER_LANGUAGE, userLanguage);

      // Call the API
      const result = await apiCall(this.pipelineConfig.inline.model, prompt);

      if (!result.success || !result.response) {
        const error = result.error || 'Inline processing failed';
        this.onError?.(new Error(error), 'inline');
        return { success: false, error };
      }

      const inlineResult: InlineProcessingResult = {
        success: true,
        output: result.response,
        rawResponse: result.response,
      };

      this.onInlineComplete?.(inlineResult);
      console.log('[LinearPipelineAgent] Inline processing completed');

      return inlineResult;
    } catch (error) {
      const err = error as Error;
      this.onError?.(err, 'inline');
      return { success: false, error: err.message };
    }
  }

  /**
   * Check if inline processing is enabled
   */
  isInlineEnabled(): boolean {
    return this.pipelineConfig.inline?.enabled ?? false;
  }

  /**
   * Run post-conversation stage if enabled
   * Should be called after the Live API session ends
   *
   * @param apiCall - Function to call the backend API for post-processing
   * @param userLanguage - User's language setting
   * @returns PostConversationResult or null if stage is disabled
   */
  async runPostConversation(
    apiCall: (model: string, prompt: string) => Promise<{ success: boolean; response?: string; error?: string }>,
    userLanguage: string = 'English'
  ): Promise<PostConversationResult | null> {
    if (!this.pipelineConfig.post.enabled) {
      console.log('[LinearPipelineAgent] Post-conversation stage disabled, skipping');
      return null;
    }

    console.log('[LinearPipelineAgent] Running post-conversation stage');

    try {
      // Build transcript string
      const transcriptStr = this.transcripts
        .map(t => `${t.role === 'user' ? 'User' : 'AI'}: ${t.text}`)
        .join('\n');

      // Build prompt with placeholders replaced
      let prompt = this.pipelineConfig.post.prompt || '';
      prompt = prompt.replace(LINEAR_PIPELINE_PLACEHOLDERS.post.CONVERSATION_TRANSCRIPT, transcriptStr);
      prompt = prompt.replace(LINEAR_PIPELINE_PLACEHOLDERS.post.PRE_STAGE_OUTPUT, this.preResult?.context || '');
      prompt = prompt.replace(LINEAR_PIPELINE_PLACEHOLDERS.post.USER_LANGUAGE, userLanguage);

      // Call the API
      const result = await apiCall(this.pipelineConfig.post.model, prompt);

      if (!result.success || !result.response) {
        const error = result.error || 'Post-conversation processing failed';
        this.onError?.(new Error(error), 'post');
        return { success: false, error };
      }

      // Try to parse structured response
      let postResult: PostConversationResult;
      try {
        const parsed = JSON.parse(result.response);
        postResult = {
          success: true,
          summary: parsed.summary,
          keyPoints: parsed.keyPoints || parsed.key_points,
          recommendations: parsed.recommendations,
          rawResponse: result.response,
        };
      } catch {
        // If not JSON, treat as plain summary
        postResult = {
          success: true,
          summary: result.response,
          rawResponse: result.response,
        };
      }

      this.onPostComplete?.(postResult);
      console.log('[LinearPipelineAgent] Post-conversation completed successfully');

      return postResult;
    } catch (error) {
      const err = error as Error;
      this.onError?.(err, 'post');
      return { success: false, error: err.message };
    }
  }

  /**
   * Get the pre-conversation result
   */
  getPreResult(): PreConversationResult | null {
    return this.preResult;
  }

  /**
   * Get current transcripts
   */
  getTranscripts(): TranscriptEntry[] {
    return this.transcripts;
  }

  /**
   * Check if agent is running
   */
  isAgentRunning(): boolean {
    return this.isRunning;
  }
}

/**
 * Create a default Linear Pipeline Agent config
 */
export function createDefaultLinearPipelineConfig(): LinearPipelineAgentConfig {
  return {
    type: 'LINEAR_PIPELINE',
    pre: {
      enabled: false,
      model: LINEAR_PIPELINE_DEFAULTS.pre.model,
      prompt: '',
    },
    live: {
      model: LINEAR_PIPELINE_DEFAULTS.live.model,
      systemInstruction: '',
      responseModality: LINEAR_PIPELINE_DEFAULTS.live.responseModality,
    },
    inline: {
      enabled: false,
      model: LINEAR_PIPELINE_DEFAULTS.inline.model,
      prompt: '',
    },
    post: {
      enabled: false,
      model: LINEAR_PIPELINE_DEFAULTS.post.model,
      prompt: '',
    },
  };
}
