import { z } from 'zod';
import { normalizeChatkitAvatar } from '../../components/ui/chatkit-avatar';
import type { AgentRunInfo } from '../../lib/agent-runs';

export const BACKGROUND_TASKS_VIEW_KEY = 'chatkit.native.background-tasks';

// SDK 0.37 clients preserve optional snapshot fields. Validate before presentation.
const nonEmpty = z.string().min(1);
const task = z.object({
  id: nonEmpty,
  conversationId: nonEmpty,
  threadId: nonEmpty,
  title: nonEmpty.max(120),
  avatar: z.unknown().optional(),
  attempt: z.number().int().positive(),
  createdAt: nonEmpty,
  updatedAt: nonEmpty,
  status: nonEmpty,
  transcriptVersion: z.number().int().nonnegative().safe(),
  anchorMessageId: nonEmpty.optional(),
  sourceExecutionId: nonEmpty.optional(),
  businessOutcome: z
    .object({
      status: z.enum([
        'accepted',
        'already_completed',
        'not_claimed',
        'blocked',
        'failed',
        'incomplete',
      ]),
    })
    .optional(),
});
export function backgroundInfo(input: unknown): AgentRunInfo | undefined {
  const result = task.safeParse(input);
  if (!result.success) return;
  const { conversationId, threadId, attempt, businessOutcome, avatar, ...info } =
    result.data;
  const executorAvatar = normalizeChatkitAvatar(avatar);
  return {
    ...info,
    ...(executorAvatar ? { avatar: executorAvatar } : {}),
    startedAt: info.createdAt,
    ...(!['running', 'pending'].includes(info.status)
      ? { endedAt: info.updatedAt }
      : {}),
    backgroundTask: {
      conversationId,
      threadId,
      attempt,
      verdict: businessOutcome?.status,
    },
  };
}
export function backgroundActivity(snapshot: object) {
  if (
    !('backgroundTasks' in snapshot) ||
    !Array.isArray(snapshot.backgroundTasks)
  )
    return [];
  const tasks = new Map<string, AgentRunInfo>();
  for (const raw of snapshot.backgroundTasks) {
    const info = backgroundInfo(raw);
    if (info) tasks.set(info.id, info);
  }
  return [...tasks.values()];
}
