import * as React from 'react';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type {
  TMessageContentComponent,
  ToolOutputImageAttachment,
} from '@xpert-ai/chatkit-types';
import { createToolComponent, render } from './ai.test-fixture';
import { ToolComponentGroup } from './tool-component-group';
import { ParentMessengerContext } from '../../../providers/ParentMessenger';
import { ThemeProvider } from '../../../providers/Theme';
import { parseToolCallPresentation } from '../../../lib/tool-call-presentation';
import { BubbleToolResults, hasBubbleToolResult } from './bubble-tool-results';

const image: ToolOutputImageAttachment = {
  type: 'image',
  artifactId: 'artifact',
  artifactVersionId: 'version',
  sha256: 'a'.repeat(64),
  mimeType: 'image/png',
  source: 'sandbox',
  modelDetail: 'low',
  title: 'chart.png',
  width: 64,
  height: 64,
};
const call = createToolComponent('call-image', {
  title: 'View image',
  tool: 'view_image',
  toolPresentation: 'redacted',
  output: 'Image read',
  presentation: {
    version: 1,
    activity: { kind: 'image', action: 'view' },
    images: [image],
  },
});
type Parent = NonNullable<
  React.ComponentProps<typeof ParentMessengerContext.Provider>['value']
>;
function messenger(sendCommand: Parent['sendCommand']): Parent {
  const unregister = () => () => undefined;
  return {
    isParentAvailable: true,
    sendCommand,
    updateComposer: vi.fn(),
    focusComposer: vi.fn(),
    sendEvent: vi.fn(),
    registerOnSetOptions: unregister,
    registerOnSetPetEnabled: unregister,
    registerOnSetComposerValue: unregister,
    registerOnSetRuntimeCapabilities: unregister,
    registerOnFocusComposer: unregister,
  };
}

