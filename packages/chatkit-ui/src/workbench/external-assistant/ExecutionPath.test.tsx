import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../providers/Theme';
import { getAgentRunTitle } from '../../lib/agent-run-render-tree';
import { mergeAgentRunInfo, normalizeAgentRunInfo } from '../../lib/agent-runs';
import { executionPath } from './ExecutionPath';
import { ExternalAssistantView } from './ExternalAssistantView';
import type { ExternalAssistantRun } from './external-assistant-runs';

function parse(value: unknown) {
  const info = normalizeAgentRunInfo(value);
  if (!info) throw new Error('Invalid execution fixture');
  return info;
}

function run(
  id: string,
  parentId?: string,
  taskTitle?: string,
): ExternalAssistantRun {
  return {
    id,
    segments: [],
    liveIndex: true,
    info: {
      id,
      parentId,
      taskTitle,
      title: 'Reviewer',
      invocationKind: 'sub_agent',
      status: 'success',
      transcriptVersion: 1,
    },
  };
}

it('preserves explicit public labels through partial updates without exposing instructions or duplicating worker titles', () => {
  const info = parse({
    id: '1',
    title: 'Call',
    xpertName: 'Expert',
    metadata: {
      invocationKind: 'external_assistant',
      taskTitle: '  Check   bond ',
    },
    parentRunId: 'a',
    rootRunId: 'b',
    anchorMessageId: 'm',
  });
  const updated = mergeAgentRunInfo(
    info,
    parse({ id: '1', status: 'success' }),
  );
  expect(updated).toMatchObject({
    parentRunId: 'a',
    rootRunId: 'b',
    anchorMessageId: 'm',
  });
  expect(getAgentRunTitle(updated)).toBe('Expert · Check bond');
  for (const taskTitle of [
    'Job',
    '  ',
    'secret\nline',
    'x'.repeat(121),
    null,
  ]) {
    expect(
      getAgentRunTitle(
        parse({
          id: 'd',
          title: 'Job',
          taskTitle,
          inputs: { input: 'private' },
        }),
      ),
    ).toBe('Job');
  }
});

it('opens the direct parent, any ancestor, the list and the original call using only the run index', () => {
  const root = run('root', 'primary', 'Outline');
  const parent = run('middle', 'root', 'Forms');
  const child = run('a', 'graph', 'Bond');
  const peer = run('b', 'graph', 'Period');
  for (const item of [child, peer])
    Object.assign(item.info, {
      parentRunId: parent.id,
      rootRunId: root.id,
      anchorMessageId: 'original',
    });
  const other = run('c', 'graph', 'Another message');
  other.info.anchorMessageId = 'later';
  const runs = [root, parent, peer, child, other];
  const onSelect = vi.fn(),
    onShowMessage = vi.fn();
  render(
    <ExternalAssistantView
      runs={runs}
      selectedId={child.id}
      onSelect={onSelect}
      onShowMessage={onShowMessage}
      messages={[]}
      onLoadMore={vi.fn()}
    />,
    { wrapper: ThemeProvider },
  );
  expect(screen.getByText('Reviewer · Bond')).toBeInTheDocument();
  expect(screen.getByText('1 / 2')).toBeInTheDocument();
  for (const [name, id] of [
    ['Next run', 'b'],
    ['Back to parent run', 'middle'],
    ['Reviewer · Outline', 'root'],
    ['Back to executions', null],
  ] as const) {
    fireEvent.click(screen.getByRole('button', { name }));
    expect(onSelect).toHaveBeenLastCalledWith(id);
  }
  fireEvent.click(screen.getByRole('button', { name: 'Main chat' }));
  expect(onShowMessage).toHaveBeenCalledWith('original', 'root');
});
it('does not connect unrelated roots or loop on malformed older histories', () => {
  const a = run('a'),
    b = run('b');
  expect(executionPath(a, [a, b]).siblings).toEqual([]);
  a.info.parentId = 'b';
  b.info.parentId = 'a';
  expect(executionPath(a, [a, b]).ancestors).toEqual([]);
});

it('restores list and transcript positions separately and forgets them across threads', () => {
  const runs = [run('one'), run('two')];
  const view = (selectedId: string | null, threadId = 't') => (
    <ExternalAssistantView
      threadId={threadId}
      runs={runs}
      selectedId={selectedId}
      onSelect={vi.fn()}
      messages={[]}
      onLoadMore={vi.fn()}
    />
  );
  const { container, rerender } = render(view(null), {
    wrapper: ThemeProvider,
  });
  const pane = container.querySelector<HTMLElement>('.overflow-y-auto');
  if (!pane) throw new Error('Missing scroll pane');
  Object.defineProperty(pane, 'scrollHeight', { value: 2000 });
  Object.defineProperty(pane, 'clientHeight', { value: 200 });
  fireEvent.scroll(pane, { target: { scrollTop: 420 } });
  rerender(view('one'));
  fireEvent.scroll(pane, { target: { scrollTop: 215 } });
  rerender(view('two'));
  rerender(view('one'));
  expect(pane.scrollTop).toBe(215);
  rerender(view(null));
  expect(pane.scrollTop).toBe(420);
  rerender(view(null, 'other'));
  expect(pane.scrollTop).toBe(0);
});
