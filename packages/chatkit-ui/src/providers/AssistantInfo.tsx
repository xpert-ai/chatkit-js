import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  AssistantInfoContext,
  useAssistantInfo,
} from '../hooks/useAssistantInfo';
import { getMissingApiConfigurationKind } from '../lib/api-config';
import { useStreamContext } from './Stream';

/** Own Assistant identity outside the project-keyed Chat subtree. */
export function AssistantInfoProvider({
  children,
  initialViewThread,
}: {
  children: ReactNode;
  initialViewThread?: string | null;
}) {
  const stream = useStreamContext();
  const client = getMissingApiConfigurationKind({
    apiUrl: stream.apiUrl,
    clientSecret: stream.apiKey,
  })
    ? null
    : stream.client;
  const id = stream.assistantId;
  // Only a deep link competes with the initial view for connections. Once
  // its history settles, keep catalogs mounted through later thread changes.
  const [openingThread, setOpeningThread] = useState(initialViewThread?.trim());
  const deferCatalogReads = Boolean(
    openingThread &&
    openingThread === initialViewThread?.trim() &&
    (!stream.threadId || stream.threadId === openingThread) &&
    stream.runtimeScopeReady === false &&
    stream.historyLoad?.status !== 'error',
  );
  useEffect(() => {
    if (openingThread && !deferCatalogReads) setOpeningThread(undefined);
  }, [openingThread, deferCatalogReads]);
  const assistant = useAssistantInfo(deferCatalogReads ? null : client, id);
  const value = useMemo(
    () => ({ client, id, assistant, deferCatalogReads }),
    [client, id, assistant, deferCatalogReads],
  );

  return (
    <AssistantInfoContext.Provider value={value}>
      {children}
    </AssistantInfoContext.Provider>
  );
}
