import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ChatGroupSnapshot } from '@xpert-ai/xpert-sdk';
import type { ParentMessengerOptions } from '../../hooks/useParentMessenger';
import { groupMessageText, useGroupQuotes } from './useGroupQuotes';
import { insertMention, validMentions } from './group-mentions';

const bridge = vi.hoisted(() => ({ current: {} as ParentMessengerOptions }));
vi.mock('../../hooks/useParentMessenger', () => ({
  useParentMessenger: (opts: ParentMessengerOptions) => {
    bridge.current = opts;
  },
}));
vi.mock('../../i18n/useChatkitTranslation', () => ({
  useChatkitTranslation: () => ({ t: (key: string) => key }),
}));

const person = {
  kind: 'assistant',
  id: 'a',
  subjectId: 'assistant',
  name: '阿语 · 质量专员',
  role: 'member',
  active: true,
} as const;
const group: ChatGroupSnapshot = {
  id: 'room',
  viewerParticipantId: 'owner',
  title: 'Team',
  threadId: 'thread',
  xpertId: 'assistant',
  revision: 1,
  hasMore: false,
  runs: [],
  messages: [],
  members: [person],
};
const append = (text: string) =>
  act(() =>
    bridge.current.onSetComposerValue?.({
      appendReferences: true,
      references: [{ type: 'quote', text }],
    }),
  );
const mount = () => {
  const changed = vi.fn();
  const hook = renderHook(
    ({ room, busy }) =>
      useGroupQuotes(
        room,
        () => busy,
        () => {},
        changed,
      ),
    { initialProps: { room: group, busy: false } },
  );
  return { ...hook, changed };
};
describe('Workbench quotes in the public group composer', () => {
  it('preserves typed Unicode and exact mention spans, deduplicates and clears', () => {
    const { result, changed } = mount();
    const mention = insertMention('📚 核对', [], person);
    append('Stock\nbatch=7');
    append('Stock\nbatch=7');
    const text = groupMessageText(mention.text, result.current.items);
    expect(text).toBe(mention.text + '\n\n> Stock\n> batch=7');
    expect(validMentions(text, mention.mentions, [person])).toEqual(
      mention.mentions,
    );
    expect(changed).toHaveBeenCalledTimes(1);
    act(() => result.current.clear());
    expect(result.current.items).toEqual([]);
  });
  it('blocks stale audience and busy updates, and rejects mentions or hidden commands from a View', () => {
    const { result, rerender } = mount();
    expect(() => append('x @spoof')).toThrow();
    expect(() =>
      bridge.current.onSetComposerValue?.({ text: 'replace draft' }),
    ).toThrow();
    append('review');
    rerender({ room: group, busy: true });
    expect(() => append('later')).toThrow();
    rerender({ room: { ...group, members: [] }, busy: false });
    expect(result.current.stale).toBe(true);
    expect(() => append('new')).toThrow();
    act(() => result.current.clear());
    expect(result.current.stale).toBe(false);
  });
});
