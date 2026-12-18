import * as React from 'react';
import type { ChatKitQuoteReference } from '@xpert-ai/chatkit-types';
import { Check, X } from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { ASSISTANT_CONTEXT_SET_COMMAND } from '@xpert-ai/xpert-sdk';
import { useChatkitTranslation } from '../i18n/useChatkitTranslation';
import { field } from './client-command-payload';

type Selection = { title: string; reference: ChatKitQuoteReference };
type Active = { selection: Selection; owner: string };
const ActiveSelection = React.createContext<Active | undefined>(undefined);
const PublishSelection = React.createContext<React.Dispatch<
  React.SetStateAction<Active | undefined>
> | null>(null);

// A selection belongs to one shell and one visible frame. It never enters defaults,
// draft persistence, browser storage, side chats or an unrelated command's environment.
export function SelectionProvider({ children }: React.PropsWithChildren) {
  const [active, update] = React.useState<Active>();
  return (
    <PublishSelection.Provider value={update}>
      <ActiveSelection.Provider value={active}>
        {children}
      </ActiveSelection.Provider>
    </PublishSelection.Provider>
  );
}

// A compact, public-safe selector, not arbitrary prose, URLs, identity grants or a prompt.
// Labels are only for local display. The composer sends exactly the previewed quote.
export function parseSelection(payload: unknown): Selection | null {
  const context = field(payload, 'context');
  const reference = field(context, 'reference');
  const title = field(context, 'title');
  const text = field(reference, 'text');
  if (
    field(payload, 'env') !== undefined ||
    field(reference, 'type') !== 'quote' ||
    typeof title !== 'string' ||
    !title.trim() ||
    title.length > 360 ||
    /[\p{Cc}\p{Bidi_Control}\p{Zl}\p{Zp}]/u.test(title) ||
    typeof text !== 'string' ||
    text.length > 384 ||
    !/^[a-z][a-z0-9_.-]{0,47}(?: [A-Za-z][A-Za-z0-9_]{0,31}=[A-Za-z0-9_.-]{1,96}){1,8}$/.test(
      text,
    )
  )
    return null;
  const keys = text
    .split(' ')
    .slice(1)
    .map((part) => part.split('=')[0]);
  if (new Set(keys).size !== keys.length) return null;
  return { title: title.trim(), reference: { type: 'quote', text } };
}

export function useFrameSelection(
  instanceId: string,
  revision: number,
  visible: boolean,
) {
  const update = React.useContext(PublishSelection);
  const owner = JSON.stringify([instanceId, revision]);
  const [current, setCurrent] = React.useState<Active>();
  React.useLayoutEffect(() => {
    if (!visible || !update || !current || current.owner !== owner) return;
    update(current);
    return () => update((prev) => (prev === current ? undefined : prev));
  }, [visible, update, current, owner]);
  return React.useCallback(
    (command: string, payload: unknown, version: number | undefined) => {
      if (
        command !== ASSISTANT_CONTEXT_SET_COMMAND ||
        field(payload, 'key') !== 'workbench.selection'
      )
        return;
      if (!update || version !== revision)
        return { success: false, code: 'stale_context' };
      if (field(payload, 'clear') === true) {
        setCurrent(undefined);
        return { success: true, status: 'cleared' };
      }
      const selection = parseSelection(payload);
      setCurrent(selection ? { owner, selection } : undefined);
      return selection
        ? { success: true, status: 'updated' }
        : { success: false, code: 'bad_request' };
    },
    [owner, revision, update],
  );
}

export function useSelectionQuote(enabled: boolean, group = false) {
  const { t } = useChatkitTranslation();
  const active = React.useContext(ActiveSelection);
  const [dismissed, setDismissed] = React.useState<string>();
  if (!enabled || !active) return {};
  const { title, reference } = active.selection;
  const included = dismissed !== active.owner;
  return {
    reference: included ? reference : undefined,
    content: (
      <div
        className="mb-[var(--density-gap,0.5rem)] flex min-w-0 flex-wrap items-center gap-[var(--density-gap,0.5rem)] text-xs text-muted-foreground"
        data-slot="workbench-selection"
      >
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center justify-between gap-[var(--density-gap,0.5rem)] rounded-chat-item border border-border px-[var(--density-gap,0.5rem)] py-[calc(var(--density-gap,0.5rem)*0.65)] text-left hover:bg-accent hover:text-accent-foreground aria-pressed:bg-muted aria-pressed:text-foreground"
          title={title}
          aria-pressed={included}
          onClick={() => setDismissed(included ? active.owner : undefined)}
        >
          <span className="truncate">
            {t(
              included
                ? group
                  ? 'resourceCard.sharedSelection'
                  : 'resourceCard.selection'
                : 'resourceCard.omittedSelection',
            )}{' '}
            · {title}
          </span>
          {included ? (
            <X aria-hidden="true" className="size-3.5 shrink-0" />
          ) : (
            <Check aria-hidden="true" className="size-3.5 shrink-0" />
          )}
        </button>
        {included && (
          <details className="min-w-0 max-w-full">
            <summary className="cursor-pointer rounded-chat-item hover:text-foreground">
              {t('resourceCard.selectionPreview')}
            </summary>
            <span className="block break-words [overflow-wrap:anywhere]">
              {title}
            </span>
            <code className="block [overflow-wrap:anywhere]">
              {reference.text}
            </code>
          </details>
        )}
      </div>
    ),
  };
}
