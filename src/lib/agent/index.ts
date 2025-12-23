/**
 * Agent Module
 *
 * This module contains different agent implementations for various
 * conversation architectures.
 *
 * Currently supported agents:
 * - SupervisorAgent: ACP (Actor-Critic-Planner) architecture
 *   Monitors conversation progress and guides the Live API with Critic feedback
 *
 * - PlanExecuteAgent: Plan-Execute two-layer architecture
 *   Planner generates tasks, Executor runs them sequentially via Live API
 *
 * Future agents can be added here (e.g., different teaching strategies,
 * game modes, assessment agents, etc.)
 */

// ACP Architecture (Actor-Critic-Planner)
export { SupervisorAgent, STEP_VERIFICATION_TOOL } from './supervisor-agent';
export type { SupervisorAgentConfig } from './supervisor-agent';

// Plan-Execute Architecture
export { PlanExecuteAgent, FINISH_TASK_TOOL } from './plan-execute-agent';
export type { PlanExecuteAgentConfig, PlanExecuteTask, PlannerOutput, PlanExecuteStatus } from './plan-execute-agent';

// Re-export related types from API for convenience
export type {
  LessonPlan,
  LessonStep,
  LessonStage,  // Alias for LessonStep (backwards compatibility)
  SupervisorStatus,
  SupervisorResponse,
} from '../api';
