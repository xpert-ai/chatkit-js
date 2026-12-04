import {
  updateExistingAgentRunOnMessages,
  type AgentRunInfo,
} from '../../../lib/agent-runs';
import type { StateType } from '../types';

/** Update every segment of the existing execution; never replace streaming content or the parent run. */
export function reconcileAgentRun(
  state: StateType,
  run: AgentRunInfo,
): StateType {
  const messages = updateExistingAgentRunOnMessages(state.messages, run);
  return messages === state.messages ? state : { ...state, messages };
}
