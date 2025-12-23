/**
 * Supervisor Agent Module
 *
 * Implements the Supervisor component of the Planner-Performer-Supervisor architecture.
 * This agent monitors conversation progress and issues instructions to guide the Live API.
 *
 * Design Doc: /docs/AGENT_ARCHITECTURE_DESIGN.md
 */

import { GoogleLiveClient, TranscriptEntry, FunctionDeclaration, FunctionCall, FunctionResponse } from '../google-live-client';
import { checkProgress, LessonPlan, LessonStep, SupervisorStatus, SupervisorResponse } from '../api';

/** Maximum CONTINUE/REDIRECT attempts before forcing progression */
const MAX_STEP_ATTEMPTS = 5;

/**
 * Tool declaration for step verification
 * The Live API model can call this tool to request Critic verification
 * when it believes the current step objective has been achieved.
 */
export const STEP_VERIFICATION_TOOL: FunctionDeclaration = {
  name: 'request_step_verification',
  description: 'Call this tool when you believe the current learning step objective has been achieved and you want to verify whether to proceed to the next step. The system will analyze the conversation and provide guidance.',
  parameters: {
    type: 'object',
    properties: {
      reason: {
        type: 'string',
        description: 'Brief explanation of why you think the step is complete',
      },
    },
    required: ['reason'],
  },
};

export interface SupervisorAgentConfig {
  /** The GoogleLiveClient instance to monitor and control */
  client: GoogleLiveClient;
  /** Lesson plan from Planner */
  lessonPlan: LessonPlan;
  /** Check-in interval in user turns (default: 6) */
  checkInInterval?: number;
  /** Custom model for Supervisor (Critic) from agent_config.critic.model */
  criticModel?: string;
  /**
   * Critic prompt template with placeholders:
   * - {{CURRENT_STEP_TOPIC}}: Current step's topic
   * - {{CURRENT_STEP_INSTRUCTION}}: Current step's instruction
   * - {{CONVERSATION_HISTORY}}: Recent conversation history
   * Frontend will process these placeholders before sending to backend.
   */
  criticPromptTemplate?: string;
  /**
   * Dynamic system instruction mode (default: false)
   * - false: inject step instruction via sendClientContent (original behavior)
   * - true: reconnect with new system instruction that includes current step details
   */
  dynamicSystemInstruction?: boolean;
  /**
   * Base system prompt template with {{PLANNER_GENERATED_SUMMARY}} placeholder
   * Required when dynamicSystemInstruction is true
   */
  baseSystemPrompt?: string;
  /** Callback when step changes */
  onStageChange?: (stepIndex: number, step: LessonStep) => void;
  /** Callback when supervisor status changes */
  onStatusChange?: (status: SupervisorStatus, reason?: string) => void;
  /** Callback when instruction is injected */
  onInstructionInjected?: (instruction: string) => void;
  /** Callback when check-in completes */
  onCheckInComplete?: (response: SupervisorResponse) => void;
  /** Callback on error */
  onError?: (error: Error) => void;
}

export class SupervisorAgent {
  private client: GoogleLiveClient;
  private lessonPlan: LessonPlan;
  private checkInInterval: number;
  private criticModel?: string;
  private criticPromptTemplate?: string;
  private dynamicSystemInstruction: boolean;
  private baseSystemPrompt?: string;

  // All state maintained locally on frontend
  private currentStageIndex: number = 0;
  private stepAttemptCount: number = 0;  // For forced progression
  private lastCheckedTurnCount: number = 0;
  private isCheckingProgress: boolean = false;
  private isRunning: boolean = false;
  private hasInjectedFirstStep: boolean = false;

  // Callbacks
  private onStageChange?: SupervisorAgentConfig['onStageChange'];
  private onStatusChange?: SupervisorAgentConfig['onStatusChange'];
  private onInstructionInjected?: SupervisorAgentConfig['onInstructionInjected'];
  private onCheckInComplete?: SupervisorAgentConfig['onCheckInComplete'];
  private onError?: SupervisorAgentConfig['onError'];

