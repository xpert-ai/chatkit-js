import { describe, expect, it } from 'vitest';
import { createResourceCardContent } from '@xpert-ai/chatkit-types';
import {
  buildAssistantRenderTree,
  type AssistantMessageWithAgentRuns,
} from '../../lib/agent-run-render-tree';
import {
  collectExternalAssistantRuns,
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
