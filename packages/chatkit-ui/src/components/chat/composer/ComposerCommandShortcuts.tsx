import type { RuntimeResourceCommand } from '@xpert-ai/xpert-sdk';
import { PromptWorkflowShortcuts } from '../../composer/PromptWorkflowShortcuts';
import { ResourceCommandShortcuts } from '../../composer/ResourceCommandShortcuts';
import type { usePromptWorkflowDraft } from '../usePromptWorkflowDraft';

export type CommandShortcutsProps = {
  workflow: Pick<
    ReturnType<typeof usePromptWorkflowDraft>,
    | 'commands'
    | 'selectShortcut'
    | 'shortcutCommand'
    | 'chooseScenario'
    | 'showPrompts'
  >;
  resources: RuntimeResourceCommand[];
  onResource: (item: RuntimeResourceCommand, subcommand?: string) => void;
  onWorkflow: () => void;
  disabled: boolean;
};

export function ComposerCommandShortcuts({
  visible,
  workflow,
  resources,
  disabled,
  error,
  onWorkflow,
  onResource,
}: CommandShortcutsProps & { visible: boolean; error?: string | null }) {
  return (
    <>
      {' '}
      {visible && (
        <div className="contents" data-chat-auxiliary="">
          <PromptWorkflowShortcuts
            commands={workflow.commands}
            selected={workflow.shortcutCommand}
            disabled={disabled}
            onSelect={(command) => {
              workflow.selectShortcut(command);
              onWorkflow();
            }}
            onScenario={workflow.chooseScenario}
            onBack={workflow.showPrompts}
          />
        </div>
      )}
      {error && (
        <div role="alert" className="mb-2 text-sm text-destructive">
          {error}
        </div>
      )}
      {visible && (
        <div className="contents" data-chat-auxiliary="">
          <ResourceCommandShortcuts
            commands={resources}
            disabled={disabled}
            onSelect={onResource}
          />
        </div>
      )}
    </>
  );
}
