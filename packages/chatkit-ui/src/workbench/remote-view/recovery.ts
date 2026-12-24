import type { XpertViewQuery } from '@xpert-ai/xpert-sdk';

export function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message.trim()) return error.message;
  return typeof error === 'string' && error.trim() ? error.trim() : fallback;
}

export function viewAccessStatus(error: unknown) {
  if (!error || typeof error !== 'object' || !('status' in error)) return;
  const { status } = error;
  if (status === 401 || status === 403 || status === 404) return status;
}

export function hasViewTarget(query?: XpertViewQuery | null) {
  return Boolean(
    query?.selectionId || Object.keys(query?.parameters ?? {}).length,
  );
}

// Only the host may authorize a project transition. Never silently downgrade
// a versioned selection to a request for the destination's default resource.
export function recoverViewTarget(
  currentProject: string | null | undefined,
  projectId: string,
  viewKey: string,
  query?: XpertViewQuery,
) {
  const { selectionId, parameters } = query ?? {};
  if (currentProject && currentProject !== projectId && hasViewTarget(query))
    return null;
  return {
    target: 'assistant.project',
    projectId,
    viewKey,
    ...(selectionId ? { selectionId } : {}),
    ...(parameters ? { parameters } : {}),
  };
}
