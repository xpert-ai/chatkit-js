import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Client } from '@xpert-ai/xpert-sdk';
import {
  buildAssistantRenderTree,
  type AssistantMessageWithAgentRuns,
} from '../../lib/agent-run-render-tree';
import { appendMessageContent } from '../../lib/message';
import { collectExternalAssistantRuns } from './external-assistant-runs';
import {
  mergeTranscript,
  useAgentTranscript,
} from '../agent-runs/useAgentTranscript';
import { useAgentRunIndex } from '../agent-runs/useAgentRunIndex';

const call = {
  type: 'agent_call' as const,
  id: 'agent-call:child',
  runId: 'child',
  executionId: 'parent',
  sourceToolCallId: 'call',
  invocationKind: 'sub_agent' as const,
};
const run = {
  id: 'child',
  segments: [],
  info: {
    id: 'child',
    parentId: 'parent',
    status: 'success',
    invocationKind: 'sub_agent' as const,
    transcriptVersion: 3,
  },
};

describe('native agent call', () => {
  it('replaces the dispatch once, splits resumed text and requires no legacy segments', () => {
    const message: AssistantMessageWithAgentRuns = {
      id: 'm',
      executionId: 'parent',
      type: 'assistant',
      content: [],
      agentRuns: [run.info],
    };
    const text = {
      id: 't',
      type: 'text' as const,
      executionId: 'parent',
      text: 'one',
    };
    appendMessageContent(message, text);
    appendMessageContent(message, {
      id: 'call',
      type: 'component',
      executionId: 'parent',
      data: { category: 'Tool', status: 'running' },
    });
    appendMessageContent(message, call);
    appendMessageContent(message, call);
    appendMessageContent(message, { ...text, text: 'two' });
    expect(
      buildAssistantRenderTree(message).units.map((unit) => unit.type),
    ).toEqual(['entry', 'agent', 'entry']);
    expect(collectExternalAssistantRuns([message])).toMatchObject([
      { id: 'child', segments: [], anchorMessageId: 'm' },
    ]);
  });
  it('merges overlapping updates by revision without reordering earlier activities', () => {
    const map = new Map();
    const item = {
      id: 'first',
      seq: 1,
      firstSeq: 1,
      role: 'assistant' as const,
      content: [],
    };
    mergeTranscript(map, [
      item,
      { ...item, id: 'second', seq: 2, firstSeq: 2 },
    ]);
    const result = mergeTranscript(map, [{ ...item, seq: 3 }, item]);
    expect(result.map((i) => i.seq)).toEqual([3, 2]);
  });
  it('fetches the committed preview when the primary stream closes after its child', async () => {
    const client = new Client({ apiUrl: 'https://example.com/api/ai' });
    const page = { nextCursor: 1, hasMore: false };
    const lastActivity = {
      type: 'message',
      preview: 'result',
      createdAt: '2026-12-20T03:00:00Z',
    };
    const listAgentRuns = vi
      .fn()
      .mockResolvedValueOnce({ ...page, items: [run.info] })
      .mockResolvedValueOnce({
        ...page,
        items: [{ ...run.info, lastActivity }],
      });
    Object.assign(client.runs, { listAgentRuns });
    const hook = renderHook(
      ({ primaryRunning }) =>
        useAgentRunIndex({
          client,
          threadId: 't',
          source: [run],
          primaryRunning,
          active: true,
        }),
      { initialProps: { primaryRunning: true } },
    );
    await waitFor(() => expect(listAgentRuns).toHaveBeenCalledTimes(1));
    hook.rerender({ primaryRunning: false });
    await waitFor(() =>
      expect(hook.result.current[0]?.info.lastActivity?.preview).toBe('result'),
    );
    expect(listAgentRuns).toHaveBeenCalledTimes(2);
    hook.unmount();
  });
  it('reads again when the terminal run appears before its reply is committed', async () => {
    const client = new Client({ apiUrl: 'https://example.com/api/ai' });
    const page = { run: run.info, hasMore: false };
    const getTranscript = vi
      .fn()
      .mockResolvedValueOnce({ ...page, items: [], nextCursor: 0 })
      .mockResolvedValueOnce({
        ...page,
        items: [
          {
            id: 'final',
            seq: 2,
            firstSeq: 2,
            role: 'assistant',
            content: [{ type: 'text', text: 'late' }],
          },
        ],
        nextCursor: 2,
      });
    Object.assign(client.runs, { getTranscript });
    const hook = renderHook(() =>
      useAgentTranscript({
        client,
        threadId: 't',
        run,
        runs: [run],
        active: true,
      }),
    );
    await waitFor(
      () =>
        expect(hook.result.current.messages[0]?.content).toEqual([
          { type: 'text', text: 'late' },
        ]),
      { timeout: 3000 },
    );
    expect(getTranscript).toHaveBeenCalledTimes(2);
    hook.unmount();
  });
  it('continues from the acknowledged revision when the execution completes', async () => {
    const client = new Client({ apiUrl: 'https://example.com/api/ai' });
    const getTranscript = vi.fn(
      async (_thread: string, _id: string, { after }: { after: number }) => ({
        run: run.info,
        items: [
          {
            id: after ? 'reply' : 'task',
            role: after ? 'assistant' : 'user',
            seq: after + 1,
            firstSeq: after + 1,
            content: [{ type: 'text', text: after ? 'done' : 'task' }],
          },
        ],
        nextCursor: after + 1,
        hasMore: false,
      }),
    );
    Object.assign(client.runs, { getTranscript });
    const hook = renderHook(
      ({ status }) =>
        useAgentTranscript({
          client,
          threadId: 'thread',
          run: { ...run, info: { ...run.info, status } },
          runs: [run],
          active: true,
        }),
      { initialProps: { status: 'running' } },
    );
    await waitFor(() => expect(hook.result.current.messages).toHaveLength(1));
    hook.rerender({ status: 'success' });
    await waitFor(() => expect(hook.result.current.messages).toHaveLength(2));
    expect(getTranscript.mock.calls.map(([, , query]) => query.after)).toEqual([
      0, 1,
    ]);
    hook.unmount();
  });
  it('drains pages and clears the selected transcript on a thread change', async () => {
    const client = new Client({ apiUrl: 'https://example.com/api/ai' });
    const getTranscript = vi.fn(
      async (_t: string, _r: string, { after }: { after: number }) => ({
        run: run.info,
        items: [
          {
            id: 'item',
            seq: after + 1,
            firstSeq: 1,
            role: 'assistant',
            content: [{ type: 'text', text: after ? 'final' : 'start' }],
          },
        ],
        nextCursor: after + 1,
        hasMore: !after,
      }),
    );
    Object.assign(client.runs, { getTranscript });
    const hook = renderHook(
      ({ threadId }) =>
        useAgentTranscript({
          client,
          threadId,
          run,
          runs: [run],
          active: true,
        }),
      { initialProps: { threadId: 'one' } },
    );
    await waitFor(() =>
      expect(hook.result.current.messages[0]?.content).toEqual([
        { type: 'text', text: 'final' },
      ]),
    );
    expect(getTranscript).toHaveBeenCalledTimes(2);
    hook.rerender({ threadId: 'two' });
    expect(hook.result.current.messages).toEqual([]);
    hook.unmount();
  });
});
