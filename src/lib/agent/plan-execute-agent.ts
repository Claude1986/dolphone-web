/**
 * Plan-Execute Agent Module
 *
 * Implements the Plan-Execute two-layer architecture:
 * - Planner (LLM): Generates task list from user input (runs once)
 * - Executor (Gemini Live API): Executes tasks one by one with real-time interaction
 *
 * Frontend acts as the Dispatcher, maintaining task state and sending
 * task JSON to the Live API when transitions occur.
 *
 * Design Doc: /docs/plan-execute-architecture.md
 */

import { GoogleLiveClient, TranscriptEntry, FunctionDeclaration, FunctionCall, FunctionResponse } from '../google-live-client';

/**
 * Task structure from Planner output
 */
export interface PlanExecuteTask {
  /** Instructions for the AI (how to guide the conversation) */
  instructions: string;
  /** Content/topic for the user to practice */
  content: string;
}

/**
 * Planner output structure
 */
export interface PlannerOutput {
  /** Summary of the conversation context (used in Executor system prompt) */
  summary: string;
  /** List of tasks to execute */
  tasks: PlanExecuteTask[];
  /** YouTube video ID for YouTube source mode (optional) */
  video_id?: string;
}

/**
 * Tool declaration for finishing current task
 *
 * Zero-parameter signal trigger - the model only needs to decide WHEN to finish.
 * This simplifies the architecture:
 * - Reduces hallucination (fewer parameters = fewer errors)
 * - Reduces latency (no JSON generation for parameters)
 * - Clear separation: model judges, frontend switches
 */
export const FINISH_TASK_TOOL: FunctionDeclaration = {
  name: 'finish_task',
  description: 'Call this only when the user has completed the current goal. This triggers the frontend to send the next task.',
  parameters: {
    type: 'object',
    properties: {},
  },
};

export type PlanExecuteStatus = 'NEXT' | 'COMPLETE';

export interface PlanExecuteAgentConfig {
  /** The GoogleLiveClient instance to control */
  client: GoogleLiveClient;
  /** Planner output containing summary and tasks */
  plannerOutput: PlannerOutput;
  /** Maximum conversation turns per task before forced progression */
  maxTaskTurns?: number;
  /** Callback when task changes */
  onTaskChange?: (taskIndex: number, task: PlanExecuteTask) => void;
  /** Callback when status changes */
  onStatusChange?: (status: PlanExecuteStatus, taskNumber: number, totalTasks: number) => void;
  /** Callback when task content is injected to Live API */
  onTaskInjected?: (taskJson: string) => void;
  /** Callback when all tasks complete */
  onComplete?: () => void;
  /** Callback on error */
  onError?: (error: Error) => void;
}

export class PlanExecuteAgent {
  private client: GoogleLiveClient;
  private plannerOutput: PlannerOutput;
  private maxTaskTurns: number;
  private currentTaskIndex: number = 0;
  private turnCountInCurrentTask: number = 0;
  private isRunning: boolean = false;
  private hasInjectedFirstTask: boolean = false;

  // Callbacks
  private onTaskChange?: (taskIndex: number, task: PlanExecuteTask) => void;
  private onStatusChange?: (status: PlanExecuteStatus, taskNumber: number, totalTasks: number) => void;
  private onTaskInjected?: (taskJson: string) => void;
  private onComplete?: () => void;
  private onError?: (error: Error) => void;

  constructor(config: PlanExecuteAgentConfig) {
    this.client = config.client;
    this.plannerOutput = config.plannerOutput;
    this.maxTaskTurns = config.maxTaskTurns || 10;
    this.onTaskChange = config.onTaskChange;
    this.onStatusChange = config.onStatusChange;
    this.onTaskInjected = config.onTaskInjected;
    this.onComplete = config.onComplete;
    this.onError = config.onError;
  }

  /**
   * Start the agent - inject first task after Live API connects
   */
  start(): void {
    if (this.isRunning) {
      console.log('[PlanExecuteAgent] Already running, skipping start');
      return;
    }

    this.isRunning = true;
    this.currentTaskIndex = 0;
    this.turnCountInCurrentTask = 0;
    console.log('[PlanExecuteAgent] Started with', this.plannerOutput.tasks.length, 'tasks');

    // Inject first task after a short delay (wait for Live API to stabilize)
    this.injectFirstTask();
  }

  /**
   * Stop the agent
   */
  stop(): void {
    this.isRunning = false;
    console.log('[PlanExecuteAgent] Stopped');
  }

  /**
   * Get current task index (0-based)
   */
  getCurrentTaskIndex(): number {
    return this.currentTaskIndex;
  }

  /**
   * Get current task
   */
  getCurrentTask(): PlanExecuteTask | null {
    const tasks = this.plannerOutput.tasks;
    if (this.currentTaskIndex < tasks.length) {
      return tasks[this.currentTaskIndex];
    }
    return null;
  }

