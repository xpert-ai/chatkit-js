import {
  ChatMessageEventTypeEnum,
  ChatMessageTypeEnum,
} from '@xpert-ai/chatkit-types';
import { describe, expect, it, vi } from 'vitest';
import type React from 'react';
import { createLangGraphEventState } from '../../langGraphEventMapper';
import { insertInputMessages } from '../activity/input-messages';
import type { ChatKitAIMessage, StateType } from '../types';
import { applyStreamEvent } from './apply-stream-event';

const local: ChatKitAIMessage = {
  id: 'client-input',
  type: 'human',
  content: '你好',
  submittedInput: '你好',
  fileAssets: [{ id: 'uploaded-file' }],
};
const persisted: ChatKitAIMessage = {
  id: 'saved-input',
  type: 'human',
  content: '你好',
};
const reply: ChatKitAIMessage = {
  id: 'reply',
  type: 'ai',
  parentId: persisted.id,
  content: '你好！',
};

function fixture(messages: ChatKitAIMessage[], preserve = false) {
  let state: StateType = { messages };
  const streamState = createLangGraphEventState();
  const setValues: React.Dispatch<React.SetStateAction<StateType>> = (
    update,
  ) => {
    state = typeof update === 'function' ? update(state) : update;
  };
  const emit = (event: ChatMessageEventTypeEnum, data: unknown) =>
    applyStreamEvent(
      {
        event: 'message',
        data: JSON.stringify({ type: ChatMessageTypeEnum.EVENT, event, data }),
      },
      setValues,
      vi.fn(),
      vi.fn(),
      [],
      streamState,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      preserve ? [local] : undefined,
    );
  return {
    messages: () => state.messages,
    acknowledge: () =>
      emit(ChatMessageEventTypeEnum.ON_CONVERSATION_START, {
        id: 'conversation',
        userMessage: {
          id: persisted.id,
          clientMessageId: local.id,
          updatedAt: '2026-12-11T10:00:00Z',
        },
      }),
    syncInput: () =>
      setValues((previous) => ({
        ...previous,
        messages: insertInputMessages(previous.messages, [persisted]),
      })),
    complete: () =>
      emit(ChatMessageEventTypeEnum.ON_CONVERSATION_END, {
        messages: [
          { ...persisted, role: 'human' },
          { ...reply, role: 'ai' },
        ],
      }),
  };
}

describe('input acknowledgement and concurrent history delivery', () => {
  it.each(['history-first', 'acknowledgement-first'])(
    'shows one input when delivery is %s',
    (order) => {
      const f = fixture([local, reply]);
      if (order === 'history-first') {
        f.syncInput();
        expect(f.messages().filter((m) => m.type === 'human')).toHaveLength(2);
        f.acknowledge();
      } else {
        f.acknowledge();
        f.syncInput();
      }
      expect(f.messages().map((m) => m.id)).toEqual(['saved-input', 'reply']);
      expect(f.messages()[0]).toMatchObject({
        submittedInput: '你好',
        fileAssets: local.fileAssets,
        updatedAt: '2026-12-11T10:00:00Z',
      });
      f.acknowledge();
      f.syncInput();
      expect(f.messages().map((m) => m.id)).toEqual(['saved-input', 'reply']);
    },
  );

  it('does not remove a second genuine input with identical text', () => {
    const repeated = { ...local, id: 'second-client-input' };
    const f = fixture([local, persisted, reply, repeated]);
    f.acknowledge();
    expect(f.messages().map((m) => m.id)).toEqual([
      'saved-input',
      'reply',
      'second-client-input',
    ]);
  });

  it('does not reinsert an acknowledged optimistic input after a server snapshot', () => {
    const f = fixture([local, reply], true);
    f.acknowledge();
    f.complete();
    f.complete();
    expect(f.messages().map((m) => m.id)).toEqual(['saved-input', 'reply']);
  });

  it('handles an acknowledgement after the optimistic row has been replaced by history', () => {
    const f = fixture([persisted, reply]);
    f.acknowledge();
    expect(f.messages().map((m) => m.id)).toEqual(['saved-input', 'reply']);
  });

  it('does not create a message from an acknowledgement alone', () => {
    const f = fixture([]);
    f.acknowledge();
    expect(f.messages()).toEqual([]);
  });
});
