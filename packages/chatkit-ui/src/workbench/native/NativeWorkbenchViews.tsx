import * as React from 'react';
import type { Client, WorkspaceFileScope } from '@xpert-ai/xpert-sdk';
import {
  File,
  Terminal,
} from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { WorkbenchTab } from '../WorkbenchTab';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import type { NativeTab, FileEditorHandle } from './useNativeWorkbench';
import { fileName } from './files/workspace-file-utils';
import { WorkspaceFileEditor } from './files/WorkspaceFileEditor';
import { NativeViewBoundary } from './NativeViewBoundary';
import {
  terminalRestrictionMessage,
  type TerminalRestriction,
} from './terminal/terminal-restriction';
const WorkbenchTerminal = React.lazy(
  () => import('./terminal/WorkbenchTerminal'),
);

export function NativeWorkbenchTabs({
  tabs,
  activeKey,
  dirty,
  onSelect,
  onClose,
}: {
  tabs: NativeTab[];
  activeKey: string | null;
  dirty: string[];
  onSelect: (key: string) => void;
  onClose: (key: string) => void;
}) {
  const { t } = useChatkitTranslation();
  return (
    <>
      {tabs.map((tab) => {
        const title =
          tab.kind === 'file'
            ? fileName(tab.file.filePath)
            : t('workbench.start.terminal');
        const Icon = tab.kind === 'terminal' ? Terminal : File;
        return (
          <WorkbenchTab
            key={tab.key}
            label={title}
            icon={<Icon size={16} />}
            selected={activeKey === tab.key}
            dirty={dirty.includes(tab.key)}
            id={tab.key}
            panelId={`${tab.key}-panel`}
            onSelect={() => onSelect(tab.key)}
            close={{
              label: t('workbench.files.close', { name: title }),
              onClick: () => onClose(tab.key),
            }}
          />
        );
      })}
    </>
  );
}
export function NativeWorkbenchContent({
  tabs,
  activeKey,
  visible,
  client,
  scope,
  conversationId,
  projectId,
  register,
  terminalUnavailable,
  onTerminalUnavailable,
}: {
  tabs: NativeTab[];
  activeKey: string | null;
  visible: boolean;
  client: Client;
  scope: WorkspaceFileScope | null;
  conversationId?: string | null;
  projectId?: string | null;
  register: (key: string, handle: FileEditorHandle | null) => void;
  terminalUnavailable?: TerminalRestriction | null;
  onTerminalUnavailable?: (reason: TerminalRestriction) => void;
}) {
  const { t } = useChatkitTranslation();
  return (
    <>
      {tabs.map((tab) => (
        <div
          key={tab.key}
          id={`${tab.key}-panel`}
          role="tabpanel"
          aria-labelledby={tab.key}
          hidden={tab.key !== activeKey}
          className="h-full min-h-0"
        >
          <NativeViewBoundary>
            <React.Suspense
              fallback={
                <p className="p-6 text-sm text-muted-foreground">
                  {t('workbench.loading')}
                </p>
              }
            >
              {tab.kind === 'terminal' && terminalUnavailable ? (
                <div role="status" className="space-y-2 p-6 text-sm">
                  <p className="font-medium">
                    {t('workbench.files.terminalUnavailable')}
                  </p>
                  <p className="text-muted-foreground">
                    {t(terminalRestrictionMessage[terminalUnavailable])}
                  </p>
                </div>
              ) : tab.kind === 'terminal' ? (
                <WorkbenchTerminal
                  client={client}
                  conversationId={conversationId}
                  projectId={projectId}
                  active={visible && tab.key === activeKey}
                  onUnavailable={onTerminalUnavailable}
                />
              ) : scope ? (
                <WorkspaceFileEditor
                  client={client}
                  scope={scope}
                  file={tab.file}
                  tabKey={tab.key}
                  register={register}
                />
              ) : null}
            </React.Suspense>
          </NativeViewBoundary>
        </div>
      ))}
    </>
  );
}
