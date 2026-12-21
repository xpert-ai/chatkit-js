import type { WorkbenchContextValue } from '../../context';
import type { useWorkbenchClientCommands } from './useWorkbenchClientCommands';

export function projectNavigation(
  executeClientCommand: ReturnType<
    typeof useWorkbenchClientCommands
  >['executeClientCommand'],
): Pick<WorkbenchContextValue, 'openProject' | 'openProjectAssistant'> {
  return {
    openProjectAssistant: (projectId, xpertId) =>
      executeClientCommand(
        'workbench.navigation.open',
        { target: 'assistant.project', projectId, xpertId },
        { key: 'chatkit.project-setup' },
      ),
    openProject: (projectId, viewKey) =>
      executeClientCommand(
        'workbench.navigation.open',
        { target: 'assistant.project', projectId, viewKey },
        { key: viewKey ?? 'chatkit.project-recovery' },
      ),
  };
}