  constructor(config: SupervisorAgentConfig) {
    this.client = config.client;
    this.lessonPlan = config.lessonPlan;
    this.checkInInterval = config.checkInInterval ?? 6;
    this.criticModel = config.criticModel;
    this.criticPromptTemplate = config.criticPromptTemplate;
    this.dynamicSystemInstruction = config.dynamicSystemInstruction ?? false;
    this.baseSystemPrompt = config.baseSystemPrompt;

    this.onStageChange = config.onStageChange;
    this.onStatusChange = config.onStatusChange;
    this.onInstructionInjected = config.onInstructionInjected;
    this.onCheckInComplete = config.onCheckInComplete;
    this.onError = config.onError;

    // Initialize with first step
    const steps = this.lessonPlan.steps || [];
    if (steps.length > 0) {
      this.onStageChange?.(0, steps[0]);
    }

    console.log('[SupervisorAgent] Initialized with', steps.length, 'steps',
      'dynamicSystemInstruction:', this.dynamicSystemInstruction);
  }

  /**
   * Start the supervisor agent
   * Call this after the GoogleLiveClient is connected
   * Injects the first step's instruction to Live API for consistency with subsequent steps
   */
  start(): void {
    if (this.isRunning) {
      console.log('[SupervisorAgent] Already running, skipping start');
      return;
    }

    this.isRunning = true;
    console.log('[SupervisorAgent] Started monitoring');

    // Inject first step's instruction to Live API (only once)
    if (this.hasInjectedFirstStep) {
      console.log('[SupervisorAgent] First step already injected, skipping');
      return;
    }

    const steps = this.lessonPlan.steps || [];
    console.log('[SupervisorAgent] Lesson plan steps:', steps.length, 'steps');

    if (steps.length > 0 && steps[0].instruction) {
      const firstStep = steps[0];
      const formattedStepContent = this.formatStepContent(firstStep);
      console.log('[SupervisorAgent] Will inject first step content after delay:', formattedStepContent.substring(0, 100));
      this.hasInjectedFirstStep = true; // Mark as injected BEFORE calling

      // Delay injection to avoid timing issues with Live API
      // The API needs time to fully establish the audio stream before receiving text content
      setTimeout(() => {
        if (!this.isRunning) {
          console.log('[SupervisorAgent] Agent stopped, skipping delayed injection');
          return;
        }
        try {
          if (this.dynamicSystemInstruction) {
            // Dynamic mode: system prompt already contains first step info
            // Just send a trigger message to make AI start speaking
            console.log('[SupervisorAgent] Dynamic mode: sending trigger for first step');
            this.client.sendClientContent('请开始');
            this.onInstructionInjected?.(formattedStepContent);
          } else {
            // Original mode: inject formatted step content via clientContent
            console.log('[SupervisorAgent] Injecting first step formatted content now');
            this.client.sendClientContent(formattedStepContent);
            this.onInstructionInjected?.(formattedStepContent);
          }
        } catch (err) {
          console.error('[SupervisorAgent] Failed to inject first step content:', err);
        }
      }, 2000); // Wait 2 seconds for the session to stabilize
    } else {
      console.log('[SupervisorAgent] No first step instruction to inject. steps.length:', steps.length,
        'instruction:', steps[0]?.instruction ? 'exists' : 'missing');
    }
  }

  /**
   * Stop the supervisor agent
   */
  stop(): void {
    this.isRunning = false;
    this.isCheckingProgress = false;
    console.log('[SupervisorAgent] Stopped');
  }

