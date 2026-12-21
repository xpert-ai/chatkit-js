import { describe, it, expect } from 'vitest';
import { parseWidgetInteraction, widgetWake } from './inline-widget';

describe('message widget interaction', () => {
  const call = {
    id: 'tool',
    name: 'widget_interaction',
    args: { widgetId: 'card', messageId: 'reply' },
  };
  const widget = parseWidgetInteraction(call);
  if (!widget) throw new Error('Expected a valid widget interaction');
  const wait = {
    ...widget,
    threadId: 'thread',
    executionId: 'run',
  };
  it('leaves ordinary questions and unbound widgets alone', () => {
    expect(
      parseWidgetInteraction({ ...call, name: 'request_user_input' }),
    ).toBeNull();
    expect(parseWidgetInteraction({ ...call, args: {} })).toBeNull();
  });
  it('cannot wake a different reply, thread or card', () => {
    expect(widgetWake(wait, 'other', 'reply', 'card')).toBeNull();
    expect(widgetWake(wait, 'thread', 'other', 'card')).toBeNull();
    expect(widgetWake(wait, 'thread', 'reply', 'other')).toBeNull();
    expect(widgetWake(null, 'thread', 'reply', 'card')).toBeNull();
  });
  it('only wakes the server-bound tool without submitting an answer or a human message', () => {
    expect(widgetWake(wait, 'thread', 'reply', 'card')).toEqual({
      input: {},
      executionId: 'run',
      command: {
        resume: {
          toolMessages: [
            {
              name: 'widget_interaction',
              tool_call_id: 'tool',
              content: JSON.stringify({ widgetId: 'card' }),
            },
          ],
        },
      },
    });
  });
});