describe('image activity timeline', () => {
  it('shows authorized screenshot messages in bubble mode without exposing legacy private images', async () => {
    const send = vi
      .fn()
      .mockResolvedValue({ previewUrl: 'https://assets.example/chart.png' });
    expect(hasBubbleToolResult(call)).toBe(true);
    expect(
      hasBubbleToolResult(
        createToolComponent('private', { artifact: { attachments: [image] } }),
      ),
    ).toBe(false);
    render(
      <ParentMessengerContext.Provider value={messenger(send)}>
        <BubbleToolResults
          items={[call, structuredClone(call)]}
          messageStatus="success"
        />
      </ParentMessengerContext.Provider>,
    );
    expect(await screen.findByRole('img')).toBeVisible();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('keeps non-compact group screenshots collapsed until opened and caches the mounted preview across toggles', async () => {
    const send = vi
      .fn()
      .mockResolvedValue({ previewUrl: 'https://assets.example/chart.png' });
    const host = messenger(send);
    const view = (status: 'running' | 'success') => (
      <ParentMessengerContext.Provider value={host}>
        <ToolComponentGroup
          items={[
            createToolComponent('capture', {
              title: 'Capture desktop',
              status,
              presentation: { version: 1, images: [image] },
            }),
          ]}
          hasFollowingItem={false}
          isThreadRunning
        />
      </ParentMessengerContext.Provider>
    );
    const { rerender } = render(view('running'));
    const group = screen.getByRole('button', { name: /Tool calls.*1 call/ });
    fireEvent.click(group);
    rerender(view('success'));
    expect(group).toHaveAttribute('aria-expanded', 'false');
    expect(group).toHaveTextContent(/1 image/);
    expect(send).not.toHaveBeenCalled();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();

    fireEvent.click(group);
    const thumbnail = await screen.findByRole('button', {
      name: 'Open chart.png',
    });
    const captureRow = screen
      .getByRole('button', { name: /^Capture desktop Completed/ })
      .closest('li');
    expect(captureRow).not.toBeNull();
    expect(captureRow).toContainElement(thumbnail);
    expect(send).toHaveBeenCalledTimes(1);

    fireEvent.click(group);
    expect(screen.getByRole('img', { hidden: true })).not.toBeVisible();

    fireEvent.click(group);
    expect(screen.getByRole('img')).toBeVisible();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('attaches screenshots inline to the producing row in mixed tool groups', async () => {
    const send = vi
      .fn()
      .mockResolvedValue({ previewUrl: 'https://assets.example/chart.png' });
    render(
      <ParentMessengerContext.Provider value={messenger(send)}>
        <ToolComponentGroup
          items={[
            createToolComponent('capture', {
              title: 'Capture desktop',
              status: 'success',
              output: 'Captured desktop',
              presentation: { version: 1, images: [image] },
            }),
            createToolComponent('browser', {
              title: 'Shared browser',
              status: 'running',
            }),
          ]}
          hasFollowingItem={false}
          isThreadRunning
        />
      </ParentMessengerContext.Provider>,
    );
    const thumbnail = await screen.findByRole('button', {
      name: 'Open chart.png',
    });
    expect(screen.getAllByTestId('tool-output-attachments')).toHaveLength(1);
    expect(thumbnail.closest('[data-tool-timeline]')).not.toBeNull();

    const captureButton = screen.getByRole('button', {
      name: /^Capture desktop Completed/,
    });
    const browserRow = screen
      .getByRole('button', { name: /^Shared browser Running/ })
      .closest('li');
    expect(captureButton.closest('li')).toContainElement(thumbnail);
    expect(browserRow).not.toContainElement(thumbnail);

    fireEvent.click(captureButton);
    expect(screen.getByText('Captured desktop')).toBeVisible();
    expect(screen.queryByText('Parameters and result')).not.toBeInTheDocument();

    const group = screen.getByRole('button', { name: /Tool calls.*2 calls/ });
    fireEvent.click(group);
    expect(screen.getByRole('img', { hidden: true })).not.toBeVisible();
  });

  it('keeps a non-compact tool group expanded after retrying an inline preview', async () => {
    const send = vi
      .fn()
      .mockRejectedValueOnce(new Error('Forbidden'))
      .mockResolvedValue({ previewUrl: 'https://assets.example/chart.png' });
    const host = messenger(send);
    const items = [
      createToolComponent('capture', {
        title: 'Capture desktop',
        status: 'success',
        presentation: { version: 1, images: [image] },
      }),
    ];
    const view = (hasFollowingItem: boolean) => (
      <ParentMessengerContext.Provider value={host}>
        <ToolComponentGroup
          items={items}
          hasFollowingItem={hasFollowingItem}
          isThreadRunning={!hasFollowingItem}
        />
      </ParentMessengerContext.Provider>
    );
    const { rerender } = render(view(false));
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    rerender(view(true));
    expect(
      screen.getByRole('button', { name: /Tool calls.*1 call/ }),
    ).toHaveAttribute('aria-expanded', 'true');
    expect(
      await screen.findByRole('button', { name: 'Open chart.png' }),
    ).toBeVisible();
  });

  it('keeps a non-compact tool group expanded when opening an inline preview', async () => {
    const send = vi
      .fn()
      .mockResolvedValue({ previewUrl: 'https://assets.example/chart.png' });
    const host = messenger(send);
    const items = [
      createToolComponent('capture', {
        title: 'Capture desktop',
        status: 'success',
        presentation: { version: 1, images: [image] },
      }),
    ];
    const view = (hasFollowingItem: boolean) => (
      <ParentMessengerContext.Provider value={host}>
        <ToolComponentGroup
          items={items}
          hasFollowingItem={hasFollowingItem}
          isThreadRunning={!hasFollowingItem}
        />
      </ParentMessengerContext.Provider>
    );
    const { rerender } = render(view(false));
    const thumbnail = await screen.findByRole('button', {
      name: 'Open chart.png',
    });
    fireEvent.click(thumbnail);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeVisible();

    rerender(view(true));
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(
      screen.getByRole('button', { name: /Tool calls.*1 call/ }),
    ).toHaveAttribute('aria-expanded', 'true');
    expect(thumbnail).toBeVisible();
    await waitFor(() => expect(thumbnail).toHaveFocus());
  });

  it('resets inline image preload state after leaving and re-entering non-compact mode collapsed', async () => {
    const send = vi
      .fn()
      .mockResolvedValue({ previewUrl: 'https://assets.example/chart.png' });
    const host = messenger(send);
    const secondRunning = createToolComponent('call-image-2', {
      title: 'View image',
      status: 'running',
      presentation: {
        version: 1,
        activity: { kind: 'image', action: 'view' },
      },
    });
    const secondDone = createToolComponent('call-image-2', {
      title: 'View image',
      status: 'success',
      presentation: {
        version: 1,
        activity: { kind: 'image', action: 'view' },
        images: [image],
      },
    });
    const browserStep = createToolComponent('browser', {
      title: 'Shared browser',
      status: 'running',
    });
    const view = (
      items: TMessageContentComponent[],
      hasFollowingItem: boolean,
    ) => (
      <ParentMessengerContext.Provider value={host}>
        <ToolComponentGroup
          items={items}
          hasFollowingItem={hasFollowingItem}
          isThreadRunning
        />
      </ParentMessengerContext.Provider>
    );
    const { rerender } = render(view([call, secondRunning], false));
    await screen.findByRole('button', { name: 'Open chart.png' });
    expect(send).toHaveBeenCalledTimes(1);

    rerender(view([call, secondDone], false));
    await waitFor(() => expect(send).toHaveBeenCalledTimes(3));

    rerender(view([call, secondDone, browserStep], true));
    expect(
      screen.getByRole('button', { name: /3 calls.*1 image/ }),
    ).toHaveAttribute('aria-expanded', 'false');
    expect(send).toHaveBeenCalledTimes(3);
  });

  it('shows a saved screenshot immediately in history and keeps parameters secondary', async () => {
    const send = vi
      .fn()
      .mockResolvedValue({ previewUrl: 'https://assets.example/chart.png' });
    render(
      <ParentMessengerContext.Provider value={messenger(send)}>
        <ToolComponentGroup items={[call, call]} hasFollowingItem />
      </ParentMessengerContext.Provider>,
    );
    expect(
      screen.getByRole('button', { name: 'Viewed 1 image' }),
    ).toHaveAttribute('aria-expanded', 'false');
    const thumbnail = await screen.findByRole('button', {
      name: 'Open chart.png',
    });
    expect(screen.getByRole('img')).toHaveAttribute(
      'src',
      'https://assets.example/chart.png',
    );
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][1].toolCallId).toBe('call-image');
    expect(thumbnail.closest('[data-tool-timeline]')).toBeNull();
    expect(thumbnail.closest('[data-tool-image-message]')).not.toBeNull();
    expect(screen.queryByText('Parameters and result')).not.toBeInTheDocument();
    fireEvent.click(thumbnail);
    const dialog = screen.getByRole('dialog', { name: 'chart.png' });
    expect(within(dialog).getByRole('img')).toBeVisible();
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Close image preview' }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(thumbnail).toHaveFocus());
  });

  it('preserves a user-collapsed call when streaming replaces its image descriptors', async () => {
    const send = vi
      .fn()
      .mockResolvedValue({ previewUrl: 'https://assets.example/chart.png' });
    const host = messenger(send);
    const view = (item: TMessageContentComponent) => (
      <ParentMessengerContext.Provider value={host}>
        <ToolComponentGroup items={[item]} hasFollowingItem={false} />
      </ParentMessengerContext.Provider>
    );
    const { rerender } = render(view(call));
    await screen.findByRole('button', { name: 'Open chart.png' });
    fireEvent.click(screen.getByRole('button', { name: 'Viewed 1 image' }));
    fireEvent.click(
      screen.getByRole('button', { name: /^View image Completed/ }),
    );
    expect(
      screen.getByText('Parameters and result').closest('details'),
    ).not.toHaveAttribute('open');
    fireEvent.click(
      screen.getByRole('button', { name: /^View image Completed/ }),
    );
    rerender(view(structuredClone(call)));
    expect(
      screen.getByRole('button', { name: /^View image Completed/ }),
    ).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('img')).toBeVisible();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('does not load running images and reveals them after a successful streamed update', async () => {
    const send = vi
      .fn()
      .mockResolvedValue({ previewUrl: 'https://assets.example/chart.png' });
    const host = messenger(send);
    const view = (status: 'running' | 'success') => (
      <ParentMessengerContext.Provider value={host}>
        <ToolComponentGroup
          items={[
            createToolComponent('call-image', {
              title: 'View image',
              status,
              presentation: {
                version: 1,
                activity: { kind: 'image', action: 'view' },
                images: [image],
              },
            }),
          ]}
          hasFollowingItem
          isThreadRunning
        />
      </ParentMessengerContext.Provider>
    );
    const { rerender } = render(view('running'));
    expect(send).not.toHaveBeenCalled();
    rerender(view('success'));
    await screen.findByRole('button', { name: 'Open chart.png' });
    expect(send).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Viewed 1 image' }));
    expect(screen.getByRole('img')).toBeVisible();
    expect(screen.queryByText('Parameters and result')).not.toBeInTheDocument();
  });

  it('counts repeated immutable images once while retaining distinct calls', () => {
    render(
      <ToolComponentGroup
        items={[call, { ...call, id: 'another-call' }]}
        hasFollowingItem
      />,
    );
    expect(
      screen.getByRole('button', { name: 'Viewed 1 image' }),
    ).toBeVisible();
  });

  it.each([
    { images: [{ ...image, previewUrl: 'https://assets.example/chart.png' }] },
    { images: [{ ...image, mimeType: 'image/svg+xml' }] },
    { images: [{ ...image, sha256: 'invalid' }] },
    { images: Array.from({ length: 21 }, () => image) },
  ])('rejects invalid timeline image descriptors %#', ({ images }) => {
    expect(parseToolCallPresentation({ version: 1, images })).toBeUndefined();
  });

  it('does not treat a private legacy artifact as permission to display an image', () => {
    const send = vi.fn();
    render(
      <ParentMessengerContext.Provider value={messenger(send)}>
        <ToolComponentGroup
          items={[
            createToolComponent('legacy', {
              title: 'View image',
              artifact: {
                type: 'xpert.tool-output',
                version: 1,
                attachments: [image],
              },
            }),
          ]}
          hasFollowingItem={false}
        />
      </ParentMessengerContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: /^View image/ }));
    expect(send).not.toHaveBeenCalled();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('counts images separately from calls and keeps failures out of the preview', () => {
    render(
      <ToolComponentGroup
        items={[
          call,
          createToolComponent('failed', {
            title: 'Failed image',
            status: 'fail',
            error: 'Access denied',
            presentation: {
              version: 1,
              activity: { kind: 'image', action: 'view' },
              images: [image],
            },
          }),
        ]}
        hasFollowingItem={false}
      />,
    );
    expect(
      screen.getByRole('button', {
        name: /View images.*2 calls.*1 image.*Partially failed/i,
      }),
    ).toBeVisible();
    expect(screen.getAllByTestId('tool-output-attachments')).toHaveLength(1);
  });

  it('shows a recoverable rejection and applies live theme tokens to the image portal', async () => {
    const send = vi
      .fn()
      .mockRejectedValueOnce(new Error('Forbidden'))
      .mockResolvedValue({ previewUrl: 'https://assets.example/chart.png' });
    const host = messenger(send);
    const view = (dark: boolean) => (
      <ThemeProvider
        theme={{
          colorScheme: dark ? 'dark' : 'light',
          radius: dark ? 'sharp' : 'round',
          density: dark ? 'compact' : 'spacious',
        }}
      >
        <ParentMessengerContext.Provider value={host}>
          <ToolComponentGroup items={[call]} hasFollowingItem={false} />
        </ParentMessengerContext.Provider>
      </ThemeProvider>
    );
    const { rerender } = render(view(false));
    expect(await screen.findByText('Preview unavailable')).toBeVisible();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Open chart.png' }),
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog.style.getPropertyValue('--chat-density-scale')).toBe('1.25');
    const original = dialog.getAttribute('style');
    rerender(view(true));
    expect(dialog.getAttribute('style')).not.toBe(original);
    expect(dialog.getAttribute('style')).toContain('--chat-panel-radius: 0');
    expect(dialog.style.getPropertyValue('--chat-density-scale')).toBe('0.75');
  });
});