  /**
   * Check if the agent should trigger a check-in based on current transcripts
   * Call this whenever transcripts are updated
   *
   * Triggers check-in:
   * 1. Every N user turns (default: 6)
   * 2. Immediately when AI output contains [Finished] marker
   *
   * @param transcripts - Current transcript entries
   */
  async onTranscriptsUpdated(transcripts: TranscriptEntry[]): Promise<void> {
    // Skip if not running or already checking
    if (!this.isRunning) {
      console.log('[SupervisorAgent] Not running, skipping transcript update');
      return;
    }
    if (this.isCheckingProgress) {
      console.log('[SupervisorAgent] Already checking progress, skipping');
      return;
    }

    const userTurnCount = transcripts.filter(t => t.role === 'user').length;
    const latestTranscript = transcripts[transcripts.length - 1];

    console.log('[SupervisorAgent] Processing transcript update:', {
      totalTranscripts: transcripts.length,
      userTurnCount,
      lastCheckedTurnCount: this.lastCheckedTurnCount,
      checkInInterval: this.checkInInterval,
      latestRole: latestTranscript?.role,
      latestTextPreview: latestTranscript?.text?.substring(0, 50),
      hasFinishedMarker: latestTranscript?.text?.includes('[Finished]'),
    });

    // Check for [Finished] marker in the latest AI response
    // This triggers immediate Critic verification
    if (latestTranscript?.role === 'assistant' && latestTranscript.text.includes('[Finished]')) {
      console.log('[SupervisorAgent] Detected [Finished] marker, triggering immediate check-in');
      await this.triggerCheckIn(transcripts);
      return;
    }

    // Interval-based check-in: trigger every N user turns
    // Check if we should trigger a check-in
    // Trigger every N user turns, but not on turn 0
    const shouldTrigger = userTurnCount > 0 &&
      userTurnCount % this.checkInInterval === 0 &&
      userTurnCount > this.lastCheckedTurnCount;

    console.log('[SupervisorAgent] Interval check:', {
      shouldTrigger,
      condition1_userTurnCountGt0: userTurnCount > 0,
      condition2_modulo: userTurnCount % this.checkInInterval === 0,
      condition3_gtLastChecked: userTurnCount > this.lastCheckedTurnCount,
    });

    if (shouldTrigger) {
      console.log('[SupervisorAgent] Triggering interval-based check-in');
      await this.triggerCheckIn(transcripts);
    }
  }

