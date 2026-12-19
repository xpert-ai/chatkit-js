import type { ChatKitOptions } from '@xpert-ai/chatkit-types';
import type { WorkbenchRuntime } from '../WorkbenchRuntime';

/** A host-provided non-secret user identity enables user-and-assistant preferences. */
export function workbenchStorageScope(
  stream: WorkbenchRuntime,
  options?: ChatKitOptions | null,
) {
  const userKey = options?.workbench?.preferencesKey?.trim();
  if (!userKey || !stream.assistantId) return undefined;
  return JSON.stringify([
    stream.apiUrl,
    stream.organizationId,
    userKey,
    stream.assistantId,
  ]);
}
