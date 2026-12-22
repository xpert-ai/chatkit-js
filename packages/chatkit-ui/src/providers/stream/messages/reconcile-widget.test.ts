import { createResourceCardContent } from '@xpert-ai/chatkit-types';
import { describe, expect, it } from 'vitest';
import { reconcileWidget, widgetPart } from './reconcile-widget';
import type { ChatKitMessageContentPart, StateType } from '../types';

function card(id: string, name: string): ChatKitMessageContentPart {
  return {
    id,
    type: 'component',
    data: { type: 'Widget', widgets: [{ name }] },
  };
}
const left = card('a', 'first');
const right = card('b', 'second');
const text: ChatKitMessageContentPart = {
  type: 'text',
  text: 'Streamed after click',
};
const state: StateType = {
  messages: [
    { id: 'question', type: 'human', content: 'hello' },
    {
      id: 'answer',
      type: 'ai',
      content: [left, right, text],
      status: 'answering',
    },
  ],
};

describe('message-local Widget refresh', () => {
  it('keeps sibling widgets, streaming text and other message identities', () => {
    const next = card('a', 'submitted');
    const result = reconcileWidget(state, 'answer', 'a', next);
    expect(result.messages[0]).toBe(state.messages[0]);
    expect(result.messages[1].content).toEqual([next, right, text]);
    expect(widgetPart(result.messages[1], 'b')).toBe(right);
    expect(widgetPart(state.messages[1], 'a')).toBe(left);
    expect(result.messages[1].status).toBe('answering');
  });
  it('refreshes just the matching resource along with a handoff during streaming', () => {
    const resource = (id: string, title: string) => ({
      ...createResourceCardContent({
        resource: { namespace: 'platform', type: 'computer-handoff', id },
        title,
        open: {
          target: 'workbench.view',
          viewKey: 'ProComputer__pro-computer',
        },
      }),
    });
    const sibling = resource('b', 'sibling');
    const before: StateType = {
      messages: [
        {
          id: 'answer',
          type: 'ai',
          content: [left, resource('a', 'waiting'), sibling, text],
        },
      ],
    };
    const next = card('a', 'submitted');
    const updated = resource('a', 'received');
    const result = reconcileWidget(before, 'answer', 'a', next, {
      id: 'answer',
      type: 'ai',
      content: [next, updated, resource('b', 'old sibling')],
    });
    expect(result.messages[0].content).toEqual([
      next,
      { ...updated, messageId: 'answer' },
      sibling,
      text,
    ]);
  });
  it('rejects mismatched, missing or replaced targets', () => {
    expect(reconcileWidget(state, 'missing', 'a', left)).toBe(state);
    expect(reconcileWidget(state, 'answer', 'a', right)).toBe(state);
    expect(reconcileWidget(state, 'answer', 'a', text)).toBe(state);
    expect(reconcileWidget(state, 'question', 'a', left)).toBe(state);
  });
});
