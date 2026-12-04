import { describe, expect, it } from 'vitest';

import {
  interruptActiveAgentRunOnMessages,
  interruptRunningAgentRuns,
  upsertAgentRunOnMessages,
} from './stream-agent-runs';
import type { AgentRunInfo } from './agent-runs';

describe('agent lifecycle across message segments', () => {
  type TestMessage = {
    type: string;
    content: string;
    executionId?: string;
    status?: string;
    agentRuns?: AgentRunInfo[];
  };

  it.each(['success', 'fail'])(
    'settles every existing child card as %s without changing content or a newer reply',
    (status) => {
      let state: { messages: TestMessage[] } = {
        messages: [
          {
            type: 'ai',
            content: 'first segment',
            executionId: 'parent',
            status: 'streaming',
            agentRuns: [
              { id: 'child', status: 'running', title: 'Writer' },
              { id: 'other', status: 'running' },
            ],
          },
          {
            type: 'ai',
            content: 'second segment',
            agentRuns: [{ id: 'child', status: 'running' }],
          },
          {
            type: 'ai',
            content: 'newer reply',
            agentRuns: [{ id: 'newer', status: 'running' }],
          },
        ],
      };
      const original = state;
      const before = structuredClone(original);
      const endedRun = {
        id: 'child',
        status,
        elapsedTime: 1234,
        ...(status === 'fail' ? { error: 'Provider unavailable' } : {}),
      };

      upsertAgentRunOnMessages<TestMessage, typeof state>(
        (update) => {
          state = typeof update === 'function' ? update(state) : update;
        },
        endedRun,
        (messages) => messages.length - 1,
        (run) => ({ type: 'ai', content: '', agentRuns: [run] }),
      );

      expect(state.messages.map((message) => message.content)).toEqual(
        before.messages.map((message) => message.content),
      );
      expect(state.messages[0]).toMatchObject({
        executionId: 'parent',
        status: 'streaming',
      });
      expect(state.messages[0].agentRuns?.[0]).toMatchObject({
        ...endedRun,
        title: 'Writer',
      });
      expect(state.messages[1].agentRuns?.[0]).toMatchObject(endedRun);
      expect(state.messages[0].agentRuns?.[1]).toBe(
        original.messages[0].agentRuns?.[1],
      );
      expect(state.messages[2]).toBe(original.messages[2]);
      expect(original).toEqual(before);
      expect(state).not.toBe(original);
    },
  );

  it('does not duplicate cards or lose metadata when an end event is repeated', () => {
    let state: { messages: TestMessage[] } = {
      messages: [
        {
          type: 'ai',
          content: 'answer',
          agentRuns: [{ id: 'child', status: 'running', title: 'Writer' }],
        },
      ],
    };
    const endedRun: AgentRunInfo = {
      id: 'child',
      status: 'success',
      elapsedTime: 1234,
    };
    const update = () =>
      upsertAgentRunOnMessages<TestMessage, typeof state>(
        (updater) => {
          state = typeof updater === 'function' ? updater(state) : updater;
        },
        endedRun,
        () => 0,
        (run) => ({ type: 'ai', content: '', agentRuns: [run] }),
      );

    update();
    const firstResult = structuredClone(state);
    update();

    expect(state).toEqual(firstResult);
    expect(state.messages[0].agentRuns).toEqual([
      { ...endedRun, title: 'Writer' },
    ]);
  });

  it('adds a new execution to the latest assistant without altering earlier cards or the trailing user message', () => {
    let state: { messages: TestMessage[] } = {
      messages: [
        {
          type: 'ai',
          content: 'old answer',
          agentRuns: [{ id: 'old', status: 'success' }],
        },
        { type: 'ai', content: 'current answer' },
        { type: 'human', content: 'follow up' },
      ],
    };
    const original = state;
    const before = structuredClone(original);
    const newRun: AgentRunInfo = { id: 'new', status: 'running' };

    upsertAgentRunOnMessages<TestMessage, typeof state>(
      (update) => {
        state = typeof update === 'function' ? update(state) : update;
      },
      newRun,
      () => 1,
      (run) => ({ type: 'ai', content: '', agentRuns: [run] }),
    );

    expect(state.messages).toHaveLength(3);
    expect(state.messages[0]).toBe(original.messages[0]);
    expect(state.messages[1]).toEqual({
      ...original.messages[1],
      agentRuns: [newRun],
    });
    expect(state.messages[2]).toBe(original.messages[2]);
    expect(original).toEqual(before);
  });

  it.each([undefined, [], [{ type: 'human', content: 'question' }]])(
    'creates a placeholder when there is no assistant message (%j)',
    (messages) => {
      let state: { messages?: TestMessage[] } = { messages };
      const original = state;
      const before = structuredClone(original);
      const run: AgentRunInfo = { id: 'child', status: 'running' };

      upsertAgentRunOnMessages<TestMessage, typeof state>(
        (update) => {
          state = typeof update === 'function' ? update(state) : update;
        },
        run,
        () => -1,
        (incoming) => ({ type: 'ai', content: '', agentRuns: [incoming] }),
      );

      expect(state.messages).toEqual([
        ...(messages ?? []),
        { type: 'ai', content: '', agentRuns: [run] },
      ]);
      expect(original).toEqual(before);
    },
  );
});

