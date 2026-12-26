import type { ComponentProps, CSSProperties, ReactNode, Ref } from 'react';
import { cn } from '../../lib/utils';
import { UploadDroppedFiles } from './upload-dropped-files';
import type { FloatingChatMode } from '../../workbench/floating-chat/context';

type ChatLayoutProps = ComponentProps<typeof UploadDroppedFiles> & {
  viewportRef?: Ref<HTMLDivElement>;
  taskSummaryDocked?: boolean;
  overlay?: ReactNode;
  conversationKind?: 'group';
  presentation?: FloatingChatMode;
  scrollable?: boolean;
};

/** One chat viewport for both conversation transports; credentials stay in their adapters. */
export function ChatLayout({
  viewportRef,
  taskSummaryDocked,
  overlay,
  conversationKind,
  presentation,
  scrollable = true,
  className,
  children,
  ...dropProps
}: ChatLayoutProps) {
  return (
    <div
      className="relative flex h-full w-full min-w-0 bg-background"
      data-chatkit-layout=""
      data-task-summary-layout={taskSummaryDocked ? 'docked' : 'popover'}
      data-conversation-kind={conversationKind}
      data-chat-presentation={presentation}
    >
      <UploadDroppedFiles
        {...dropProps}
        ref={viewportRef}
        data-chatkit-root=""
        className={cn(
          'relative flex h-full w-full min-w-0 flex-1 flex-col overflow-x-hidden bg-background shadow-sm transition-[box-shadow] duration-150',
          className,
          scrollable ? 'overflow-y-auto' : 'overflow-hidden',
        )}
      >
        {children}
      </UploadDroppedFiles>
      {overlay}
    </div>
  );
}

export function ChatComposerDock({
  initial = false,
  style,
  children,
}: {
  initial?: boolean;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const maxWidth = style?.maxWidth;
  const responsiveStyle =
    maxWidth === undefined
      ? style
      : {
          ...style,
          maxWidth: `min(${typeof maxWidth === 'number' ? `${maxWidth}px` : maxWidth}, calc(100% - var(--chatkit-composer-inline-gap, 2rem)))`,
        };

  return (
    <div
      data-slot="chatkit-chat-composer"
      data-position={initial ? 'centered' : 'bottom'}
      className={cn(
        'pointer-events-none z-10 mx-auto w-full max-w-2xl shrink-0 px-4 pb-4 pt-2 [&>:not([data-slot=composer-input-shell])]:pointer-events-auto',
        !initial && 'sticky bottom-0',
      )}
      style={responsiveStyle}
    >
      {children}
    </div>
  );
}
