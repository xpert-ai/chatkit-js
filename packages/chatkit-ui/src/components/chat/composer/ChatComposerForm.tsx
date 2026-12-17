import {
  ComposerMenu,
  type ComposerMenuProps,
} from '../../composer/ComposerMenu';
import {
  ComposerContextRail,
  type ComposerContextProps,
} from './ComposerContextRail';
import type { ComponentProps, ReactNode } from 'react';
import { ChatComposerEditor } from './ChatComposerEditor';
import { ChatComposerFormFrame } from './ComposerSurface';
import { SendButton, type SendButtonProps } from '../../composer/SendButton';
import { useSendTransition } from '../messages/SendTransition';

export type ChatComposerFormProps = Omit<
  ComponentProps<typeof ChatComposerFormFrame>,
  'children' | 'actions'
> & {
  floating?: { expanded: boolean; files?: ReactNode; shortcuts?: ReactNode };
  menu?: ComposerMenuProps;
  context?: ComposerContextProps;
  editor: ComponentProps<typeof ChatComposerEditor>;
  leadingActions?: ReactNode;
  trailingActions?: ReactNode;
  beforeEditor?: ReactNode;
  send: SendButtonProps;
};

/** The existing Chat composer, with conversation-specific actions and input handlers. */
export function ChatComposerForm({
  editor,
  floating,
  menu,
  context,
  leadingActions,
  trailingActions,
  beforeEditor,
  send,
  ...form
}: ChatComposerFormProps) {
  const transition = useSendTransition();
  return (
    <ChatComposerFormFrame
      {...form}
      formRef={transition?.composerRef ?? form.formRef}
      onFocusEditor={editor.disabled ? undefined : editor.focus}
      footer={context ? <ComposerContextRail {...context} /> : form.footer}
      actions={
        <div
          data-slot="composer-action-bar"
          className="pointer-events-none absolute inset-x-3 bottom-2 flex min-h-10 items-center justify-between gap-2"
        >
          <div
            data-slot="composer-leading-actions"
            className="pointer-events-none flex min-w-0 flex-1 items-center gap-1.5"
          >
            {menu && (
              <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
                <ComposerMenu {...menu} />
              </div>
            )}
            {floating?.expanded && floating.shortcuts}
            {leadingActions}
          </div>
          <div
            data-slot="composer-send-actions"
            className="pointer-events-auto flex shrink-0 items-center gap-1"
          >
            <div data-slot="composer-trailing-actions" className="contents">
              {trailingActions}
            </div>
            <SendButton {...send} />
          </div>
        </div>
      }
    >
      {beforeEditor && (
        <div data-slot="composer-before-editor">{beforeEditor}</div>
      )}
      <ChatComposerEditor {...editor} floating={floating} />
    </ChatComposerFormFrame>
  );
}
