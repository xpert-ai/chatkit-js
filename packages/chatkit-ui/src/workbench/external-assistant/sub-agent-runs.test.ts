import { describe, expect, it } from 'vitest';
import { createResourceCardContent } from '@xpert-ai/chatkit-types';
import {
  buildAssistantRenderTree,
  type AssistantMessageWithAgentRuns,
} from '../../lib/agent-run-render-tree';
import {
  collectExternalAssistantRuns,
  hideExternalAssistantContent,
  toExternalAssistantMessages,
} from './external-assistant-runs';

const info = {
  id: 'worker',
  title: 'Reviewer',
  parentId: 'parent',
  invocationKind: 'sub_agent' as const,
  sourceToolCallId: 'dispatch',
  inputs: { input: 'Review', context: 'private history' },
};
const message: AssistantMessageWithAgentRuns = {
  id: 'first',
  type: 'assistant',
  status: 'success',
  executionId: 'parent',
  agentRuns: [{ ...info, status: 'running' }],
  reasoning: [
    { type: 'reasoning', text: 'private reasoning', executionId: 'worker' },
  ],
  content: [
    { type: 'text', text: 'Parent reply', executionId: 'parent' },
    {
      type: 'text',
      text: 'First update',
      executionId: 'worker',
      parentExecutionId: 'parent',
    },
  ],
};

describe('sub-agent execution transcript', () => {
  it('anchors one group in the first message and removes split fragments from the parent chat', () => {
    const next: AssistantMessageWithAgentRuns = {
      ...message,
      id: 'next',
      agentRuns: [{ ...info, status: 'success' }],
      content: [
        {
          type: 'text',
          text: 'Second update',
          executionId: 'worker',
          parentExecutionId: 'parent',
        },
        { type: 'text', text: 'Parent continuation', executionId: 'parent' },
      ],
    };
    const runs = collectExternalAssistantRuns([message, next]);
    expect(runs[0].anchorMessageId).toBe('first');
    const firstIds = runs
      .filter((run) =>
        run.segments.some((segment) => segment.message.id === 'first'),
      )
      .map((run) => run.id);
    const nextIds = runs
      .filter((run) =>
        run.segments.some((segment) => segment.message.id === 'next'),
      )
      .map((run) => run.id);
    expect(
      hideExternalAssistantContent(message, runs, firstIds).content,
    ).toEqual([{ type: 'text', text: 'Parent reply', executionId: 'parent' }]);
    expect(hideExternalAssistantContent(next, runs, nextIds).content).toEqual([
      { type: 'text', text: 'Parent continuation', executionId: 'parent' },
    ]);
  });

  it('keeps a sub-agent dispatch boundary so the parent timeline can replace it inline', () => {
    const dispatch = {
      type: 'component' as const,
      id: 'dispatch',
      executionId: 'parent',
      data: { category: 'Tool', status: 'success' },
    };
    const failed = {
      ...dispatch,
      id: 'dispatch-failed',
      data: { category: 'Tool', status: 'error', error: 'rejected' },
    };
    const value = { ...message, content: [dispatch, failed] };
    const runs = collectExternalAssistantRuns([value]);
    const ids = runs.map((run) => run.id);
    const sanitized = hideExternalAssistantContent(value, runs, ids);
    expect(sanitized.content).toEqual([dispatch, failed]);
    expect(sanitized.agentRuns).toHaveLength(1);
    const tree = buildAssistantRenderTree(sanitized);
    expect(tree.units[0]).toMatchObject({
      type: 'agent',
      node: { id: 'worker', firstOrder: 0 },
    });
  });

  it('projects only permitted background items and does not duplicate live segments', () => {
    const [run] = collectExternalAssistantRuns([message]);
    run.info = {
      ...run.info,
      worker: {
        context: 'fork',
        returnMode: 'async',
        notification: 'received',
        items: [
          { kind: 'tool', id: 'check', status: 'succeeded', name: 'Inspect' },
          { kind: 'message', id: 'result', text: '**Approved**' },
        ],
      },
    };
    const transcript = toExternalAssistantMessages(run);
    expect(transcript).toHaveLength(2);
    expect(transcript[1].content).toMatchObject([
      {
        id: 'check',
        type: 'component',
        data: { category: 'Tool', status: 'success' },
      },
      { type: 'text', text: '**Approved**' },
    ]);
    expect(JSON.stringify(transcript)).not.toMatch(
      /private|Parent reply|First update/,
    );
  });
  it('combines partial and replayed segments once and preserves a confirmed end', () => {
    const next: AssistantMessageWithAgentRuns = {
      ...message,
      id: 'next',
      agentRuns: [{ id: 'worker', parentId: 'parent', status: 'success' }],
      content: [
        {
          type: 'text',
          text: '**Result**',
          executionId: 'worker',
          parentExecutionId: 'parent',
        },
      ],
    };
    const runs = collectExternalAssistantRuns([message, next, message]);
    expect(runs).toHaveLength(1);
    expect(runs[0].info).toMatchObject({ ...info, status: 'success' });
    const transcript = toExternalAssistantMessages(runs[0]);
    expect(transcript.map((item) => item.id)).toEqual([
      'worker:input',
      'worker:first',
      'worker:next',
    ]);
    expect(transcript[0].content).toBe('Review');
    expect(transcript[1].content).toMatchObject([{ text: 'First update' }]);
    expect(transcript[2].content).toMatchObject([{ text: '**Result**' }]);
    expect(JSON.stringify(transcript)).not.toMatch(/private|Parent reply/);
  });

  it('does not infer child success from a sealed parent or make branch copies live', () => {
    const pending = { ...message, agentRuns: [{ ...info, status: 'pending' }] };
    expect(buildAssistantRenderTree(pending).units).toContainEqual(
      expect.objectContaining({
        type: 'agent',
        node: expect.objectContaining({
          info: expect.objectContaining({ status: 'pending' }),
        }),
      }),
    );
    expect(
      collectExternalAssistantRuns([{ ...message, historical: true }]),
    ).toEqual([]);
    expect(
      collectExternalAssistantRuns([
        { ...message, agentRuns: [{ ...info, invocationKind: undefined }] },
      ]),
    ).toEqual([]);
  });

  it('retains only authorized card and file references from the selected child', () => {
    const card = createResourceCardContent({
      resource: { namespace: 'review', type: 'result', id: 'output' },
      title: 'Review report',
      open: { target: 'workbench.view', viewKey: 'review' },
    });
    const file = {
      id: 'receipt',
      type: 'file_activity' as const,
      executionId: 'worker',
      messageId: 'first',
      data: {
        version: 1 as const,
        receiptId: 'receipt',
        toolCallId: 'write',
        kind: 'delivery' as const,
        status: 'success' as const,
        outputs: [],
        updatedAt: '2026-12-13T10:00:00Z',
      },
    };
    const mine = { ...card, executionId: 'worker', messageId: 'first' };
    const [run] = collectExternalAssistantRuns([
      {
        ...message,
        content: [
          { ...card, executionId: 'another' },
          mine,
          file,
          { ...file, executionId: 'parent' },
        ],
      },
    ]);
    expect(toExternalAssistantMessages(run).at(-1)?.content).toEqual([
      mine,
      file,
    ]);
  });
});
