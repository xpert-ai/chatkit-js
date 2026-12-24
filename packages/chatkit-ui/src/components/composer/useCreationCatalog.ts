import { useEffect, useState } from 'react';
import type {
  Client,
  XpertProjectTypeCatalog,
  XpertProjectTypeSummary,
} from '@xpert-ai/xpert-sdk';

export function creationKind(type?: XpertProjectTypeSummary) {
  if (type?.binding.kind !== 'project') return;
  if (type.creation === 'application') return 'application';
  if (type.applicationKey === 'platform') return 'general';
}

// Project-scoped sessions may discover manual choices independently of setup/auto-new.
export function useCreationCatalog(client?: Client, xpertId?: string) {
  const [result, setResult] = useState<
    (XpertProjectTypeCatalog & { generalOnly: boolean }) | null
  >();
  useEffect(() => {
    setResult(undefined);
    if (!client || !xpertId) return;
    const controller = new AbortController();
    const { signal } = controller;
    client.projects
      .types({ xpertId, purpose: 'creation', signal })
      .then((catalog) => {
        if (signal.aborted) return;
        setResult({
          ...catalog,
          generalOnly: !catalog.items.length && !catalog.defaultProjectType,
          items: catalog.items.filter(creationKind),
        });
      })
      .catch(() => {
        if (!signal.aborted) setResult(null);
      });
    return () => controller.abort();
  }, [client, xpertId]);
  return result;
}