describe('interruptRunningAgentRuns', () => {
  it('interrupts running agents and freezes their elapsed time', () => {
    const interruptedAt = Date.parse('2026-07-21T08:05:06.000Z');

    expect(
      interruptRunningAgentRuns(
        [
          {
            id: 'running-agent',
            status: 'running',
            createdAt: '2026-07-21T08:05:00.000Z',
          },
          {
            id: 'completed-agent',
            status: 'success',
            elapsedTime: 2_000,
          },
        ],
        interruptedAt,
      ),
    ).toEqual([
      {
        id: 'running-agent',
        status: 'interrupted',
        createdAt: '2026-07-21T08:05:00.000Z',
        endedAt: '2026-07-21T08:05:06.000Z',
        updatedAt: '2026-07-21T08:05:06.000Z',
        elapsedTime: 6_000,
      },
      {
        id: 'completed-agent',
        status: 'success',
        elapsedTime: 2_000,
      },
    ]);
  });
});

describe('interruptActiveAgentRunOnMessages', () => {
  it('does not modify historical messages when stop is idle', () => {
    const messages = [
      {
        type: 'ai',
        executionId: 'historical-run',
        status: 'success',
        agentRuns: [{ id: 'completed-agent', status: 'success' }],
      },
    ];

    const nextMessages = interruptActiveAgentRunOnMessages(messages, {
      activeRunId: 'historical-run',
      hasActiveRun: false,
    });

    expect(nextMessages).toBe(messages);
    expect(nextMessages).toEqual([
      {
        type: 'ai',
        executionId: 'historical-run',
        status: 'success',
        agentRuns: [{ id: 'completed-agent', status: 'success' }],
      },
    ]);
  });

  it('interrupts the assistant message containing a running agent run', () => {
    const interruptedAt = Date.parse('2026-07-21T08:05:06.000Z');
    const messages = [
      {
        type: 'ai',
        executionId: 'active-run',
        status: 'streaming',
        agentRuns: [
          {
            id: 'running-agent',
            status: 'running',
            createdAt: '2026-07-21T08:05:00.000Z',
          },
        ],
      },
      {
        type: 'ai',
        executionId: 'newer-history',
        status: 'success',
      },
    ];

    expect(
      interruptActiveAgentRunOnMessages(messages, {
        activeRunId: null,
        hasActiveRun: true,
        interruptedAt,
      }),
    ).toEqual([
      {
        type: 'ai',
        executionId: 'active-run',
        status: 'aborted',
        agentRuns: [
          {
            id: 'running-agent',
            status: 'interrupted',
            createdAt: '2026-07-21T08:05:00.000Z',
            endedAt: '2026-07-21T08:05:06.000Z',
            updatedAt: '2026-07-21T08:05:06.000Z',
            elapsedTime: 6_000,
          },
        ],
      },
      {
        type: 'ai',
        executionId: 'newer-history',
        status: 'success',
      },
    ]);
  });

  it('interrupts the assistant message matching the active run id', () => {
    const messages = [
      {
        type: 'ai',
        executionId: 'active-run',
        status: 'streaming',
      },
      {
        type: 'human',
        executionId: 'active-run',
        status: 'queued',
      },
      {
        type: 'ai',
        executionId: 'newer-history',
        status: 'success',
      },
    ];

    expect(
      interruptActiveAgentRunOnMessages(messages, {
        activeRunId: 'active-run',
        hasActiveRun: true,
      }),
    ).toEqual([
      {
        type: 'ai',
        executionId: 'active-run',
        status: 'aborted',
        agentRuns: undefined,
      },
      {
        type: 'human',
        executionId: 'active-run',
        status: 'queued',
      },
      {
        type: 'ai',
        executionId: 'newer-history',
        status: 'success',
      },
    ]);
  });
});
