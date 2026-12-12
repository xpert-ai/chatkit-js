import {
  getFileActivityContribution,
  mergeFileChanges,
  normalizeFileChanges,
  type ChatFileChange,
  type ChatkitMessage,
  type TMessageContentComponent,
} from '@xpert-ai/chatkit-types';
import { z } from 'zod';
import type { PartialStepData } from '../types';

// These workspace tools share the platform's file_path input contract.
const workspaceFileTools = new Set([
  'sandbox_read_file',
  'sandbox_write_file',
  'sandbox_append_file',
  'sandbox_edit_file',
  'sandbox_multi_edit_file',
]);
const fileInput = z.object({ file_path: z.string().min(1) });

/** Associate receipts with the exact execution, including nested agent calls. */
export function getToolFileChanges(
  call: TMessageContentComponent,
  content?: ChatkitMessage['content'],
): ChatFileChange[] {
  if (!Array.isArray(content)) return [];
  const changes: ChatFileChange[] = [];
  for (const part of content) {
    const contribution = getFileActivityContribution(part);
    if (
      !contribution ||
      contribution.fileActivityToolCallId !== call.id ||
      typeof part !== 'object' ||
      !part
    )
      continue;
    if (
      (('executionId' in part ? part.executionId : undefined) ?? '') !==
        (call.executionId ?? '') ||
      (('agentKey' in part ? part.agentKey : undefined) ?? '') !==
        (call.agentKey ?? '') ||
      (('parentExecutionId' in part ? part.parentExecutionId : undefined) ??
        '') !== (call.parentExecutionId ?? '')
    )
      continue;
    changes.push(...normalizeFileChanges(contribution.fileChanges));
  }
  return mergeFileChanges(changes);
}

/** Targets for search/list/commands are not file references. Never parse their text. */
export function getToolFilePath(
  data: PartialStepData,
  changes: ChatFileChange[],
): string | null {
  if (changes.length === 1) return changes[0].workspacePath;
  const activity = data.presentation?.activity;
  const knownFileTool = workspaceFileTools.has(data.tool ?? '');
  if (
    !knownFileTool &&
    !(
      activity?.kind === 'file' && !['list', 'search'].includes(activity.action)
    )
  )
    return null;

  // The display target can be shortened by the server. Prefer the public input
  // of known workspace tools, including complete JSON previews from history.
  if (
    knownFileTool &&
    (!data.presentation?.input || data.presentation.input.state === 'available')
  ) {
    let input: unknown = data.input;
    if (typeof input === 'string') {
      try {
        input = JSON.parse(input);
      } catch {
        input = undefined;
      }
    }
    const parsed = fileInput.safeParse(input);
    if (parsed.success) return parsed.data.file_path;
  }
  return data.presentation?.target ?? null;
}
