import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  HostProjectCreation,
  ProjectCreationView,
  ProjectTeamPreview,
} from '@xpert-ai/chatkit-types';
import { ProjectCreation } from '../../../components/composer/ProjectCreation';
import { useHostProjectCreation } from '../../../components/composer/useHostProjectCreation';
import type { WorkbenchRuntime } from '../../WorkbenchRuntime';

export const CREATE_APP_PROJECT = 'workbench.project.create_from_app';

export function useApplicationProject(
  handler: HostProjectCreation | undefined,
  stream: WorkbenchRuntime,
  contextKey: string,
) {
  const host = useHostProjectCreation(handler);
  const { assistantId, projectId, client } = stream;
  const [source, setSource] = useState<{
    view: ProjectCreationView;
    team: ProjectTeamPreview;
  }>();
  const active = useRef<symbol | null>(null);
  const close = useCallback(() => {
    active.current = null;
    setSource(undefined);
  }, []);
  useEffect(() => {
    close();
    return () => {
      active.current = null;
    };
  }, [close, host, contextKey, client]);

  const start = useCallback(
    async (viewKey: string, signal?: AbortSignal) => {
      if (!host || !assistantId || !viewKey)
        return { success: false, code: 'forbidden' };
      if (active.current) return { success: false, code: 'busy' };
      const token = Symbol();
      let accepted = false;
      active.current = token;
      const view = { viewKey, projectId: projectId ?? null };
      try {
        const result = await host.prepareView(assistantId, view);
        if (active.current !== token || signal?.aborted)
          return { success: false, code: 'context_changed' };
        if ('code' in result) return result;
        accepted = true;
        setSource({ view, team: result });
        // The remote request ends before human input. No team data crosses into the plugin.
        return { success: true, status: 'opened' };
      } catch {
        return { success: false, code: 'unavailable' };
      } finally {
        if (active.current === token && !accepted) active.current = null;
      }
    },
    [host, assistantId, projectId],
  );
  const dialog =
    source && host && assistantId ? (
      <ProjectCreation
        source={source}
        assistantId={assistantId}
        client={client}
        host={host}
        types={[]}
        projectType={source.team.projectType}
        onTypeChange={() => {}}
        kind="application"
        canCreate
        onCreated={close}
        onCancel={close}
      />
    ) : null;
  return { start, dialog };
}
