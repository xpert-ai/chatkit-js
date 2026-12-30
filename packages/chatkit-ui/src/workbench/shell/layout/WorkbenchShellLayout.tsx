import type * as React from 'react';
import { SelectionProvider } from '../../selection';
import { WorkbenchContext, type WorkbenchContextValue } from '../../context';
import { NativeCloseDialog } from '../../native/NativeCloseDialog';
import type { useNativeWorkbench } from '../../native/useNativeWorkbench';
import { useWorkbenchResize } from '../../useWorkbenchResize';
import { WorkbenchFrame } from './WorkbenchFrame';
import type { useWorkbenchSurface } from './useWorkbenchSurface';

type EditorControls = {
  native: ReturnType<typeof useNativeWorkbench>;
  afterTabClose: (key: string) => void;
};
type WorkbenchShellLayoutProps = Pick<
  React.ComponentProps<typeof WorkbenchFrame>,
  | 'open'
  | 'mainChatInWorkbench'
  | 'chat'
  | 'closeWorkbench'
  | 'panel'
  | 'initialLoading'
  | 'notification'
  | 'setNotification'
  | 'keepPanelMounted'
> & {
  surface: ReturnType<typeof useWorkbenchSurface>;
  contextValue: WorkbenchContextValue;
  editor?: EditorControls;
};

export function WorkbenchShellLayout({
  surface,
  contextValue,
  editor,
  ...frame
}: WorkbenchShellLayoutProps) {
  const { rootRef, isNarrow, containerWidth, chatHost, layout } = surface;
  const resize = useWorkbenchResize({
    rootRef,
    isNarrow,
    open: frame.open,
    ...layout,
  });
  return (
    <SelectionProvider>
      <WorkbenchContext.Provider value={contextValue}>
        <WorkbenchFrame
          {...frame}
          {...layout}
          {...resize}
          rootRef={rootRef}
          isNarrow={isNarrow}
          containerWidth={containerWidth}
          chatHost={chatHost}
        >
          {editor && <EditorClose {...editor} />}
        </WorkbenchFrame>
      </WorkbenchContext.Provider>
    </SelectionProvider>
  );
}

function EditorClose({ native, afterTabClose }: EditorControls) {
  const key = native.pending;
  return (
    <NativeCloseDialog
      open={Boolean(key)}
      onCancel={() => native.setPending(null)}
      onDiscard={() => {
        if (!key) return;
        native.discard(key);
        afterTabClose(key);
      }}
      onSave={async () => {
        if (key && (await native.saveAndClose(key))) afterTabClose(key);
      }}
    />
  );
}