  /**
   * Manually trigger a check-in
   * All state transitions handled locally on frontend
   */
  async triggerCheckIn(transcripts: TranscriptEntry[]): Promise<void> {
    if (this.isCheckingProgress) {
      console.log('[SupervisorAgent] Already checking progress, skipping');
      return;
    }

    const userTurnCount = transcripts.filter(t => t.role === 'user').length;
    this.lastCheckedTurnCount = userTurnCount;
    this.isCheckingProgress = true;

    const steps = this.lessonPlan.steps || [];
    const currentStep = steps[this.currentStageIndex];
    const nextStep = steps[this.currentStageIndex + 1];
    const isLastStep = this.currentStageIndex >= steps.length - 1;

    console.log('[SupervisorAgent] Check-in at turn', userTurnCount,
      'Step:', this.currentStageIndex, '/', steps.length - 1,
      'Attempt:', this.stepAttemptCount + 1, '/', MAX_STEP_ATTEMPTS);

    // Forced progression if max attempts reached
    if (this.stepAttemptCount >= MAX_STEP_ATTEMPTS) {
      console.log('[SupervisorAgent] MAX_STEP_ATTEMPTS reached, forcing progression');
      this.stepAttemptCount = 0;

      if (!isLastStep && nextStep) {
        this.currentStageIndex++;
        this.onStageChange?.(this.currentStageIndex, nextStep);
        const reason = `强制推进：已达到最大尝试次数 (${MAX_STEP_ATTEMPTS})`;
        this.onStatusChange?.('NEXT', reason);
        // Notify check-in complete for forced progression (so it appears in UI log)
        this.onCheckInComplete?.({ status: 'NEXT', reason });
        if (this.isRunning && nextStep.instruction) {
          await this.injectInstruction(nextStep.instruction, this.currentStageIndex);
        }
      } else {
        const reason = `强制完成：已达到最大尝试次数 (${MAX_STEP_ATTEMPTS})`;
        this.onStatusChange?.('COMPLETE', reason);
        // Notify check-in complete for forced completion
        this.onCheckInComplete?.({ status: 'COMPLETE', reason });
      }
      this.isCheckingProgress = false;
      return;
    }

    // Build recent history for Supervisor (last 6 turns of speech only, exclude thought)
    const speechTranscripts = transcripts.filter(t => t.type !== 'thought');
    const recentHistory = speechTranscripts.slice(-6).map(t =>
      `${t.role === 'user' ? 'User' : 'AI'}: ${t.text}`
    );

    // Build processed critic prompt by replacing all placeholders
    if (!this.criticPromptTemplate) {
      console.error('[SupervisorAgent] No critic prompt template configured');
      this.onError?.(new Error('No critic prompt template configured'));
      this.isCheckingProgress = false;
      return;
    }

    const conversationHistory = recentHistory.join('\n');
    const successCondition = currentStep?.success_condition || '未提供成功标准';
    const criticSystemPrompt = this.criticPromptTemplate
      .replace(/\{\{CURRENT_STEP_TOPIC\}\}/g, currentStep?.topic || 'Unknown')
      .replace(/\{\{CURRENT_STEP_INSTRUCTION\}\}/g, currentStep?.instruction || 'Unknown')
      .replace(/\{\{CURRENT_STEP_SUCCESS_CONDITION\}\}/g, successCondition)
      .replace(/\{\{CONVERSATION_HISTORY\}\}/g, conversationHistory);

    console.log('[SupervisorAgent] Processed critic prompt:', {
      templateLength: this.criticPromptTemplate.length,
      processedLength: criticSystemPrompt.length,
      currentStepTopic: currentStep?.topic,
    });

    try {
      const result = await checkProgress({
        recentHistory,
        criticModel: this.criticModel,
        criticSystemPrompt,
      });

      if (result.error) {
        console.error('[SupervisorAgent] Check-in failed:', result.error);
        this.onError?.(new Error(result.error));
        this.isCheckingProgress = false;
        return;
      }

      const response = result.data;
      if (!response) {
        console.error('[SupervisorAgent] No response from Supervisor');
        this.isCheckingProgress = false;
        return;
      }

      console.log('[SupervisorAgent] Supervisor response:', response.status, response.reason);

      // Notify status change
      this.onStatusChange?.(response.status, response.reason);

      // Handle state transitions locally
      switch (response.status) {
        case 'NEXT':
          if (!isLastStep && nextStep) {
            this.currentStageIndex++;
            this.stepAttemptCount = 0;  // Reset for new step
            this.onStageChange?.(this.currentStageIndex, nextStep);
            if (this.isRunning && nextStep.instruction) {
              await this.injectInstruction(nextStep.instruction, this.currentStageIndex);
            }
          } else {
            // Last step completed
            this.onStatusChange?.('COMPLETE', response.reason);
          }
          break;

        case 'REDIRECT':
          this.stepAttemptCount++;
          if (response.dynamic_instruction && this.isRunning) {
            // Pass isDynamicInstruction=true to ensure the dynamic instruction is sent via clientContent
            await this.injectInstruction(response.dynamic_instruction, this.currentStageIndex, true);
          }
          break;

        case 'COMPLETE':
          // Lesson complete
          break;

        case 'CONTINUE':
        default:
          this.stepAttemptCount++;
          // CONTINUE status can also have dynamic_instruction for guidance
          if (response.dynamic_instruction && this.isRunning) {
            await this.injectInstruction(response.dynamic_instruction, this.currentStageIndex, true);
          }
          break;
      }

      // Notify check-in complete
      this.onCheckInComplete?.(response);

    } catch (error) {
      console.error('[SupervisorAgent] Check-in error:', error);
      this.onError?.(error as Error);
    } finally {
      this.isCheckingProgress = false;
    }
  }

