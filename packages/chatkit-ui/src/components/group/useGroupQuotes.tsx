import { useRef, useState } from 'react';
import type { ChatGroupSnapshot } from '@xpert-ai/xpert-sdk';
import { X } from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { useSelectionQuote } from '../../workbench/selection';
import { useParentMessenger } from '../../hooks/useParentMessenger';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import { Button } from '../ui/button';
import { hasUnboundMention } from './group-mentions';

// Only explicit, visible quotes cross from a Workbench into a public message.
// Keep the editable text first so the user's UTF-16 mention offsets stay valid.
export function groupMessageText(text: string, quotes: string[]) {
  return [
    text,
    ...quotes.map((quote) => '> ' + quote.replaceAll('\n', '\n> ')),
  ].join('\n\n');
}

export function useGroupSelection(
  text: string,
  quotes: string[],
  recipients: string[],
  members: ChatGroupSnapshot['members'],
  side: boolean,
) {
  const selection = useSelectionQuote(
    !side &&
      !quotes.length &&
      recipients.length > 0 &&
      recipients.every((id) =>
        members.some((m) => m.id === id && m.active && m.kind === 'assistant'),
      ),
    true,
  );
  return {
    ...selection,
    publicText: groupMessageText(
      text,
      selection.reference ? [selection.reference.text] : quotes,
    ),
  };
}

export function useGroupQuotes(
  group: ChatGroupSnapshot | null | undefined,
  busy: () => boolean,
  focus: () => void,
  changed: () => void,
) {
  const { t } = useChatkitTranslation();
  const scope =
    group &&
    JSON.stringify([
      group.id,
      group.viewerParticipantId,
      group.members
        .filter((m) => m.active)
        .map((m) => m.id)
        .sort(),
    ]);
  const [value, setValue] = useState<{
    scope?: string | null;
    quotes: string[];
  }>({ quotes: [] });
  const latest = useRef(value);
  const stale = value.quotes.length > 0 && value.scope !== scope;
  const replace = (quotes: string[]) => {
    latest.current = { scope, quotes };
    setValue(latest.current);
    changed();
  };
  useParentMessenger({
    onFocusComposer: focus,
    onSetComposerValue: (payload) => {
      if (!payload) return;
      if (
        !scope ||
        busy() ||
        stale ||
        !payload.appendReferences ||
        !payload.references?.length ||
        Object.keys(payload).some(
          (k) => k !== 'appendReferences' && k !== 'references',
        )
      )
        throw new Error('Unsupported group draft update');
      const quotes = new Set(
        latest.current.scope === scope ? latest.current.quotes : [],
      );
      for (const item of payload.references) {
        if (
          item.type !== 'quote' ||
          typeof item.text !== 'string' ||
          !item.text.trim() ||
          item.text.length > 2048 ||
          hasUnboundMention(item.text, []) ||
          /[\u0000-\u0008\u000b-\u001f\u202a-\u202e\u2066-\u2069]/.test(
            item.text,
          )
        )
          throw new Error('Invalid public quote');
        quotes.add(item.text.trim());
      }
      if (quotes.size > 5) throw new Error('Too many public quotes');
      if (
        quotes.size !== latest.current.quotes.length ||
        latest.current.scope !== scope
      )
        replace([...quotes]);
    },
  });
  return {
    items: value.quotes,
    stale,
    clear: () => replace([]),
    content: value.quotes.length > 0 && (
      <div className="mb-2 space-y-1" data-slot="group-quotes">
        <p
          role="status"
          className={
            stale ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'
          }
        >
          {t(stale ? 'group.quoteMembersChanged' : 'group.quotePublic')}
        </p>
        {value.quotes.map((quote, index) => (
          <div
            key={quote}
            className="flex items-center gap-1 rounded-chat-item border bg-muted px-2 py-1 text-xs text-foreground"
          >
            <span className="max-h-24 min-w-0 flex-1 overflow-auto whitespace-pre-wrap break-words">
              {quote}
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-label={t('group.removeQuote')}
              disabled={busy()}
              onClick={() =>
                replace(stale ? [] : value.quotes.filter((_, i) => i !== index))
              }
            >
              <X className="size-4" />
            </Button>
          </div>
        ))}
      </div>
    ),
  };
}
