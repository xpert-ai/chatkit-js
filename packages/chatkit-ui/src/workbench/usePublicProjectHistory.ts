import * as React from 'react';
import type { Client } from '@xpert-ai/xpert-sdk';
import { viewAccessStatus } from './remote-view/recovery';

type Read<T> = (signal: AbortSignal) => Promise<T>;
type ResponseState<T> =
  | { state: 'ready'; data: T }
  | { state: 'denied' | 'error' | 'loading' };

/** A result belongs only to the request that produced it, even before effect cleanup. */
function usePublicRead<T>(
  read: Read<T> | null,
  revision: number,
): ResponseState<T> {
  const [result, setResult] = React.useState<{
    read: Read<T>;
    revision: number;
    response: ResponseState<T>;
  }>();
  React.useEffect(() => {
    if (!read) {
      setResult(undefined);
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    void read(signal).then(
      (data) => {
        if (!signal.aborted)
          setResult({ read, revision, response: { state: 'ready', data } });
      },
      (error: unknown) => {
        if (!signal.aborted) {
          setResult({
            read,
            revision,
            response: { state: viewAccessStatus(error) ? 'denied' : 'error' },
          });
        }
      },
    );
    return () => controller.abort();
  }, [read, revision]);
  return result?.read === read && result.revision === revision
    ? result.response
    : { state: 'loading' };
}

export function usePublicProjectHistory(
  projects: Pick<
    Client['projects'],
    'listPublicConversations' | 'getPublicConversation'
  >,
  projectId: string,
) {
  const [revision, refresh] = React.useReducer((value: number) => value + 1, 0);
  const [selection, select] = React.useState<string>();
  React.useEffect(() => {
    const recheck = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', recheck);
    return () => document.removeEventListener('visibilitychange', recheck);
  }, []);
  const load = React.useCallback(
    (signal: AbortSignal) =>
      projects.listPublicConversations(projectId, { signal }),
    [projects, projectId],
  );
  const directory = usePublicRead(load, revision);
  const history = directory.state === 'ready' ? directory.data : null;
  const items = history?.historyAvailable === true ? history.items : [];
  // Never select from member preferences, URL parameters, or host-provided initialThread.
  const current = items.find((item) => item.id === selection) ?? items[0];
  const id = current?.id;
  const read = React.useMemo(
    () =>
      id
        ? (signal: AbortSignal) =>
            projects.getPublicConversation(projectId, id, { signal })
        : null,
    [projects, projectId, id],
  );
  const transcript = usePublicRead(read, revision);
  const denied = directory.state === 'denied' || transcript.state === 'denied';
  return {
    directory: directory.state,
    projectName: denied ? '' : history?.projectName,
    assistantName: denied ? '' : history?.assistantName,
    available: !denied && history?.historyAvailable === true,
    items: denied ? [] : items,
    current: denied ? undefined : current,
    denied,
    transcript,
    select,
    refresh,
  };
}
