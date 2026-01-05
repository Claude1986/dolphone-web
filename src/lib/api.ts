import { getIdToken } from "./firebase";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "https://api.dolphone.us";

interface ApiResponse<T> {
  data?: T;
  error?: string;
  message?: string;
}

async function fetchWithAuth<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const token = await getIdToken();

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  // Merge existing headers if any
  if (options.headers) {
    const existingHeaders = options.headers as Record<string, string>;
    Object.assign(headers, existingHeaders);
  }

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      return { error: data.error || "Request failed", message: data.message };
    }

    return { data };
  } catch (error) {
    return { error: "network_error", message: (error as Error).message };
  }
}

// Auth API
export async function verifyAuth() {
  return fetchWithAuth<{
    user: {
      id: string;
      email: string;
      display_name: string;
      photo_url: string;
      is_pro: boolean;
      created_at: string;
    };
    subscription: {
      status: string;
      product_id: string;
      expires_at: string;
    } | null;
    is_new_user: boolean;
  }>("/api/auth/verify", { method: "POST" });
}

// User API
export async function getMe() {
  return fetchWithAuth<{
    id: string;
    email: string;
    display_name: string;
    photo_url: string;
    is_pro: boolean;
    is_active: boolean;
    created_at: string;
    last_login_at: string;
  }>("/api/users/me");
}

export async function updateMe(updates: { display_name?: string }) {
  return fetchWithAuth("/api/users/me", {
    method: "PATCH",
    body: JSON.stringify(updates),
  });
}

// Settings API
export async function getSettings() {
  return fetchWithAuth<{
    language: string;
    theme: string;
    push_enabled: boolean;
    email_enabled: boolean;
    upload_recordings: boolean;
  }>("/api/settings/me");
}

export async function updateSettings(updates: {
  language?: string;
  theme?: string;
  push_enabled?: boolean;
  email_enabled?: boolean;
  upload_recordings?: boolean;
}) {
  return fetchWithAuth("/api/settings/me", {
    method: "PATCH",
    body: JSON.stringify(updates),
  });
}

// Subscription API
export async function getSubscription() {
  return fetchWithAuth<{
    status: string;
    is_pro: boolean;
    product_id?: string;
    platform?: string;
    expires_at?: string;
    purchased_at?: string;
    is_trial?: boolean;
    is_auto_renew?: boolean;
    limits: {
      monthly_seconds: number;
      max_session_seconds: number;
    };
  }>("/api/subscriptions/me");
}

export async function getUsage() {
  return fetchWithAuth<{
    cycle_start: string;
    total_seconds: number;
    session_count: number;
    limit_seconds: number;
    remaining_seconds: number;
    usage_percent: number;
    is_pro: boolean;
  }>("/api/subscriptions/usage");
}

export async function checkSubscription() {
  return fetchWithAuth<{
    can_start_session: boolean;
    available_seconds: number;
    remaining_quota_seconds: number;
    is_pro: boolean;
    upgrade_required: boolean;
  }>("/api/subscriptions/check");
}

// Sessions API
export async function getSessions(limit = 20, offset = 0) {
  return fetchWithAuth<{
    sessions: Array<{
      id: string;
      session_type: string;
      status: string;
      duration_seconds: number;
      created_at: string;
      ended_at: string;
    }>;
    limit: number;
    offset: number;
  }>(`/api/sessions?limit=${limit}&offset=${offset}`);
}

export async function getSession(sessionId: string) {
  return fetchWithAuth<{
    id: string;
    session_type: string;
    status: string;
    duration_seconds: number;
    created_at: string;
    ended_at: string;
    transcript?: unknown;
  }>(`/api/sessions/${sessionId}`);
}

// Meetings API
export interface Meeting {
  id: string;
  user_id: string;
  title: string;
  persona_id: string;
  voice: string;
  lesson_plans_id: string | null;
  status: string;
  duration_seconds: number;
  started_at: string;
  ended_at: string | null;
  created_at: string;
  updated_at: string;
}

// Transcript entry format (for UI display, loaded from R2 files)
export interface MeetingTranscript {
  id?: string;
  meeting_id?: string;
  role: 'user' | 'assistant';
  content?: string;
  text?: string;  // Alternative field name from R2 format
  timestamp_ms?: number;
  timestamp?: number;  // Alternative field name from R2 format
  start_time_ms?: number;
  startTime?: number;  // Alternative field name from R2 format
  end_time_ms?: number;
  endTime?: number;  // Alternative field name from R2 format
  created_at?: string;
}

export async function createMeeting(options: {
  title?: string;
  personaId?: string;
  personaName?: string;
  systemPrompt?: string;
  voice?: string;
  lessonPlansId?: string;
}) {
  return fetchWithAuth<{
    success: boolean;
    meeting: {
      id: string;
      title: string;
      personaId: string;
    };
  }>("/api/meetings/create", {
    method: "POST",
    body: JSON.stringify(options),
  });
}

export async function getMeetings(limit = 20, offset = 0, personaId?: string) {
  const params = new URLSearchParams({
    limit: limit.toString(),
    offset: offset.toString(),
  });
  if (personaId) {
    params.set('persona_id', personaId);
  }
  return fetchWithAuth<{
    success: boolean;
    meetings: Meeting[];
    total: number;
    limit: number;
    offset: number;
  }>(`/api/meetings?${params.toString()}`);
}

export async function getMeetingStats() {
  return fetchWithAuth<{
    success: boolean;
    countsByPersona: Record<string, number>;
  }>("/api/meetings/stats");
}

export async function getMeeting(meetingId: string) {
  return fetchWithAuth<{
    success: boolean;
    meeting: Meeting;
  }>(`/api/meetings/${meetingId}`);
}

