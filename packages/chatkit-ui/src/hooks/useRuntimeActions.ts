import { useEffect, useMemo, useState } from 'react';
import type { Client, RuntimeCapabilitiesResponse } from '@xpert-ai/xpert-sdk';
import { z } from 'zod';
import { createSharedCapabilityRead } from '../lib/shared-capability-read';

// The composer and action controls share the same pending SDK read, not a cross-session grant cache.
const read = createSharedCapabilityRead<RuntimeCapabilitiesResponse>();
const actionsSchema = z.object({ allowedActions: z.array(z.string()) });

export function readRuntimeCapabilities(
  client: Client<unknown>,
  assistantId: string,
  projectId?: string,
) {
  return read(client, [assistantId, projectId], (signal) =>
    client.assistants.getRuntimeCapabilities(assistantId, {
      ...(projectId ? { projectId } : {}),
      signal,
    }),
  );
}

export function useRuntimeActions(
  client: Client<unknown>,
  assistantId: string,
  projectId: string | undefined,
  enabled: boolean,
) {
  const scope = useMemo(
    () => ({ client, assistantId, projectId, enabled }),
    [client, assistantId, projectId, enabled],
  );
  const [result, setResult] = useState<{
    scope: typeof scope;
    actions: ReadonlySet<string>;
  } | null>(null);

  useEffect(() => {
    if (!scope.enabled || !scope.assistantId) return;
    let active = true;
    const pending = readRuntimeCapabilities(
      scope.client,
      scope.assistantId,
      scope.projectId,
    );
    void pending.promise.then(
      (payload) => {
        if (!active) return;
        const grants = actionsSchema.safeParse(payload);
        setResult(
          grants.success
            ? { scope, actions: new Set(grants.data.allowedActions) }
            : null,
        );
      },
      () => {
        if (active) setResult(null);
      },
    );
    return () => {
      active = false;
      pending.release();
    };
  }, [scope]);

  // Invalidate synchronously on a scope change, before background effects run.
  return (action: string) =>
    result?.scope === scope && result.actions.has(action);
}