  /**
   * Get current step information
   */
  getCurrentStage(): { index: number; stage: LessonStep | null } {
    const steps = this.lessonPlan.steps || [];
    return {
      index: this.currentStageIndex,
      stage: steps[this.currentStageIndex] || null,
    };
  }

  /**
   * Get lesson plan
   */
  getLessonPlan(): LessonPlan {
    return this.lessonPlan;
  }

  /**
   * Get total number of steps
   */
  getTotalStages(): number {
    return (this.lessonPlan.steps || []).length;
  }

  /**
   * Check if currently checking progress
   */
  isChecking(): boolean {
    return this.isCheckingProgress;
  }

  /**
   * Handle tool calls from Live API.
   * This method should be passed as the onToolCall callback to GoogleLiveClient.
   *
   * When the model calls the request_step_verification tool, this triggers
   * the Critic to verify progress and returns guidance to the model.
   *
   * @param functionCalls - Array of function calls from the model
   * @returns Promise resolving to array of function responses
   */
  async handleToolCall(functionCalls: FunctionCall[]): Promise<FunctionResponse[]> {
    const responses: FunctionResponse[] = [];

    for (const call of functionCalls) {
      if (call.name === 'request_step_verification') {
        console.log('[SupervisorAgent] Tool call: request_step_verification', call.args);

        // Get current transcripts for Critic analysis
        const transcripts = this.client.getTranscripts();

        // Trigger check-in and get the result
        const result = await this.triggerCheckInForTool(transcripts);

        responses.push({
          id: call.id,
          name: call.name,
          response: result,
        });
      } else {
        // Unknown tool - return error
        console.warn('[SupervisorAgent] Unknown tool call:', call.name);
        responses.push({
          id: call.id,
          name: call.name,
          response: { error: `Unknown tool: ${call.name}` },
        });
      }
    }

    return responses;
  }

