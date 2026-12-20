import { useCallback, useEffect, useRef } from 'react';
import type { Client, XpertViewRuntimeScopeInput } from '@xpert-ai/xpert-sdk';

type Reader = Partial<Pick<Client['viewHosts'], 'getManifest'>>;
type Manifest = ReturnType<Client['viewHosts']['getManifest']>;
type Pending = {
  client: Reader;
  hostId: string;
  key: string;
  scope: XpertViewRuntimeScopeInput;
  controller: AbortController;
  request: Manifest;
};

export type TakeInitialManifest = (
  client: Reader,
  hostId: string,
  key: string,
  scope: XpertViewRuntimeScopeInput | undefined,
  signal: AbortSignal,
) => Manifest | undefined;

/**
 * Read the routed view's exact manifest alongside discovery, once the server
 * has restored the conversation scope. A listed, mounted frame must still
 * validate this response before it requests any code or exposes actions.
 */
export function useInitialViewManifest({
  client,
  hostId,
  scope,
  key,
  preload,
  locale,
  revision,
}: {
  client: Reader;
  hostId: string;
  scope: XpertViewRuntimeScopeInput;
  key?: string;
  preload: boolean;
  locale: string;
  revision: number;
}): TakeInitialManifest {
  const pending = useRef<Pending | null>(null);
  useEffect(
    () => () => {
      pending.current?.controller.abort();
      pending.current = null;
    },
    [client, hostId, scope, key, locale, revision],
  );

  useEffect(() => {
    if (
      !client.getManifest ||
      !preload ||
      !key ||
      !scope.projectId ||
      !scope.conversationId ||
      pending.current
    )
      return;
    const controller = new AbortController();
    const request = client.getManifest('agent', hostId, key, {
      signal: controller.signal,
      runtimeScope: scope,
    });
    pending.current = { client, hostId, scope, key, controller, request };
    // Retain failures for the normal access-denied and retry UI.
    void request.catch(() => undefined);
  }, [preload, client, hostId, scope, key, locale, revision]);

  return useCallback((reader, host, view, runtimeScope, signal) => {
    const read = pending.current;
    if (
      !read ||
      reader !== read.client ||
      host !== read.hostId ||
      view !== read.key ||
      runtimeScope !== read.scope
    )
      return;
    pending.current = null;
    const abort = () => read.controller.abort();
    signal.addEventListener('abort', abort, { once: true });
    return read.request.finally(() =>
      signal.removeEventListener('abort', abort),
    );
  }, []);
}
