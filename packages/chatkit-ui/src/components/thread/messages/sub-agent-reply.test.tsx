import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { normalizeAgentRunInfo } from '../../../lib/agent-runs';
import type { ExternalAssistantRun } from '../../../workbench/external-assistant/external-assistant-runs';
import { indexRunLinks } from '../../../workbench/agent-runs/useWorkbenchAgentRuns';
import {
  WorkbenchContext,
  disabledWorkbenchContext,
} from '../../../workbench/context';
import { createToolComponent, render } from './ai.test-fixture';
import { AssistantMessage } from './ai';

function worker(
  id: string,
  continuationExecutionId?: string,
  returnMode = 'async',
): ExternalAssistantRun {
  const info = normalizeAgentRunInfo({
    id,
    parentId: 'dispatch',
    invocationKind: 'sub_agent',
    title: 'Researcher',
    status: 'success',
    transcriptVersion: 2,
    worker: { context: 'task', returnMode, continuationExecutionId },
  });
  if (!info) throw Error('Expected a worker');
  return { id, info, segments: [], anchorMessageId: 'original' };
}
const answer = {
  id: 'new-message',
  executionId: 'new-turn',
  type: 'assistant' as const,
  content: [{ type: 'text' as const, text: 'Done.' }],
  status: 'success',
};
describe('asynchronous sub-agent reply source', () => {
  it('matches concurrent workers by the consumer execution and preserves the original anchors', () => {
    const a = worker('a', 'other-turn');
    const b = worker('b', 'new-turn');
    const messages = [
      { ...answer, id: 'original', executionId: 'dispatch' },
      { ...answer, id: 'copy', historical: true },
      answer,
      { ...answer, id: 'later' },
      { ...answer, id: 'other', executionId: 'other-turn' },
    ];
    const links = indexRunLinks(messages, [a, b]);
    expect([...links.continuationSources]).toEqual([
      ['new-message', b],
      ['other', a],
    ]);
    expect([...links.externalAssistantAnchorRunIds]).toEqual([
      ['original', ['a', 'b']],
    ]);
    expect(links.externalAssistantMessageRunIds.size).toBe(0);
  });
  it('ignores missing links, synchronous waits and unrelated turns even when text matches', () => {
    expect(
      indexRunLinks(
        [answer],
        [worker('a'), worker('b', 'new-turn', 'sync'), worker('c', 'dispatch')],
      ).continuationSources.size,
    ).toBe(0);
  });
  it.each([true, false])(
    'opens the original detail directly and leaves the answer unchanged (more steps: %s)',
    (withTool) => {
      const source = worker('worker', 'new-turn');
      const open = vi.fn();
      const message = withTool
        ? {
            ...answer,
            content: [
              createToolComponent('tool', { status: 'success' }),
              ...answer.content,
            ],
          }
        : answer;
      const links = indexRunLinks([message], [source]);
      render(
        <WorkbenchContext.Provider
          value={{
            ...disabledWorkbenchContext,
            externalAssistantsEnabled: true,
            externalAssistantRuns: [source],
            openExternalAssistant: open,
            ...links,
          }}
        >
          <AssistantMessage
            message={message}
            messages={[message]}
            collapseProcess
            showStreamingIndicator={false}
          />
        </WorkbenchContext.Provider>,
      );
      const button = screen.getByRole('button', {
        name: /Received a reply from Researcher|workbench.externalAssistants.replyFrom/,
      });
      expect(button).toBeVisible();
      expect(
        button.compareDocumentPosition(screen.getByText('Done.')) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      fireEvent.click(button);
      expect(open).toHaveBeenCalledExactlyOnceWith('worker');
      const toggle = document.querySelector(
        'button[aria-controls][aria-expanded]',
      );
      if (withTool) {
        expect(toggle).toHaveAttribute('aria-expanded', 'false');
        if (toggle) fireEvent.click(toggle);
        expect(button).toBeVisible();
      } else expect(toggle).toBeNull();
      expect(document.querySelectorAll('[data-sub-agent-reply]')).toHaveLength(
        1,
      );
      expect(document.querySelector('[data-invocation-kind]')).toBeNull();
    },
  );
});