  /**
   * Trigger check-in specifically for tool call response.
   * Similar to triggerCheckIn but returns the result for tool response.
   *
   * @param transcripts - Current transcript entries
   * @returns Object with status and instruction for the model
   */
  private async triggerCheckInForTool(transcripts: TranscriptEntry[]): Promise<Record<string, unknown>> {
    if (this.isCheckingProgress) {
      console.log('[SupervisorAgent] Already checking progress, returning busy status');
      return { status: 'BUSY', message: '正在分析中，请稍候...' };
    }

    const userTurnCount = transcripts.filter(t => t.role === 'user').length;
    this.lastCheckedTurnCount = userTurnCount;
    this.isCheckingProgress = true;

    const steps = this.lessonPlan.steps || [];
    const currentStep = steps[this.currentStageIndex];
    const nextStep = steps[this.currentStageIndex + 1];
    const isLastStep = this.currentStageIndex >= steps.length - 1;

    console.log('[SupervisorAgent] Tool-triggered check-in',
      'Step:', this.currentStageIndex, '/', steps.length - 1,
      'Attempt:', this.stepAttemptCount + 1, '/', MAX_STEP_ATTEMPTS);

    // Forced progression if max attempts reached
    if (this.stepAttemptCount >= MAX_STEP_ATTEMPTS) {
      console.log('[SupervisorAgent] MAX_STEP_ATTEMPTS reached, forcing progression');
      this.stepAttemptCount = 0;

      if (!isLastStep && nextStep) {
        this.currentStageIndex++;
        this.onStageChange?.(this.currentStageIndex, nextStep);
        const reason = `强制推进：已达到最大尝试次数 (${MAX_STEP_ATTEMPTS})`;
        this.onStatusChange?.('NEXT', reason);
        this.onCheckInComplete?.({ status: 'NEXT', reason });
        // Frontend sends next step info to Live API
        if (this.isRunning && nextStep.instruction) {
          await this.injectInstruction(nextStep.instruction, this.currentStageIndex);
        }
        this.isCheckingProgress = false;
        return { status: 'NEXT', reason };
      } else {
        const reason = `强制完成：已达到最大尝试次数 (${MAX_STEP_ATTEMPTS})`;
        this.onStatusChange?.('COMPLETE', reason);
        this.onCheckInComplete?.({ status: 'COMPLETE', reason });
        this.isCheckingProgress = false;
        return { status: 'COMPLETE', reason };
      }
    }

    // Build recent history for Supervisor (last 6 turns of speech only, exclude thought)
    const speechTranscripts = transcripts.filter(t => t.type !== 'thought');
    const recentHistory = speechTranscripts.slice(-6).map(t =>
      `${t.role === 'user' ? 'User' : 'AI'}: ${t.text}`
    );

    // Build processed critic prompt by replacing all placeholders
    if (!this.criticPromptTemplate) {
      console.error('[SupervisorAgent] No critic prompt template configured');
      this.isCheckingProgress = false;
      return { status: 'ERROR', message: 'Critic prompt not configured' };
    }

    const conversationHistory = recentHistory.join('\n');
    const successCondition = currentStep?.success_condition || '未提供成功标准';
    const criticSystemPrompt = this.criticPromptTemplate
      .replace(/\{\{CURRENT_STEP_TOPIC\}\}/g, currentStep?.topic || 'Unknown')
      .replace(/\{\{CURRENT_STEP_INSTRUCTION\}\}/g, currentStep?.instruction || 'Unknown')
      .replace(/\{\{CURRENT_STEP_SUCCESS_CONDITION\}\}/g, successCondition)
      .replace(/\{\{CONVERSATION_HISTORY\}\}/g, conversationHistory);

    try {
      const result = await checkProgress({
        recentHistory,
        criticModel: this.criticModel,
        criticSystemPrompt,
      });

      if (result.error) {
        console.error('[SupervisorAgent] Check-in failed:', result.error);
        this.onError?.(new Error(result.error));
        this.isCheckingProgress = false;
        return { status: 'ERROR', message: result.error };
      }

      const response = result.data;
      if (!response) {
        console.error('[SupervisorAgent] No response from Supervisor');
        this.isCheckingProgress = false;
        return { status: 'ERROR', message: 'No response from Critic' };
      }

      console.log('[SupervisorAgent] Supervisor response:', response.status, response.reason);

      // Notify status change
      this.onStatusChange?.(response.status, response.reason);

      // Handle state transitions locally and send instructions to Live API
      switch (response.status) {
        case 'NEXT':
          if (!isLastStep && nextStep) {
            this.currentStageIndex++;
            this.stepAttemptCount = 0;
            this.onStageChange?.(this.currentStageIndex, nextStep);
            // Frontend sends next step info to Live API
            if (this.isRunning && nextStep.instruction) {
              await this.injectInstruction(nextStep.instruction, this.currentStageIndex);
            }
          } else {
            this.onStatusChange?.('COMPLETE', response.reason);
          }
          break;

        case 'REDIRECT':
          this.stepAttemptCount++;
          // Send dynamic_instruction to Live API
          if (response.dynamic_instruction && this.isRunning) {
            await this.injectInstruction(response.dynamic_instruction, this.currentStageIndex, true);
          }
          break;

        case 'COMPLETE':
          // Lesson complete, no action needed
          break;

        case 'CONTINUE':
        default:
          this.stepAttemptCount++;
          // Send dynamic_instruction to Live API if provided
          if (response.dynamic_instruction && this.isRunning) {
            await this.injectInstruction(response.dynamic_instruction, this.currentStageIndex, true);
          }
          break;
      }

      // Notify check-in complete
      this.onCheckInComplete?.(response);
      this.isCheckingProgress = false;

      // Simplified tool response - just status and reason
      // Frontend handles step transitions and sends step info to Live API
      return {
        status: response.status,
        reason: response.reason,
      };

    } catch (error) {
      console.error('[SupervisorAgent] Check-in error:', error);
      this.onError?.(error as Error);
      this.isCheckingProgress = false;
      return { status: 'ERROR', message: (error as Error).message };
    }
  }

