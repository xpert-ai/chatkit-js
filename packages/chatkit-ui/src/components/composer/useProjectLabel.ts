import * as React from 'react';
import type { Client, XpertProject } from '@xpert-ai/xpert-sdk';

type DirectoryScope = { client: Client; xpertId: string };
type Selection = DirectoryScope & { id: string; name: string };

/** Keep the selection visible during search, but never carry it across assistant or session changes. */
export function useProjectLabel({
  client,
  xpertId,
  activeProjectId,
  projects,
  loadedFor,
  ready,
  canReadDetails,
  locked,
  label,
}: {
  client: Client | null;
  xpertId?: string;
  activeProjectId?: string | null;
  projects: XpertProject[];
  loadedFor: DirectoryScope | null;
  ready: boolean;
  canReadDetails: boolean;
  locked: boolean;
  label?: string;
}) {
  const [resolved, setResolved] = React.useState<Selection | null>(null);
  const listedName =
    loadedFor && loadedFor.client === client && loadedFor.xpertId === xpertId
      ? projects.find((project) => project.id === activeProjectId)?.name
      : undefined;

  React.useEffect(() => {
    if (!ready || !client || !activeProjectId || (locked && label?.trim())) {
      setResolved(null);
      return;
    }
    const scope = { client, xpertId: xpertId ?? '', id: activeProjectId };
    if (listedName) {
      setResolved({ ...scope, name: listedName });
      return;
    }
    // The public directory already contains presentation data. The detail route requires membership.
    if (!canReadDetails || !client.projects?.get) return;
    const controller = new AbortController();
    client.projects
      .get(activeProjectId, { signal: controller.signal })
      .then((project) => {
        if (!controller.signal.aborted && project.id === activeProjectId)
          setResolved({ ...scope, name: project.name });
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [
    client,
    xpertId,
    activeProjectId,
    listedName,
    canReadDetails,
    ready,
    locked,
    label,
  ]);

  if (!ready) return label;
  if (listedName) return listedName;
  return resolved &&
    resolved.client === client &&
    resolved.xpertId === (xpertId ?? '') &&
    resolved.id === activeProjectId
    ? resolved.name
    : label;
}
