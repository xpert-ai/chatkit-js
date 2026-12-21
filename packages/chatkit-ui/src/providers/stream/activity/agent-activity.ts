import {
  normalizeAgentRunInfo,
  type AgentRunInfo,
} from '../../../lib/agent-runs';

// A missing index needs fallback discovery. An empty index is authoritative.
export function readAgentActivity(
  agentRuns: unknown,
): AgentRunInfo[] | undefined {
  if (!Array.isArray(agentRuns)) return;
  const runs: AgentRunInfo[] = [];
  const ids = new Set<string>();
  for (const value of agentRuns) {
    if (!value || typeof value !== 'object' || 'inputs' in value) return;
    const run = normalizeAgentRunInfo(value);
    if (
      !run ||
      ids.has(run.id) ||
      !run.invocationKind ||
      run.transcriptVersion === undefined ||
      !Number.isSafeInteger(run.transcriptVersion) ||
      run.transcriptVersion < 0
    )
      return;
    ids.add(run.id);
    runs.push(run);
  }
  return runs;
}