  /**
   * Inject instruction to Live API immediately.
   * Uses different methods based on dynamicSystemInstruction setting.
   *
   * @param instruction - The instruction text to inject (step instruction or dynamic_instruction from Critic)
   * @param stepIndex - Current step index
   * @param isDynamicInstruction - Whether this is a dynamic_instruction from Critic (REDIRECT status)
   */
  private async injectInstruction(instruction: string, stepIndex: number, isDynamicInstruction: boolean = false): Promise<void> {
    if (!this.isRunning) return;

    // For dynamic instructions from Critic (REDIRECT status), always use clientContent
    // to inject the specific instruction without changing the system prompt
    if (isDynamicInstruction) {
      console.log('[SupervisorAgent] Injecting dynamic instruction from Critic:', instruction.substring(0, 50));
      this.client.sendClientContent(instruction);
      this.onInstructionInjected?.(instruction);
      return;
    }

    // Get current step for formatting
    const steps = this.lessonPlan.steps || [];
    const currentStep = steps[stepIndex];

    // For step transitions, use dynamic system instruction mode if enabled
    if (this.dynamicSystemInstruction && this.baseSystemPrompt) {
      // Dynamic mode: rebuild system prompt and reconnect
      if (currentStep) {
        const newSystemPrompt = this.buildDynamicSystemPrompt(currentStep);
        const formattedContent = this.formatStepContent(currentStep);
        console.log('[SupervisorAgent] Updating system instruction for step', stepIndex + 1);

        try {
          // Update system instruction with reconnect, send "请继续" to trigger AI response
          await this.client.updateSystemInstruction(newSystemPrompt, '请继续');
          this.onInstructionInjected?.(formattedContent);
        } catch (error) {
          console.error('[SupervisorAgent] Failed to update system instruction:', error);
          // Fallback to clientContent method with formatted content
          this.client.sendClientContent(formattedContent);
          this.onInstructionInjected?.(formattedContent);
        }
      }
    } else {
      // Original mode: inject formatted step content via clientContent
      if (currentStep) {
        const formattedContent = this.formatStepContent(currentStep);
        console.log('[SupervisorAgent] Injecting formatted step content:', formattedContent.substring(0, 80));
        this.client.sendClientContent(formattedContent);
        this.onInstructionInjected?.(formattedContent);
      } else {
        // Fallback to instruction only if step not found
        console.log('[SupervisorAgent] Step not found, injecting instruction only:', instruction.substring(0, 50));
        this.client.sendClientContent(instruction);
        this.onInstructionInjected?.(instruction);
      }
    }
  }

  /**
   * Format step content for injection to Live API.
   * Uses JSON format with topic, instruction, and success_condition.
   *
   * Format:
   * ```json
   * {
   *   "topic": "...",
   *   "instruction": "...",
   *   "success_condition": "..."
   * }
   * ```
   *
   * @param step - The lesson step to format
   * @returns JSON formatted step content string
   */
  private formatStepContent(step: LessonStep): string {
    const stepData = {
      topic: step.topic || '未指定',
      instruction: step.instruction || '未指定',
      success_condition: step.success_condition || '未指定完成标准',
    };

    return JSON.stringify(stepData, null, 2);
  }

  /**
   * Build dynamic system prompt with current step details
   * Replaces {{PLANNER_GENERATED_SUMMARY}} with lesson context + current step info
   */
  private buildDynamicSystemPrompt(currentStep: LessonStep): string {
    if (!this.baseSystemPrompt) {
      return '';
    }

    // Build the dynamic content: lesson context + current step details (JSON format)
    const lessonContext = this.lessonPlan.live_api_context_summary || '';
    const stepInfo = '\n\n当前步骤:\n' + this.formatStepContent(currentStep);

    const dynamicContent = lessonContext + stepInfo;

    // Replace the placeholder with dynamic content
    return this.baseSystemPrompt.replace('{{PLANNER_GENERATED_SUMMARY}}', dynamicContent);
  }
}
