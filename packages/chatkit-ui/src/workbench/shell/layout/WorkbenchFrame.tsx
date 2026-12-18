import * as React from 'react';
import { FocusScope } from '@radix-ui/react-focus-scope';
import { createPortal } from 'react-dom';
import { WorkbenchLoadingIndicator } from './WorkbenchLoadingIndicator';
import { WorkbenchNotifications } from './WorkbenchNotifications';
import { useChatkitTranslation } from '../../../i18n/useChatkitTranslation';
import { cn } from '../../../lib/utils';
import type { useWorkbenchLayout } from '../../useWorkbenchLayout';
import type { useWorkbenchPanelHost } from '../../useWorkbenchPanelHost';
import type { useWorkbenchResize } from '../../useWorkbenchResize';
import { WorkbenchDivider } from '../../WorkbenchDivider';

export const WORKBENCH_NARROW_BREAKPOINT = 960;

type WorkbenchFrameProps = Pick<
  ReturnType<typeof useWorkbenchLayout>,
  | 'workbenchSide'
  | 'expanded'
  | 'resolvedPanelWidth'
  | 'setPanelWidth'
  | 'setExpanded'
  | 'swapSides'
> &
  Pick<ReturnType<typeof useWorkbenchResize>, 'resizing' | 'startResize'> & {
    rootRef: React.RefObject<HTMLDivElement | null>;
    isNarrow: boolean;
    containerWidth: number;
    open: boolean;
    mainChatInWorkbench: boolean;
    chatHost: ReturnType<typeof useWorkbenchPanelHost>;
    chat: React.ReactNode;
    panel: React.ReactNode;
    closeWorkbench: () => void;
    keepPanelMounted?: boolean;
    initialLoading?: boolean;
    notification?: { level: 'success' | 'error'; message: string } | null;
    setNotification?: (value: null) => void;
    children?: React.ReactNode;
  };

/** One connected panel for both the desktop split and the narrow drawer. */
export function WorkbenchFrame({
  rootRef,
  isNarrow,
  containerWidth,
  workbenchSide,
  open,
  expanded,
  resolvedPanelWidth,
  setPanelWidth,
  setExpanded,
  swapSides,
  resizing,
  startResize,
  mainChatInWorkbench,
  chatHost,
  chat,
  panel,
  closeWorkbench,
  keepPanelMounted = false,
  initialLoading = false,
  notification,
  setNotification,
  children,
}: WorkbenchFrameProps) {
  const { t } = useChatkitTranslation();
  const drawer = isNarrow && open;
  const panelRef = React.useRef<HTMLElement>(null);
  const descriptionId = React.useId();
  const returnFocus = React.useRef<HTMLElement | null>(null);
  React.useLayoutEffect(() => {
    if (!drawer) {
      if (!open) returnFocus.current?.focus({ preventScroll: true });
      returnFocus.current = null;
      return;
    }
    const surface = panelRef.current;
    if (!surface) return;
    const previous = surface.ownerDocument.activeElement;
    // Leave focus inside an already active View (including its iframe).
    if (surface.contains(previous)) return;
    if (previous instanceof HTMLElement) returnFocus.current = previous;
    surface.focus({ preventScroll: true });
  }, [drawer, open]);
  return (
    <div
      ref={rootRef}
      className={cn(
        'relative flex h-full min-h-0 w-full overflow-hidden bg-background',
        !isNarrow && workbenchSide === 'left' && 'flex-row-reverse',
      )}
      data-workbench-side={workbenchSide}
      data-chatkit-workbench-root=""
      aria-busy={initialLoading}
      onKeyDown={(event) => {
        if (
          drawer &&
          event.key === 'Escape' &&
          !event.defaultPrevented &&
          event.target instanceof Element &&
          !event.target.closest('.chatkit-floating-chat-layer') &&
          panelRef.current?.contains(event.target)
        ) {
          event.preventDefault();
          closeWorkbench();
        }
      }}
    >
      <WorkbenchLoadingIndicator pending={initialLoading} />
      <WorkbenchNotifications
        notification={notification}
        onClear={() => setNotification?.(null)}
      />
      {resizing && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[100] cursor-col-resize select-none"
        />
      )}
      <div
        ref={mainChatInWorkbench ? undefined : chatHost.attach}
        hidden={mainChatInWorkbench}
        inert={drawer}
        className={cn('flex min-w-0 flex-1', mainChatInWorkbench && 'hidden')}
      >
        {!chatHost.container && chat}
      </div>

      {open && !isNarrow && !expanded && (
        <WorkbenchDivider
          containerWidth={containerWidth}
          panelWidth={resolvedPanelWidth}
          workbenchSide={workbenchSide}
          resizing={resizing}
          onResizeStart={startResize}
          onPanelWidthChange={setPanelWidth}
          onExpand={() => setExpanded(true)}
          onSwap={swapSides}
        />
      )}
      {drawer && (
        <div
          aria-hidden="true"
          data-workbench-backdrop=""
          className="absolute inset-0 z-50 bg-foreground/20 motion-safe:animate-in motion-safe:fade-in-0"
          onClick={closeWorkbench}
        />
      )}
      {/* Moving a portal container between parents reloads every descendant
          iframe, even when React preserves the elements and their keys. */}
      {(open || keepPanelMounted) && (
        <FocusScope
          asChild
          loop={drawer}
          trapped={drawer}
          onMountAutoFocus={(event) => event.preventDefault()}
          onUnmountAutoFocus={(event) => event.preventDefault()}
        >
          <aside
            ref={panelRef}
            role={drawer ? 'dialog' : undefined}
            aria-modal={drawer || undefined}
            aria-label={t('workbench.title')}
            aria-describedby={drawer ? descriptionId : undefined}
            hidden={!open}
            className={cn(
              'h-full min-h-0 bg-background',
              !open && 'hidden',
              drawer
                ? 'absolute z-50 flex flex-col text-foreground motion-safe:transition-transform motion-safe:starting:translate-x-full'
                : expanded
                  ? 'min-w-0 flex-1'
                  : 'shrink-0',
              drawer &&
                (expanded
                  ? 'inset-0 w-full max-w-none sm:max-w-none'
                  : 'inset-y-0 right-0 w-[min(92vw,720px)] max-w-full border-l shadow-lg'),
            )}
            style={
              drawer || expanded ? undefined : { width: resolvedPanelWidth }
            }
          >
            {drawer && (
              <span id={descriptionId} className="sr-only">
                {t('workbench.description')}
              </span>
            )}
            {panel}
          </aside>
        </FocusScope>
      )}
      {chatHost.container && createPortal(chat, chatHost.container)}
      {children}
    </div>
  );
}
