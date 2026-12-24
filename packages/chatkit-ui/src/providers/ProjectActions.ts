import { createContext, useContext } from 'react';

type Can = (action: string) => boolean;

// Hosted sessions always provide a scope-bound check, including while grants are loading.
// Group management uses a separate directory and its own authorization.
export const ProjectActionsContext = createContext<Can>(() => false);

export function useProjectActions(group = false) {
  const can = useContext(ProjectActionsContext);
  return {
    directory: group || can('assistant.project.directory.read'),
    types: group || can('project.types.read'),
    detail: group || can('project.detail.read'),
    create: group || can('project.create'),
    manualCreate: !group && can('project.create.manual'),
  };
}