  /**
   * Get all tasks
   */
  getTasks(): PlanExecuteTask[] {
    return this.plannerOutput.tasks;
  }

  /**
   * Get planner summary
   */
  getSummary(): string {
    return this.plannerOutput.summary;
  }

  /**
   * Increment turn count (called when user speaks)
   */
  incrementTurnCount(): void {
    this.turnCountInCurrentTask++;
    console.log('[PlanExecuteAgent] Turn count:', this.turnCountInCurrentTask, '/', this.maxTaskTurns);

    // Check for timeout
    if (this.turnCountInCurrentTask >= this.maxTaskTurns) {
      console.log('[PlanExecuteAgent] Max turns reached, forcing task progression');
      this.progressToNextTask();
    }
  }

  /**
   * Skip current task (user-initiated)
   */
  skipCurrentTask(): void {
    console.log('[PlanExecuteAgent] User skipped task', this.currentTaskIndex + 1);
    this.progressToNextTask();
  }

  /**
   * Handle tool calls from Live API
   */
  async handleToolCall(functionCalls: FunctionCall[]): Promise<FunctionResponse[]> {
    const responses: FunctionResponse[] = [];

    for (const call of functionCalls) {
      if (call.name === 'finish_task') {
        console.log('[PlanExecuteAgent] Tool call: finish_task');

        const response = await this.handleFinishTask();
        responses.push({
          id: call.id,
          name: call.name,
          response: response,
        });
      } else {
        // Unknown tool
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
   * Inject first task to Live API
   */
  private injectFirstTask(): void {
    if (this.hasInjectedFirstTask) {
      console.log('[PlanExecuteAgent] First task already injected, skipping');
      return;
    }

    const tasks = this.plannerOutput.tasks;
    if (tasks.length === 0) {
      console.log('[PlanExecuteAgent] No tasks to inject');
      return;
    }

    const firstTask = tasks[0];
    this.hasInjectedFirstTask = true;

    // Delay injection to avoid timing issues
    setTimeout(() => {
      if (!this.isRunning) {
        console.log('[PlanExecuteAgent] Agent stopped, skipping first task injection');
        return;
      }

      try {
        const taskJson = this.formatTaskJson(firstTask);
        console.log('[PlanExecuteAgent] Injecting first task:', taskJson.substring(0, 100));
        this.client.sendClientContent(taskJson);
        this.onTaskChange?.(0, firstTask);
        this.onTaskInjected?.(taskJson);
      } catch (err) {
        console.error('[PlanExecuteAgent] Failed to inject first task:', err);
        this.onError?.(err as Error);
      }
    }, 2000); // Wait 2 seconds for session to stabilize
  }

  /**
   * Handle finish_task tool call
   */
  private async handleFinishTask(): Promise<{ status: string; task_number?: number; total_tasks?: number; message?: string }> {
    const totalTasks = this.plannerOutput.tasks.length;
    const isLastTask = this.currentTaskIndex >= totalTasks - 1;

    if (isLastTask) {
      // All tasks complete
      this.onStatusChange?.('COMPLETE', this.currentTaskIndex + 1, totalTasks);
      this.onComplete?.();
      return {
        status: 'COMPLETE',
        message: 'All tasks completed. Please provide final feedback.',
      };
    }

    // Progress to next task
    this.progressToNextTask();

    return {
      status: 'NEXT',
      task_number: this.currentTaskIndex + 1, // 1-based for display
      total_tasks: totalTasks,
    };
  }

  /**
   * Progress to next task
   */
  private progressToNextTask(): void {
    const tasks = this.plannerOutput.tasks;
    const totalTasks = tasks.length;

    // Check if we're at the last task
    if (this.currentTaskIndex >= totalTasks - 1) {
      console.log('[PlanExecuteAgent] Already at last task, completing');
      this.onStatusChange?.('COMPLETE', this.currentTaskIndex + 1, totalTasks);
      this.onComplete?.();
      return;
    }

    // Advance to next task
    this.currentTaskIndex++;
    this.turnCountInCurrentTask = 0;

    const nextTask = tasks[this.currentTaskIndex];
    console.log('[PlanExecuteAgent] Progressing to task', this.currentTaskIndex + 1, '/', totalTasks);

    // Notify status change
    this.onStatusChange?.('NEXT', this.currentTaskIndex + 1, totalTasks);
    this.onTaskChange?.(this.currentTaskIndex, nextTask);

    // Inject next task to Live API
    if (this.isRunning) {
      const taskJson = this.formatTaskJson(nextTask);
      console.log('[PlanExecuteAgent] Injecting task:', taskJson.substring(0, 100));
      this.client.sendClientContent(taskJson);
      this.onTaskInjected?.(taskJson);
    }
  }

  /**
   * Format task as JSON for Live API injection
   */
  private formatTaskJson(task: PlanExecuteTask): string {
    const taskData = {
      instructions: task.instructions,
      content: task.content,
    };
    return JSON.stringify(taskData, null, 2);
  }
}