export async function completeMeeting(meetingId: string, data: {
  durationSeconds?: number;
  tokenUsage?: TokenUsage;  // Token usage to record
}) {
  return fetchWithAuth<{
    success: boolean;
    meeting: {
      id: string;
      status: string;
      durationSeconds: number;
    };
  }>(`/api/meetings/${meetingId}/complete`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export interface TranscriptForUpload {
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  startTime: number;
  endTime: number;
}

export async function uploadMeetingMedia(
  meetingId: string,
  options: {
    combinedAudio?: Blob | null;  // Stereo WAV: left=user, right=AI
    transcripts?: TranscriptForUpload[];
  }
) {
  const token = await getIdToken();

  const formData = new FormData();

  if (options.combinedAudio) {
    formData.append('combinedAudio', options.combinedAudio, 'recording.wav');
  }

  if (options.transcripts && options.transcripts.length > 0) {
    formData.append('transcript', JSON.stringify(options.transcripts));
  }

  const headers: Record<string, string> = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/api/meetings/${meetingId}/upload`, {
      method: 'POST',
      headers,
      body: formData,
    });

    const data = await response.json();

    if (!response.ok) {
      return { error: data.error || 'Upload failed', message: data.message };
    }

    return { data };
  } catch (error) {
    return { error: 'network_error', message: (error as Error).message };
  }
}

export async function getMeetingMedia(meetingId: string) {
  return fetchWithAuth<{
    success: boolean;
    meetingId: string;
    media: {
      combinedAudio?: { url: string; size: number; contentType: string };
      transcript?: { url: string; size: number };
    };
  }>(`/api/meetings/${meetingId}/media`);
}

export async function deleteMeeting(meetingId: string) {
  return fetchWithAuth<{
    success: boolean;
    meetingId: string;
  }>(`/api/meetings/${meetingId}/delete`, {
    method: "POST",
  });
}

export async function deleteAllRecordings() {
  return fetchWithAuth<{
    success: boolean;
    deletedCount: number;
    deletedFileCount: number;
  }>(`/api/recordings/delete-all`, {
    method: "POST",
  });
}

export async function deletePersonaRecordings(personaId: string) {
  return fetchWithAuth<{
    success: boolean;
    deletedCount: number;
    deletedFileCount: number;
    personaId: string;
  }>(`/api/recordings/delete-by-persona/${personaId}`, {
    method: "POST",
  });
}

export interface TokenUsage {
  tokenType: string;  // e.g., 'gemini-live', 'gemini-flash'
  tokenCount: number; // Total number of tokens consumed
  // Detailed breakdown (optional, for more accurate cost calculation)
  promptTokenCount?: number;    // Input tokens
  responseTokenCount?: number;  // Output tokens (including thoughts)
  thoughtsTokenCount?: number;  // Thinking tokens
}

export async function meetingHeartbeat(meetingId: string, durationSeconds: number, tokenUsage?: TokenUsage) {
  return fetchWithAuth<{
    success: boolean;
    meetingId: string;
    durationSeconds: number;
    incrementalSeconds: number;
    // Token balance info (returned when tokenUsage is provided)
    tokenBalance?: number;
    canContinue?: boolean;
    insufficientTokens?: boolean;
  }>(`/api/meetings/${meetingId}/heartbeat`, {
    method: "POST",
    body: JSON.stringify({ durationSeconds, tokenUsage }),
  });
}

// Agent modes
export type AgentMode = 'default' | 'actor-critic-planner' | 'linear-pipeline' | 'plan-execute';

export const AGENT_MODES: { value: AgentMode; label: string; description: string }[] = [
  {
    value: 'default',
    label: '标准模式',
    description: '普通对话模式，无任务规划',
  },
  {
    value: 'actor-critic-planner',
    label: 'Actor-Critic-Planner',
    description: '适合教学场景：AI 根据课程计划引导学习，实时监控进度',
  },
  {
    value: 'linear-pipeline',
    label: 'Linear Pipeline',
    description: '三阶段流水线：对话前准备（可选）→ 实时语音对话 → 对话后总结（可选）',
  },
  {
    value: 'plan-execute',
    label: 'Plan-Execute',
    description: '结构化练习：Planner 生成任务列表，Executor 逐个执行，适合口语练习',
  },
];

// Agent Config for ACP (Actor-Critic-Planner) architecture
export interface ACPAgentConfig {
  type: 'ACP_ARCHITECTURE';
  // Planner: generates lesson plan (static planning)
  planner: {
    model: string;
    prompt: string;
  };
  // Actor: real-time interaction via Live API
  actor: {
    model: string;
    system_instruction: string;
  };
  // Critic (Supervisor): periodic evaluation
  critic: {
    model: string;
    prompt: string;
    check_interval_turns: number;
  };
  // Dynamic system instruction mode: reconnect and update system instruction on each step change
  // When false (default): inject step instruction via clientContent
  // When true: reconnect with new system instruction that includes current step details
  dynamic_system_instruction?: boolean;
}

// Linear Pipeline Agent Config (4-stage pipeline)
export interface LinearPipelineAgentConfig {
  type: 'LINEAR_PIPELINE';
  // Pre-conversation stage (optional): preparation/analysis before conversation
  pre: {
    enabled: boolean;
    model: string;
    prompt: string;
  };
  // Live API stage (required): real-time voice conversation
  live: {
    model: string;
    systemInstruction: string;
    responseModality?: 'AUDIO' | 'TEXT';  // Response modality: AUDIO (default) or TEXT
  };
  // Inline stage (optional): triggered after each Live API text response
  inline: {
    enabled: boolean;
    model: string;
    prompt: string;
  };
  // Post-conversation stage (optional): summary/wrap-up after conversation
  post: {
    enabled: boolean;
    model: string;
    prompt: string;
  };
}

// Plan-Execute Agent Config (structured practice tasks)
export interface PlanExecuteAgentConfig {
  type: 'PLAN_EXECUTE';
  // Planner: generates task list based on user level (runs once at initialization)
  planner: {
    model: string;
    prompt: string;
  };
  // Executor: real-time interaction via Live API
  executor: {
    model: string;
    system_instruction: string;
  };
  // Max turns per task before forcing progression
  max_task_turns: number;
}

export type AgentConfig = ACPAgentConfig | LinearPipelineAgentConfig | PlanExecuteAgentConfig | null;

// Available models for each component
export const PLANNER_MODELS = [
  { value: 'gemini-3-pro-preview', label: 'Gemini 3 Pro Preview (推荐)' },
];

export const ACTOR_MODELS = [
  { value: 'gemini-2.5-flash-native-audio-preview-09-2025', label: 'Gemini 2.5 Flash Native Audio (Live API)' },
];

export const CRITIC_MODELS = [
  { value: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite (推荐)' },
];

// Linear Pipeline Models
export const LINEAR_PIPELINE_TEXT_MODELS = [
  { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
  { value: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite' },
  { value: 'gemini-3-pro-preview', label: 'Gemini 3 Pro Preview' },
];

export const LINEAR_PIPELINE_LIVE_MODELS = [
  { value: 'gemini-2.5-flash-native-audio-preview-12-2025', label: 'Gemini 2.5 Flash Native Audio (Dec 2025)' },
  { value: 'gemini-2.5-flash-native-audio-preview-09-2025', label: 'Gemini 2.5 Flash Native Audio (Sep 2025)' },
];

export const LINEAR_PIPELINE_DEFAULTS = {
  pre: { enabled: false, model: 'gemini-2.5-flash' },
  live: { model: 'gemini-2.5-flash-native-audio-preview-12-2025', responseModality: 'AUDIO' as const },
  inline: { enabled: false, model: 'gemini-2.5-flash-lite' },
  post: { enabled: false, model: 'gemini-2.5-flash' },
};

// Persona translations for multi-language support
export interface PersonaTranslation {
  name: string;
  description: string;
  tags: string[];
}

export type PersonaTranslations = Record<string, PersonaTranslation>;

/**
 * Get localized persona content based on user's locale
 * Translations object contains all languages, just look up by userLocale
 * Falls back to original content if translation is not available
 */
export function getLocalizedPersona<T extends {
  name: string;
  description: string;
  tags: string[];
  translations: PersonaTranslations | string | null;
  source_locale?: string;
}>(
  persona: T,
  userLocale: string
): { name: string; description: string; tags: string[] } {
  // Parse translations if it's a JSON string (from database)
  let translations: PersonaTranslations | null = null;
  if (persona.translations) {
    if (typeof persona.translations === 'string') {
      try {
        translations = JSON.parse(persona.translations);
      } catch {
        // Failed to parse, will fall back to original
      }
    } else {
      translations = persona.translations as PersonaTranslations;
    }
  }

  // Look up translation for user's locale (translations contains all languages)
  const translation = translations?.[userLocale];
  if (translation) {
    return {
      name: translation.name || persona.name,
      description: translation.description || persona.description,
      tags: translation.tags?.length > 0 ? translation.tags : persona.tags,
    };
  }

  // Fall back to original content if no translation found
  return {
    name: persona.name,
    description: persona.description,
    tags: persona.tags,
  };
}

// Personas API
export interface Persona {
  id: string;
  owner_id: string;
  name: string;
  voice: string;
  prompt: string;
  description: string;
  tags: string[];
  icon: string;
  image_url?: string | null;
  is_shared: boolean;
  is_owner: boolean;
  agent_mode: AgentMode;
  agent_config: AgentConfig;
  source_locale: string;
  translations: PersonaTranslations | string | null;
  direct_conversation: boolean;
  enable_affective_dialog: boolean;  // Gemini adjusts response based on emotional expression
  enable_proactive_audio: boolean;   // Gemini can decide not to respond if irrelevant
  created_at: string;
  updated_at: string;
}

export async function createPersona(data: {
  name: string;
  voice?: string;
  prompt: string;
  description?: string;
  tags?: string[];
  icon?: string;
  image_url?: string;
  is_shared?: boolean;
  agent_mode?: AgentMode;
  agent_config?: AgentConfig;
  source_locale?: string;
  translations?: PersonaTranslations;
  direct_conversation?: boolean;
  enable_affective_dialog?: boolean;
  enable_proactive_audio?: boolean;
}) {
  return fetchWithAuth<{
    success: boolean;
    persona: Persona;
  }>("/api/personas", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function getPersonas(options?: {
  include_shared?: boolean;
  limit?: number;
  offset?: number;
}) {
  const params = new URLSearchParams();
  if (options?.include_shared !== undefined) {
    params.set("include_shared", String(options.include_shared));
  }
  if (options?.limit) params.set("limit", String(options.limit));
  if (options?.offset) params.set("offset", String(options.offset));

  const query = params.toString() ? `?${params.toString()}` : "";
  return fetchWithAuth<{
    success: boolean;
    personas: Persona[];
    total: number;
    limit: number;
    offset: number;
  }>(`/api/personas${query}`);
}

export async function getPersona(personaId: string) {
  return fetchWithAuth<{
    success: boolean;
    persona: Persona;
  }>(`/api/personas/${personaId}`);
}

export async function updatePersona(
  personaId: string,
  data: {
    name?: string;
    voice?: string;
    prompt?: string;
    description?: string;
    tags?: string[];
    icon?: string;
    image_url?: string | null;
    is_shared?: boolean;
    agent_mode?: AgentMode;
    agent_config?: AgentConfig;
    source_locale?: string;
    translations?: PersonaTranslations;
    direct_conversation?: boolean;
    enable_affective_dialog?: boolean;
    enable_proactive_audio?: boolean;
  }
) {
  return fetchWithAuth<{
    success: boolean;
    persona: Persona;
  }>(`/api/personas/${personaId}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export async function deletePersona(personaId: string) {
  return fetchWithAuth<{
    success: boolean;
    personaId: string;
  }>(`/api/personas/${personaId}`, {
    method: "DELETE",
  });
}

// Public Persona type (subset of Persona without sensitive data)
export interface PublicPersona {
  id: string;
  name: string;
  description: string;
  tags: string[];
  icon: string;
  image_url?: string | null;
  voice: string;
  agent_mode: AgentMode;
  owner_name: string;
  owner_avatar: string | null;
  created_at: string;
  source_locale: string;
  translations: PersonaTranslations | string | null;
}

// Get public personas (no auth required)
export async function getPublicPersonas(options?: {
  search?: string;
  limit?: number;
  offset?: number;
}) {
  const params = new URLSearchParams();
  if (options?.search) params.set("search", options.search);
  if (options?.limit) params.set("limit", String(options.limit));
  if (options?.offset) params.set("offset", String(options.offset));

  const query = params.toString() ? `?${params.toString()}` : "";

  try {
    const response = await fetch(`${API_BASE_URL}/api/personas/public${query}`, {
      method: "GET",
      headers: { "Content-Type": "application/json" },
    });
    const result = await response.json();
    if (!response.ok) {
      return { error: result.error || "Request failed", message: result.message };
    }
    return {
      data: result as {
        success: boolean;
        personas: PublicPersona[];
        total: number;
        limit: number;
        offset: number;
      },
    };
  } catch (error) {
    return { error: "network_error", message: (error as Error).message };
  }
}

// Categories API - for homepage sections
export interface CategoryPersona {
  id: string;
  name: string;
  description: string;
  icon: string;
  image_url?: string | null;
  voice: string;
  is_shared: boolean;
  agent_mode: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  image_url?: string | null;
  sort_order: number;
  is_active?: boolean;
  translations?: Record<string, { name: string; description: string }>;
  persona_ids?: string[];
  personas_total?: number;
  personas: CategoryPersona[];
}

// Get all active categories with their personas (public, no auth required)
export async function getCategories(lang?: string, personasLimit?: number) {
  const params = new URLSearchParams();
  if (lang) params.set("lang", lang);
  if (personasLimit) params.set("personas_limit", personasLimit.toString());
  const query = params.toString() ? `?${params.toString()}` : "";

  try {
    const response = await fetch(`${API_BASE_URL}/api/categories${query}`, {
      method: "GET",
      headers: { "Content-Type": "application/json" },
    });
    const result = await response.json();
    if (!response.ok) {
      return { error: result.error || "Request failed", message: result.message };
    }
    return { data: result as { categories: Category[] } };
  } catch (error) {
    return { error: "network_error", message: (error as Error).message };
  }
}

// Get paginated personas for a category (public, no auth required)
export async function getCategoryPersonas(
  categoryId: string,
  options?: { lang?: string; limit?: number; offset?: number }
) {
  const params = new URLSearchParams();
  if (options?.lang) params.set("lang", options.lang);
  if (options?.limit) params.set("limit", options.limit.toString());
  if (options?.offset) params.set("offset", options.offset.toString());
  const query = params.toString() ? `?${params.toString()}` : "";

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/categories/${categoryId}/personas${query}`,
      {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      }
    );
    const result = await response.json();
    if (!response.ok) {
      return { error: result.error || "Request failed", message: result.message };
    }
    return {
      data: result as {
        personas: CategoryPersona[];
        total: number;
        limit: number;
        offset: number;
        hasMore: boolean;
      },
    };
  } catch (error) {
    return { error: "network_error", message: (error as Error).message };
  }
}

// Get a single category by slug (public, no auth required)
export async function getCategoryBySlug(slug: string, lang?: string) {
  const params = new URLSearchParams();
  if (lang) params.set("lang", lang);
  const query = params.toString() ? `?${params.toString()}` : "";

  try {
    const response = await fetch(`${API_BASE_URL}/api/categories/${slug}${query}`, {
      method: "GET",
      headers: { "Content-Type": "application/json" },
    });
    const result = await response.json();
    if (!response.ok) {
      return { error: result.error || "Request failed", message: result.message };
    }
    return { data: result as { category: Category } };
  } catch (error) {
    return { error: "network_error", message: (error as Error).message };
  }
}

// Create a new category (admin only)
export async function createCategory(data: {
  slug: string;
  translations: Record<string, { name: string; description: string }>;
  icon?: string;
  image_url?: string | null;
  persona_ids?: string[];
  sort_order?: number;
  is_active?: boolean;
}) {
  return fetchWithAuth<{ success: boolean; category: Category }>("/api/categories", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

// Update a category (admin only)
export async function updateCategory(categoryId: string, data: {
  slug?: string;
  translations?: Record<string, { name: string; description: string }>;
  icon?: string;
  image_url?: string | null;
  persona_ids?: string[];
  sort_order?: number;
  is_active?: boolean;
}) {
  return fetchWithAuth<{ success: boolean }>(`/api/categories/${categoryId}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

// Delete a category (admin only)
export async function deleteCategory(categoryId: string) {
  return fetchWithAuth<{ success: boolean }>(`/api/categories/${categoryId}`, {
    method: "DELETE",
  });
}

// Category translations type
export type CategoryTranslations = Record<string, { name: string; description: string }>;

/**
 * Translate category fields to multiple languages
 * Uses the same translate endpoint as personas
 */
export async function translateCategory(data: {
  name: string;
  description: string;
  sourceLocale: string;
  targetLocales: string[];
}) {
  try {
    const response = await fetch(`${API_BASE_URL}/api/ai/translate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...data,
        tags: [], // Categories don't have tags
      }),
    });
    const result = await response.json();
    if (!response.ok) {
      return { error: result.error || "Request failed", message: result.message };
    }
    // Convert to CategoryTranslations (exclude tags)
    const translations: CategoryTranslations = {};
    if (result.translations) {
      for (const [locale, trans] of Object.entries(result.translations)) {
        const t = trans as { name?: string; description?: string };
        translations[locale] = {
          name: t.name || "",
          description: t.description || "",
        };
      }
    }
    return { data: { success: true, translations } };
  } catch (error) {
    return { error: "network_error", message: (error as Error).message };
  }
}

// AI API
export async function refinePrompt(data: {
  personaPrompt: string;
  task: string;
  useLLM?: boolean;
}) {
  try {
    const response = await fetch(`${API_BASE_URL}/api/ai/refine-prompt`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await response.json();
    if (!response.ok) {
      return { error: result.error || "Request failed", message: result.message };
    }
    return { data: result as { success: boolean; taskBreakdown: string; systemPrompt: string } };
  } catch (error) {
    return { error: "network_error", message: (error as Error).message };
  }
}

/**
 * Translate persona fields to multiple languages
 * Uses gemini-2.5-flash via Cloudflare AI Gateway
 */
export async function translatePersona(data: {
  name: string;
  description: string;
  tags: string[];
  sourceLocale: string;
  targetLocales: string[];
}) {
  try {
    const response = await fetch(`${API_BASE_URL}/api/ai/translate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await response.json();
    if (!response.ok) {
      return { error: result.error || "Request failed", message: result.message };
    }
    return { data: result as { success: boolean; translations: PersonaTranslations } };
  } catch (error) {
    return { error: "network_error", message: (error as Error).message };
  }
}

// ============================================
// Agent API (Planner-Performer-Supervisor)
// ============================================

// Simplified step format
export interface LessonStep {
  id: number;
  topic: string;
  instruction: string;
  /** Optional success condition for the current step (from planner) */
  success_condition?: string;
}

// Alias for backwards compatibility
export type LessonStage = LessonStep;

export interface LessonPlan {
  lesson_id: string;
  live_api_context_summary?: string;
  steps: LessonStep[];
  // Legacy field - may exist in old data
  title?: string;
}

/**
 * Create a lesson plan from persona and content
 * POST /api/lesson/plan
 *
 * For ACP mode: pass actorInstruction with {{PLANNER_GENERATED_SUMMARY}} placeholder
 * The backend will replace this placeholder with the generated live_api_context_summary
 */
export async function createLessonPlan(data: {
  personaPrompt: string;
  lessonContent: string;
  sessionId?: string;
  actorInstruction?: string;  // Actor's system_instruction with optional {{PLANNER_GENERATED_SUMMARY}} placeholder
  plannerPrompt?: string;     // Custom planner prompt from agent_config.planner.prompt
  plannerModel?: string;      // Custom model from agent_config.planner.model
  criticPrompt?: string;      // Custom critic prompt with {{CURRENT_STEP_TOPIC}} and {{CURRENT_STEP_INSTRUCTION}} placeholders
  meetingId?: string;         // Optional meeting ID for token usage tracking
}) {
  try {
    const token = await getIdToken();
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE_URL}/api/lesson/plan`, {
      method: "POST",
      headers,
      body: JSON.stringify(data),
    });
    const result = await response.json();
    if (!response.ok) {
      return { error: result.error || "Request failed", message: result.message };
    }
    return {
      data: result as {
        success: boolean;
        sessionId: string;
        lessonPlan: LessonPlan;
        systemPrompt: string;
      }
    };
  } catch (error) {
    return { error: "network_error", message: (error as Error).message };
  }
}

export type SupervisorStatus = "NEXT" | "CONTINUE" | "REDIRECT" | "COMPLETE";

/**
 * Stateless response from Critic LLM
 * Frontend handles all state transitions based on this response
 */
export interface SupervisorResponse {
  status: SupervisorStatus;
  reason?: string;
  dynamic_instruction?: string | null;  // For REDIRECT status
}

/**
 * Check learning progress (Supervisor) - Stateless LLM proxy
 * POST /api/check_progress
 *
 * Backend only proxies the LLM call. All state is maintained on frontend.
 */
export async function checkProgress(data: {
  recentHistory: string[];
  criticModel?: string;          // Custom model from agent_config.critic.model
  criticSystemPrompt: string;    // Processed critic prompt (frontend replaces all placeholders)
  meetingId?: string;            // Optional meeting ID for token usage tracking
}): Promise<ApiResponse<SupervisorResponse>> {
  try {
    const token = await getIdToken();
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE_URL}/api/check_progress`, {
      method: "POST",
      headers,
      body: JSON.stringify(data),
    });
    const result = await response.json();
    if (!response.ok) {
      return { error: result.error || "Request failed", message: result.message };
    }
    return { data: result as SupervisorResponse };
  } catch (error) {
    return { error: "network_error", message: (error as Error).message };
  }
}

/**
 * Get lesson state
 * GET /api/lesson/:sessionId
 */
export async function getLesson(sessionId: string) {
  try {
    const response = await fetch(`${API_BASE_URL}/api/lesson/${sessionId}`, {
      method: "GET",
      headers: { "Content-Type": "application/json" },
    });
    const result = await response.json();
    if (!response.ok) {
      return { error: result.error || "Request failed", message: result.message };
    }
    return {
      data: result as {
        success: boolean;
        sessionId: string;
        lessonPlan: LessonPlan;
        currentStageIndex: number;
        currentStage: LessonStage;
        totalStages: number;
        createdAt: string;
      }
    };
  } catch (error) {
    return { error: "network_error", message: (error as Error).message };
  }
}

/**
 * Delete lesson session
 * DELETE /api/lesson/:sessionId
 */
export async function deleteLesson(sessionId: string) {
  try {
    const response = await fetch(`${API_BASE_URL}/api/lesson/${sessionId}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
    });
    const result = await response.json();
    if (!response.ok) {
      return { error: result.error || "Request failed", message: result.message };
    }
    return { data: result as { success: boolean; message: string } };
  } catch (error) {
    return { error: "network_error", message: (error as Error).message };
  }
}

export interface SkipStepResponse {
  success: boolean;
  status: SupervisorStatus;
  stageIndex: number;
  instruction: string | null;
  reason: string;
  skipped: boolean;
}

/**
 * Skip to the next step (user-initiated hard skip)
 * POST /api/lesson/:sessionId/skip
 */
export async function skipStep(sessionId: string): Promise<ApiResponse<SkipStepResponse>> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/lesson/${sessionId}/skip`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
    const result = await response.json();
    if (!response.ok) {
      return { error: result.error || "Request failed", message: result.message };
    }
    return { data: result as SkipStepResponse };
  } catch (error) {
    return { error: "network_error", message: (error as Error).message };
  }
}

// ============================================
// Token Usage API
// ============================================

export interface TokenUsageByType {
  token_type: string;
  total_tokens: number;
  total_prompt_tokens?: number;
  total_response_tokens?: number;
  record_count?: number;
  session_count?: number;
}

export interface DailyTokenUsage {
  usage_date: string;
  token_type: string;
  total_tokens: number;
  total_prompt_tokens?: number;
  total_response_tokens?: number;
  session_count: number;
}

export interface TokenUsageStats {
  success: boolean;
  period: {
    start: string;
    end: string;
    days: number;
  };
  summary: {
    total_tokens: number;
    total_prompt_tokens: number;
    total_response_tokens: number;
    by_type: TokenUsageByType[];
  };
  daily: DailyTokenUsage[];
}

export interface TodayTokenUsage {
  success: boolean;
  date: string;
  total_tokens: number;
  total_prompt_tokens: number;
  total_response_tokens: number;
  by_type: TokenUsageByType[];
}

/**
 * Get token usage statistics
 * GET /api/token-usage?days=30&token_type=gemini-live
 */
export async function getTokenUsage(options?: {
  days?: number;
  tokenType?: string;
}) {
  const params = new URLSearchParams();
  if (options?.days) params.set("days", String(options.days));
  if (options?.tokenType) params.set("token_type", options.tokenType);

  const query = params.toString() ? `?${params.toString()}` : "";
  return fetchWithAuth<TokenUsageStats>(`/api/token-usage${query}`);
}

/**
 * Get today's token usage
 * GET /api/token-usage/today
 */
export async function getTodayTokenUsage() {
  return fetchWithAuth<TodayTokenUsage>("/api/token-usage/today");
}

// ============================================
// Token Balance API
// ============================================

export interface TokenTransaction {
  id: string;
  type: 'credit' | 'debit';
  amount: number;
  balance_after: number;
  source: string;
  source_id?: string;
  description?: string;
  created_at: string;
}

export interface TokenBalanceResponse {
  success: boolean;
  balance: number;
  minToStart: number;
  canStartConversation: boolean;
  recentTransactions: TokenTransaction[];
}

export interface TokenBalanceCheckResponse {
  success: boolean;
  canStartConversation: boolean;
  balance: number;
  minRequired: number;
  insufficientTokens: boolean;
}

/**
 * Get user's current token balance
 * GET /api/token-balance
 */
export async function getTokenBalance() {
  return fetchWithAuth<TokenBalanceResponse>("/api/token-balance");
}

/**
 * Check if user has enough tokens to start a conversation
 * POST /api/token-balance/check
 */
export async function checkTokenBalance() {
  return fetchWithAuth<TokenBalanceCheckResponse>("/api/token-balance/check", {
    method: "POST",
  });
}

/**
 * Get token transaction history
 * GET /api/token-balance/transactions
 */
export async function getTokenTransactions(options?: {
  type?: 'credit' | 'debit';
  limit?: number;
  offset?: number;
}) {
  const params = new URLSearchParams();
  if (options?.type) params.set("type", options.type);
  if (options?.limit) params.set("limit", String(options.limit));
  if (options?.offset) params.set("offset", String(options.offset));

  const query = params.toString() ? `?${params.toString()}` : "";
  return fetchWithAuth<{
    success: boolean;
    transactions: TokenTransaction[];
    total: number;
    limit: number;
    offset: number;
  }>(`/api/token-balance/transactions${query}`);
}

// ============================================
// Saved Lesson Plans API
// ============================================

/**
 * Plan-Execute plan data format
 */
export interface PlanExecutePlanData {
  summary: string;
  tasks: Array<{
    instructions: string;
    content: string;
  }>;
}

/**
 * ACP plan data format
 */
export interface ACPPlanData {
  live_api_context_summary: string;
  steps: Array<{
    id?: number;
    topic: string;
    instruction: string;
    success_condition?: string;
  }>;
}

export interface SavedLessonPlanSummary {
  id: string;
  user_id: string;
  persona_id?: string;
  persona_name?: string;
  task_content: string;
  title: string;
  description?: string;
  image_url?: string;
  injection_mode: 'client_content' | 'system_instruction';
  plan_type?: 'acp' | 'plan-execute';
  created_at: string;
  updated_at: string;
}

export interface SavedLessonPlan extends SavedLessonPlanSummary {
  plan_data: ACPPlanData | PlanExecutePlanData;
  system_prompt?: string;
  agent_config?: ACPAgentConfig | PlanExecuteAgentConfig | null;
  // Plan-Execute specific settings
  max_task_turns?: number;
  user_language?: string;
}

export interface SavedLessonPlanListResponse {
  success: boolean;
  lessonPlans: SavedLessonPlanSummary[];
  total: number;
  limit: number;
  offset: number;
}

export interface SavedLessonPlanResponse {
  success: boolean;
  lessonPlan: SavedLessonPlan;
}

export interface CreateLessonPlanResponse {
  success: boolean;
  lessonPlan: {
    id: string;
    title: string;
    created_at: string;
  };
}

/**
 * List user's saved lesson plans
 * GET /api/lesson-plans?persona_id=&limit=50&offset=0
 */
export async function getSavedLessonPlans(options?: {
  personaId?: string;
  limit?: number;
  offset?: number;
}) {
  const params = new URLSearchParams();
  if (options?.personaId) params.set("persona_id", options.personaId);
  if (options?.limit) params.set("limit", String(options.limit));
  if (options?.offset) params.set("offset", String(options.offset));

  const query = params.toString() ? `?${params.toString()}` : "";
  return fetchWithAuth<SavedLessonPlanListResponse>(`/api/lesson-plans${query}`);
}

/**
 * Get a saved lesson plan by ID
 * GET /api/lesson-plans/:id
 */
export async function getSavedLessonPlan(planId: string) {
  return fetchWithAuth<SavedLessonPlanResponse>(`/api/lesson-plans/${planId}`);
}

/**
 * Create a new saved lesson plan
 * POST /api/lesson-plans
 */
export async function createSavedLessonPlan(data: {
  personaId?: string;
  personaName?: string;
  taskContent: string;
  title: string;
  description?: string;
  imageUrl?: string;
  planData: ACPPlanData | PlanExecutePlanData;
  planType?: 'acp' | 'plan-execute';  // Type of plan data
  systemPrompt?: string;
  injectionMode?: 'client_content' | 'system_instruction';
  agentConfig?: ACPAgentConfig | PlanExecuteAgentConfig | null;
  // Plan-Execute specific settings
  maxTaskTurns?: number;
  userLanguage?: string;
}) {
  return fetchWithAuth<CreateLessonPlanResponse>("/api/lesson-plans", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

/**
 * Update a saved lesson plan
 * PUT /api/lesson-plans/:id
 */
export async function updateSavedLessonPlan(planId: string, data: {
  title?: string;
  description?: string;
  imageUrl?: string;
  planData?: {
    live_api_context_summary: string;
    steps: Array<{
      id?: number;
      topic: string;
      instruction: string;
      success_condition?: string;
    }>;
  };
  systemPrompt?: string;
  injectionMode?: 'client_content' | 'system_instruction';
}) {
  return fetchWithAuth<{ success: boolean; updated_at: string }>(`/api/lesson-plans/${planId}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

/**
 * Delete a saved lesson plan
 * DELETE /api/lesson-plans/:id
 */
export async function deleteSavedLessonPlan(planId: string) {
  return fetchWithAuth<{ success: boolean; deleted: string }>(`/api/lesson-plans/${planId}`, {
    method: "DELETE",
  });
}

// ============================================
// Image Upload API
// ============================================

export interface ImageUploadResponse {
  success: boolean;
  imageUrl: string;
  key: string;
}

/**
 * Upload an image to R2
 * POST /api/images/upload
 * @param file - The image file to upload
 * @param type - 'lesson-plan', 'persona', 'category', or 'album'
 */
export async function uploadImage(file: File, type: 'lesson-plan' | 'persona' | 'category' | 'album'): Promise<{ data?: ImageUploadResponse; error?: string; message?: string }> {
  try {
    const token = await getIdToken();
    if (!token) {
      return { error: "auth/no-token", message: "Not authenticated" };
    }

    const formData = new FormData();
    formData.append('image', file);
    formData.append('type', type);

    const response = await fetch(`${API_BASE_URL}/api/images/upload`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
      },
      body: formData,
    });

    const result = await response.json();
    if (!response.ok) {
      return { error: result.error || "Upload failed", message: result.message };
    }
    return { data: result as ImageUploadResponse };
  } catch (error) {
    return { error: "network_error", message: (error as Error).message };
  }
}

/**
 * Delete an image from R2
 * DELETE /api/images/:key
 */
export async function deleteImage(imageKey: string) {
  return fetchWithAuth<{ success: boolean; deleted: string }>(`/api/images/${encodeURIComponent(imageKey)}`, {
    method: "DELETE",
  });
}

// ============================================
// Generic LLM Generation API (for Linear Pipeline)
// ============================================

/**
 * Call LLM for generic text generation
 * POST /api/ai/generate or direct Google API call
 * Used by Linear Pipeline Agent for pre/inline/post stages
 *
 * @param model - The model to use (e.g., 'gemini-2.5-flash', 'gemini-2.5-flash-lite')
 * @param prompt - The prompt to send to the model
 * @param apiKey - Optional: User's own Gemini API key for direct mode (bypasses backend)
 * @returns The generated response text
 */
export async function generateLLMResponse(data: {
  model: string;
  prompt: string;
  apiKey?: string;
}): Promise<{ data?: { success: boolean; response: string }; error?: string; message?: string }> {
  try {
    // DIRECT MODE: Use user's own API key to call Google API directly
    if (data.apiKey) {
      console.log('[generateLLMResponse] Direct mode - calling Google API with user API key, model:', data.model);
      const googleApiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${data.model}:generateContent?key=${encodeURIComponent(data.apiKey)}`;

      const response = await fetch(googleApiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: data.prompt }]
            }
          ],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 4096,
          }
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        console.error('[generateLLMResponse] Direct mode error:', result);
        return { error: result.error?.message || "Request failed", message: result.error?.message };
      }

      // Extract text from Google API response format
      const text = result.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        console.error('[generateLLMResponse] Direct mode - no text in response:', result);
        return { error: "no_response", message: "No text in response" };
      }

      console.log('[generateLLMResponse] Direct mode success, response length:', text.length);
      return { data: { success: true, response: text } };
    }

    // BACKEND MODE: Use backend AI endpoint
    const response = await fetch(`${API_BASE_URL}/api/ai/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: data.model, prompt: data.prompt }),
    });
    const result = await response.json();
    if (!response.ok) {
      return { error: result.error || "Request failed", message: result.message };
    }
    return { data: result as { success: boolean; response: string } };
  } catch (error) {
    return { error: "network_error", message: (error as Error).message };
  }
}

// ============================================
// Albums API
// ============================================

// Album translations for multi-language support
export interface AlbumTranslation {
  title: string;
  description: string;
}

export type AlbumTranslations = Record<string, AlbumTranslation>;

/**
 * Get localized album content based on user's locale
 * Translations object contains all languages, just look up by userLocale
 * Falls back to original content if translation is not available
 */
export function getLocalizedAlbum<T extends {
  title: string;
  description: string | null;
  translations: AlbumTranslations | string | null;
  source_locale?: string;
}>(
  album: T,
  userLocale: string
): { title: string; description: string | null } {
  // Parse translations if it's a JSON string (from database)
  let translations: AlbumTranslations | null = null;
  if (album.translations) {
    if (typeof album.translations === 'string') {
      try {
        translations = JSON.parse(album.translations);
      } catch {
        // Failed to parse, will fall back to original
      }
    } else {
      translations = album.translations as AlbumTranslations;
    }
  }

  // Look up translation for user's locale (translations contains all languages)
  const translation = translations?.[userLocale];
  if (translation) {
    return {
      title: translation.title || album.title,
      description: translation.description || album.description,
    };
  }

  // Fallback to original
  return {
    title: album.title,
    description: album.description,
  };
}

export interface Album {
  id: string;
  owner_id: string;
  owner_name?: string;
  title: string;
  description: string | null;
  cover_image_url: string | null;
  persona_id: string;
  persona_name: string | null;
  is_public: number;
  lesson_count: number;
  favorite_count: number;
  copied_from_id: string | null;
  source_locale?: string;
  translations?: AlbumTranslations | string | null;
  created_at: string;
  updated_at: string;
}

export interface AlbumLesson {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  persona_name: string | null;
  created_at: string;
  sort_order: number;
  added_at: string;
}

export interface AlbumWithLessons extends Album {
  lessons: AlbumLesson[];
  is_favorited: boolean;
  is_owner: boolean;
}

// Get public albums (no auth required) - for home page
export async function getPublicAlbums(options?: {
  persona_id?: string;
  limit?: number;
  offset?: number;
}) {
  const params = new URLSearchParams();
  if (options?.persona_id) params.set('persona_id', options.persona_id);
  if (options?.limit) params.set('limit', options.limit.toString());
  if (options?.offset) params.set('offset', options.offset.toString());
  const query = params.toString() ? `?${params.toString()}` : "";

  try {
    const response = await fetch(`${API_BASE_URL}/api/public/albums${query}`, {
      method: "GET",
      headers: { "Content-Type": "application/json" },
    });
    const result = await response.json();
    if (!response.ok) {
      return { error: result.error || "Request failed", message: result.message };
    }
    return { data: result as { success: boolean; albums: Album[]; total: number; limit: number; offset: number } };
  } catch (error) {
    return { error: "network_error", message: (error as Error).message };
  }
}

// Get a single public album (no auth required) - for public album page
export async function getPublicAlbum(albumId: string) {
  try {
    const response = await fetch(`${API_BASE_URL}/api/public/albums/${albumId}`, {
      method: "GET",
      headers: { "Content-Type": "application/json" },
    });
    const result = await response.json();
    if (!response.ok) {
      return { error: result.error || "Request failed", message: result.message };
    }
    return { data: result as { success: boolean; album: AlbumWithLessons } };
  } catch (error) {
    return { error: "network_error", message: (error as Error).message };
  }
}

export async function getAlbums(options?: {
  persona_id?: string;
  is_public?: boolean;
  limit?: number;
  offset?: number;
}) {
  const params = new URLSearchParams();
  if (options?.persona_id) params.set('persona_id', options.persona_id);
  if (options?.is_public) params.set('public', 'true');
  if (options?.limit) params.set('limit', options.limit.toString());
  if (options?.offset) params.set('offset', options.offset.toString());

  return fetchWithAuth<{
    success: boolean;
    albums: Album[];
    total: number;
    limit: number;
    offset: number;
  }>(`/api/albums?${params.toString()}`);
}

export async function getAlbum(albumId: string) {
  return fetchWithAuth<{
    success: boolean;
    album: AlbumWithLessons;
  }>(`/api/albums/${albumId}`);
}

export async function createAlbum(data: {
  title: string;
  description?: string;
  coverImageUrl?: string;
  personaId: string;
  personaName?: string;
  isPublic?: boolean;
  sourceLocale?: string;
  translations?: AlbumTranslations;
}) {
  return fetchWithAuth<{
    success: boolean;
    album: { id: string; title: string; created_at: string };
  }>("/api/albums", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateAlbum(albumId: string, data: {
  title?: string;
  description?: string;
  coverImageUrl?: string;
  isPublic?: boolean;
  sourceLocale?: string;
  translations?: AlbumTranslations;
}) {
  return fetchWithAuth<{
    success: boolean;
    updated_at: string;
  }>(`/api/albums/${albumId}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

/**
 * Translate album fields to multiple languages
 * Uses the same translate endpoint as personas
 */
export async function translateAlbum(data: {
  title: string;
  description: string;
  sourceLocale: string;
  targetLocales: string[];
}): Promise<{ data?: { success: boolean; translations: AlbumTranslations }; error?: string; message?: string }> {
  try {
    // Call the same translate endpoint, but only use title and description (no tags for albums)
    const response = await fetch(`${API_BASE_URL}/api/ai/translate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: data.title,
        description: data.description,
        tags: [], // Albums don't have tags
        sourceLocale: data.sourceLocale,
        targetLocales: data.targetLocales,
      }),
    });
    const result = await response.json();
    if (!response.ok) {
      return { error: result.error || "Request failed", message: result.message };
    }
    // Convert PersonaTranslations format to AlbumTranslations (title instead of name, no tags)
    const translations: AlbumTranslations = {};
    if (result.translations) {
      for (const [locale, trans] of Object.entries(result.translations)) {
        const t = trans as { name?: string; description?: string };
        translations[locale] = {
          title: t.name || "",
          description: t.description || "",
        };
      }
    }
    return { data: { success: true, translations } };
  } catch (error) {
    return { error: "network_error", message: (error as Error).message };
  }
}

export async function deleteAlbum(albumId: string) {
  return fetchWithAuth<{
    success: boolean;
    deleted: string;
  }>(`/api/albums/${albumId}`, {
    method: "DELETE",
  });
}

export async function addLessonToAlbum(albumId: string, lessonId: string, sortOrder?: number) {
  return fetchWithAuth<{
    success: boolean;
    added: string;
  }>(`/api/albums/${albumId}/lessons`, {
    method: "POST",
    body: JSON.stringify({ lessonId, sortOrder }),
  });
}

export async function removeLessonFromAlbum(albumId: string, lessonId: string) {
  return fetchWithAuth<{
    success: boolean;
    removed: string;
  }>(`/api/albums/${albumId}/lessons/${lessonId}`, {
    method: "DELETE",
  });
}

export async function reorderAlbumLessons(albumId: string, lessonIds: string[]) {
  return fetchWithAuth<{
    success: boolean;
    updated_at: string;
  }>(`/api/albums/${albumId}/lessons/reorder`, {
    method: "PUT",
    body: JSON.stringify({ lessonIds }),
  });
}

export async function copyAlbum(albumId: string) {
  return fetchWithAuth<{
    success: boolean;
    album: { id: string; title: string; created_at: string };
  }>(`/api/albums/${albumId}/copy`, {
    method: "POST",
  });
}

// ============================================
// Favorites API
// ============================================

export interface Favorite {
  id: string;
  user_id: string;
  item_type: 'persona' | 'lesson' | 'album';
  item_id: string;
  item_title: string | null;
  item_image_url: string | null;
  created_at: string;
}

export async function getFavorites(options?: {
  type?: 'persona' | 'lesson' | 'album';
  limit?: number;
  offset?: number;
}) {
  const params = new URLSearchParams();
  if (options?.type) params.set('type', options.type);
  if (options?.limit) params.set('limit', options.limit.toString());
  if (options?.offset) params.set('offset', options.offset.toString());

  return fetchWithAuth<{
    success: boolean;
    favorites: Favorite[];
    total: number;
    limit: number;
    offset: number;
  }>(`/api/favorites?${params.toString()}`);
}

export async function addFavorite(itemType: 'persona' | 'lesson' | 'album', itemId: string) {
  return fetchWithAuth<{
    success: boolean;
    favorite: { id: string; item_type: string; item_id: string; created_at: string };
  }>("/api/favorites", {
    method: "POST",
    body: JSON.stringify({ itemType, itemId }),
  });
}

export async function removeFavorite(itemType: 'persona' | 'lesson' | 'album', itemId: string) {
  return fetchWithAuth<{
    success: boolean;
    removed: { item_type: string; item_id: string };
  }>(`/api/favorites/${itemType}/${itemId}`, {
    method: "DELETE",
  });
}

export async function checkFavorites(items: Array<{ type: 'persona' | 'lesson' | 'album'; id: string }>) {
  const itemsParam = encodeURIComponent(JSON.stringify(items));
  return fetchWithAuth<{
    success: boolean;
    favorites: Record<string, boolean>;
  }>(`/api/favorites/check?items=${itemsParam}`);
}

export async function getFavoriteAlbums(limit = 50, offset = 0) {
  return fetchWithAuth<{
    success: boolean;
    albums: Array<Album & { favorited_at: string }>;
    total: number;
    limit: number;
    offset: number;
  }>(`/api/favorites/albums?limit=${limit}&offset=${offset}`);
}

// ============================================
// YouTube API
// ============================================

export interface YouTubeCaption {
  start: number;
  duration: number;
  text: string;
}

export interface YouTubeChapter {
  start_time: number;
  end_time: number;
  title: string;
}

export interface YouTubeVideo {
  id: string;
  video_id: string;
  title: string;
  channel_title: string;
  duration: number;
  thumbnail_url: string;
  language: string | null;
  captions: YouTubeCaption[];
  semantic_captions?: YouTubeCaption[];
  translations?: Record<string, YouTubeCaption[]>;
  chapters?: YouTubeChapter[];
}

export interface YouTubeWatchHistory {
  id: string;
  video_id: string;
  title: string;
  channel_title: string;
  duration: number;
  thumbnail_url: string;
  last_position: number;
  watch_count: number;
  created_at: string;
  updated_at: string;
}

// YouTube subtitles service URL (local yt-dlp service)
const YOUTUBE_SERVICE_URL = process.env.NEXT_PUBLIC_YOUTUBE_SERVICE_URL || "http://localhost:3001";

export async function getYouTubeVideo(videoId: string, lang = "en"): Promise<ApiResponse<{
  success: boolean;
  cached?: boolean;
  video: YouTubeVideo;
}>> {
  try {
    const response = await fetch(
      `${YOUTUBE_SERVICE_URL}/api/youtube/video/${encodeURIComponent(videoId)}?lang=${lang}`
    );

    const data = await response.json();

    if (!response.ok) {
      return { error: data.error || "Request failed", message: data.message };
    }

    return { data };
  } catch (error) {
    console.error("YouTube API error:", error);
    return { error: "Failed to fetch video", message: String(error) };
  }
}

export async function generateSemanticCaptions(videoId: string): Promise<ApiResponse<{
  success: boolean;
  cached?: boolean;
  semantic_captions: YouTubeCaption[];
  original_count?: number;
  merged_count?: number;
}>> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/youtube/semantic/${encodeURIComponent(videoId)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return { error: data.error || "Request failed", message: data.message };
    }

    return { data };
  } catch (error) {
    console.error("Semantic captions API error:", error);
    return { error: "Failed to generate semantic captions", message: String(error) };
  }
}

export async function getYouTubeWatchHistory(limit = 20, offset = 0) {
  return fetchWithAuth<{
    success: boolean;
    history: YouTubeWatchHistory[];
    total: number;
    limit: number;
    offset: number;
  }>(`/api/youtube/history?limit=${limit}&offset=${offset}`);
}

export async function updateYouTubeWatchProgress(videoId: string, position: number) {
  return fetchWithAuth<{
    success: boolean;
    updated_at: string;
  }>(`/api/youtube/history/${videoId}`, {
    method: "POST",
    body: JSON.stringify({ position }),
  });
}

export async function deleteYouTubeWatchHistory(videoId: string) {
  return fetchWithAuth<{
    success: boolean;
    deleted: string;
  }>(`/api/youtube/history/${videoId}`, {
    method: "DELETE",
  });
}

// YouTube Channel types
export interface YouTubeChannelPreview {
  channel_title: string;
  video_count: number;
  latest_video_at: string;
  preview_videos: {
    video_id: string;
    title: string;
    thumbnail_url: string;
    duration: number;
    language: string | null;
  }[];
}

export interface YouTubeChannelVideo {
  video_id: string;
  title: string;
  thumbnail_url: string;
  duration: number;
  language: string | null;
  description: string;
  created_at: string;
}

// Get all YouTube channels with preview videos (no auth required)
export async function getYouTubeChannels(previewCount = 4): Promise<ApiResponse<{
  success: boolean;
  channels: YouTubeChannelPreview[];
  total_channels: number;
}>> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/youtube/channels?preview=${previewCount}`
    );

    const data = await response.json();

    if (!response.ok) {
      return { error: data.error || "Request failed", message: data.message };
    }

    return { data };
  } catch (error) {
    console.error("YouTube channels API error:", error);
    return { error: "Failed to fetch channels", message: String(error) };
  }
}

// Get videos for a specific channel (no auth required)
export async function getChannelVideos(
  channelTitle: string,
  limit = 20,
  offset = 0
): Promise<ApiResponse<{
  success: boolean;
  channel_title: string;
  videos: YouTubeChannelVideo[];
  total: number;
  limit: number;
  offset: number;
  has_more: boolean;
}>> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/youtube/channels/${encodeURIComponent(channelTitle)}/videos?limit=${limit}&offset=${offset}`
    );

    const data = await response.json();

    if (!response.ok) {
      return { error: data.error || "Request failed", message: data.message };
    }

    return { data };
  } catch (error) {
    console.error("Channel videos API error:", error);
    return { error: "Failed to fetch channel videos", message: String(error) };
  }
}

// Translate semantic captions to target language (no auth required)
export async function translateSemanticCaptions(
  videoId: string,
  targetLang: string
): Promise<ApiResponse<{
  success: boolean;
  cached?: boolean;
  language: string;
  translated_captions: YouTubeCaption[];
  original_count?: number;
  translated_count?: number;
}>> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/youtube/translate/${encodeURIComponent(videoId)}?lang=${encodeURIComponent(targetLang)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return { error: data.error || "Request failed", message: data.message };
    }

    return { data };
  } catch (error) {
    console.error("Translate captions API error:", error);
    return { error: "Failed to translate captions", message: String(error) };
  }
}

// Prepared captions response type
export interface PreparedCaptionsResponse {
  success: boolean;
  status: "ready";
  cached: boolean;
  video: {
    video_id: string;
    title: string;
    channel_title: string;
    duration: number;
    thumbnail_url: string;
    chapters?: YouTubeChapter[];
  };
  semantic_captions: YouTubeCaption[];
  translated_captions: YouTubeCaption[];
  language: string;
}

// Get cached YouTube video data only (no LLM calls, for non-logged-in users)
export async function getYouTubeCache(
  videoId: string
): Promise<ApiResponse<{
  success: boolean;
  cached: boolean;
  video: YouTubeVideo | null;
}>> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/youtube/cache/${encodeURIComponent(videoId)}`,
      {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return { error: data.error || "Request failed", message: data.message };
    }

    return { data };
  } catch (error) {
    console.error("Get YouTube cache API error:", error);
    return { error: "Failed to get YouTube cache", message: String(error) };
  }
}

// Get prepared captions for explore mode (unified API, no auth required)
// This handles all caption preparation: semantic generation + translation
export async function getPreparedCaptions(
  videoId: string,
  targetLang: string
): Promise<ApiResponse<PreparedCaptionsResponse>> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/youtube/prepared/${encodeURIComponent(videoId)}?lang=${encodeURIComponent(targetLang)}`,
      {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return { error: data.error || "Request failed", message: data.message };
    }

    return { data };
  } catch (error) {
    console.error("Get prepared captions API error:", error);
    return { error: "Failed to get prepared captions", message: String(error) };
  }
}
