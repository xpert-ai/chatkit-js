import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatKitWorkbenchClientCommandRequest } from '@xpert-ai/chatkit-types';
import type { ProjectCreationTeam } from '@xpert-ai/xpert-sdk';
import { useProjectActions } from '../../../providers/ProjectActions';
import { ProjectCreation } from '../../../components/composer/ProjectCreation';
import type { WorkbenchRuntime } from '../../WorkbenchRuntime';

export const CREATE_APP_PROJECT = 'workbench.project.create_from_app';

export function useApplicationProject(
  stream: WorkbenchRuntime,
  contextKey: string,
  forward: (request: ChatKitWorkbenchClientCommandRequest) => Promise<unknown>,
  enabled: boolean,
) {
  const { assistantId, client } = stream;
  const { manualCreate } = useProjectActions();
  const allowed =
    manualCreate &&
    enabled &&
    !stream.group &&
    stream.runtimeScopeReady !== false;
  const [source, setSource] = useState<{
    viewKey: string;
    team: ProjectCreationTeam;
    open: (projectId: string) => Promise<boolean>;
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
  }, [close, allowed, contextKey, client]);

  const start = useCallback(
    async (viewKey: string, signal?: AbortSignal) => {
      if (!allowed || !assistantId || !viewKey)
        return { success: false, code: 'forbidden' };
      if (active.current) return { success: false, code: 'busy' };
      const token = Symbol();
      let accepted = false;
      active.current = token;
      try {
        const team = await client.projects.assistants({
          xpertId: assistantId,
          viewKey,
          signal,
        });
        if (active.current !== token || signal?.aborted)
          return { success: false, code: 'context_changed' };
        if (!team.assistants.some(({ id }) => id === assistantId))
          return { success: false, code: 'unavailable' };
        accepted = true;
        setSource({
          viewKey,
          team,
          async open(projectId) {
            if (active.current !== token) return false;
            const result = await forward({
              commandKey: CREATE_APP_PROJECT,
              hostType: 'agent',
              hostId: assistantId,
              viewKey,
              payload: { projectId },
            });
            return (
              typeof result === 'object' &&
              result !== null &&
              'success' in result &&
              result.success === true
            );
          },
        });
        // The remote request ends before human input. No team data crosses into the plugin.
        return { success: true, status: 'opened' };
      } catch {
        return { success: false, code: 'unavailable' };
      } finally {
        if (active.current === token && !accepted) active.current = null;
      }
    },
    [allowed, assistantId, client, forward],
  );
  const dialog =
    source && allowed && assistantId ? (
      <ProjectCreation
        source={source}
        assistantId={assistantId}
        client={client}
        manual
        types={[]}
        projectType={source.team.projectType}
        onTypeChange={() => {}}
        selectTeam
        canCreate
        onCreated={close}
        onCancel={close}
      />
    ) : null;
  return { start, dialog };
}
