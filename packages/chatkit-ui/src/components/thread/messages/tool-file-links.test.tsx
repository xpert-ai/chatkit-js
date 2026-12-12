import * as React from 'react';
import { Blob as NodeBlob } from 'node:buffer';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TMessageContentFileActivity } from '@xpert-ai/chatkit-types';
import { createToolComponent, render } from './ai.test-fixture';
import { ToolComponentGroup } from './tool-component-group';
import {
  WorkbenchContext,
  disabledWorkbenchContext,
} from '../../../workbench/context';
import { ThemeProvider } from '../../../providers/Theme';
import { getToolFileChanges } from './tool-group/rows/tool-file-activity';

const api = vi.hoisted(() => ({ downloadArtifact: vi.fn() }));
vi.mock('../../../providers/Stream', async () => ({
  default: (await import('react')).createContext({
    conversationId: 'conversation',
    client: { workbench: api },
  }),
}));
const path = 'sops/feature-pr-manual-20261211/stages/verification.md';
const call = createToolComponent('write', {
  title: 'Create file',
  tool: 'sandbox_write_file',
  input: { file_path: path },
  presentation: {
    version: 1,
    activity: { kind: 'file', action: 'write' },
    target: 'stages/verification.md',
  },
});
function receipt(id = 'write', version = 'v1'): TMessageContentFileActivity {
  return {
    id: `receipt-${id}`,
    type: 'file_activity',
    data: {
      version: 1,
      receiptId: `receipt-${id}`,
      toolCallId: id,
      kind: 'changes',
      updatedAt: '2026-12-11T00:00:00Z',
      coverage: 'bounded',
      fileChanges: [
        {
          id: `change-${id}`,
          workspacePath: path,
          title: path,
          operation: 'modified',
          coverage: 'observed',
          before: { sha256: 'a'.repeat(64), size: 4 },
          after: { sha256: 'b'.repeat(64), size: 8 },
          resource: {
            type: 'file_change',
            first: { artifactId: id, artifactVersionId: version },
            last: { artifactId: id, artifactVersionId: version },
          },
        },
      ],
    },
  };
}
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  api.downloadArtifact.mockReset().mockImplementation(
    async (_conversation, ref) =>
      new NodeBlob([
        JSON.stringify({
          schema: 'xpert.file-change.v1',
          workspacePath: path,
          before: { sha256: 'a'.repeat(64), size: 4, text: 'old\n' },
          after: {
            sha256: 'b'.repeat(64),
            size: 8,
            text:
              ref.artifactVersionId === 'v2' ? 'old\nextra\n' : 'new\nextra\n',
          },
        }),
      ]),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe('tool file links and per-call changes', () => {
  it('shows the basename, exposes the full path on focus, and opens Workbench independently of details', async () => {
    const openSummaryResource = vi.fn(() => true);
    render(
      <WorkbenchContext.Provider
        value={{
          ...disabledWorkbenchContext,
          enabled: true,
          openSummaryResource,
        }}
      >
        <ToolComponentGroup items={[call]} hasFollowingItem={false} />
      </WorkbenchContext.Provider>,
    );
    const link = screen.getByRole('link', { name: 'verification.md' });
    expect(link.closest('button[aria-expanded]')).toBeNull();
    fireEvent.focus(link);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(path);
    fireEvent.click(link);
    expect(openSummaryResource).toHaveBeenCalledWith(
      { type: 'workspace_file', workspacePath: path },
      {
        conversationId: 'conversation',
        title: 'verification.md',
        mimeType: undefined,
      },
    );
    const disclosure = screen.getByRole('button', {
      name: /Create file.*Completed/,
    });
    expect(disclosure).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(disclosure);
    expect(
      screen.getByRole('region', { name: 'Tool call details' }),
    ).toBeVisible();
    expect(api.downloadArtifact).not.toHaveBeenCalled();
  });

  it('updates the open tooltip when the theme changes', async () => {
    const ui = (dark: boolean) => (
      <ThemeProvider
        theme={{
          colorScheme: dark ? 'dark' : 'light',
          radius: dark ? 'sharp' : 'round',
          density: dark ? 'compact' : 'spacious',
        }}
      >
        <ToolComponentGroup items={[call]} hasFollowingItem={false} />
      </ThemeProvider>
    );
    const { rerender } = render(ui(false));
    fireEvent.focus(screen.getByRole('link'));
    const tooltip = (await screen.findByRole('tooltip')).closest(
      '[data-slot="tooltip-content"]',
    );
    if (!tooltip) throw new Error('Expected the tooltip portal');
    const before = tooltip.getAttribute('style');
    rerender(ui(true));
    expect(tooltip.getAttribute('style')).not.toBe(before);
    expect(tooltip.getAttribute('style')).toContain('--chat-panel-radius: 0');
  });

  it('uses receipt paths and immutable versions for each edit of the same file', async () => {
    const second = { ...call, id: 'edit' };
    const receipts = [receipt(), receipt('edit', 'v2')];
    render(
      <ToolComponentGroup
        items={[call, second]}
        fileActivity={receipts}
        hasFollowingItem={false}
      />,
    );
    await waitFor(() => expect(api.downloadArtifact).toHaveBeenCalledTimes(2));
    const rows = screen
      .getAllByRole('link')
      .map(
        (link) => link.closest('[data-slot="tool-call-row"]') as HTMLElement,
      );
    await waitFor(() => expect(within(rows[0]).getByText('+2')).toBeVisible());
    expect(within(rows[0]).getByText('−1')).toBeVisible();
    expect(within(rows[1]).getByText('+1')).toBeVisible();
    expect(within(rows[1]).getByText('−0')).toBeVisible();
  });

  it('deduplicates replay and excludes another execution with the same tool call id', () => {
    const scoped = { ...call, executionId: 'run' };
    const own = { ...receipt(), executionId: 'run' };
    const other = { ...receipt('write', 'wrong'), executionId: 'other' };
    const changes = getToolFileChanges(scoped, [own, own, other]);
    expect(changes).toHaveLength(1);
    expect(changes[0].resource?.last.artifactVersionId).toBe('v1');
  });

  it('leaves unavailable diffs blank and does not load collapsed groups', async () => {
    api.downloadArtifact.mockRejectedValue(new Error('not available'));
    render(
      <ToolComponentGroup
        items={[call]}
        fileActivity={[receipt()]}
        hasFollowingItem
      />,
    );
    expect(api.downloadArtifact).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Write files/ }));
    await waitFor(() => expect(api.downloadArtifact).toHaveBeenCalledOnce());
    expect(
      screen.queryByLabelText('Text line changes'),
    ).not.toBeInTheDocument();
  });

  it.each(['list', 'search'] as const)(
    'keeps %s targets as plain text',
    (action) => {
      const item = createToolComponent('other', {
        title: 'Find files',
        presentation: {
          version: 1,
          activity: { kind: 'file', action },
          target: '**/*.md',
        },
      });
      render(<ToolComponentGroup items={[item]} hasFollowingItem={false} />);
      expect(screen.queryByRole('link')).not.toBeInTheDocument();
      expect(screen.getByText('**/*.md')).toBeVisible();
    },
  );

  it('does not turn withheld input or a path outside the workspace into an openable file', () => {
    const item = createToolComponent('read', {
      tool: 'sandbox_read_file',
      input: { file_path: 'private.txt' },
      presentation: {
        version: 1,
        activity: { kind: 'file', action: 'read' },
        target: '../outside.txt',
        input: { state: 'not-public', truncated: false },
      },
    });
    render(<ToolComponentGroup items={[item]} hasFollowingItem={false} />);
    expect(screen.getByRole('link', { name: 'outside.txt' })).toBeDisabled();
    expect(screen.queryByText('private.txt')).not.toBeInTheDocument();
  });
});
