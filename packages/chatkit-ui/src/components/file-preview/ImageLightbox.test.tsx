import * as React from 'react';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Dialog, DialogTrigger } from '../ui/dialog';
import { ImageLightbox } from './ImageLightbox';
import { ThemeProvider } from '../../providers/Theme';
import { initI18n } from '../../i18n';
import { downloadBlob } from '../../lib/files/download';

vi.mock('../../lib/files/download', () => ({ downloadBlob: vi.fn() }));
beforeEach(async () => {
  vi.mocked(downloadBlob).mockReset();
  await initI18n().changeLanguage('en-US');
});
afterEach(() => vi.unstubAllGlobals());

function Preview() {
  const [open, setOpen] = React.useState(false);
  return (
    <ThemeProvider>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger>Open picture</DialogTrigger>
        {open && (
          <ImageLightbox
            src="https://assets.example/signed.png"
            title="Screenshot"
          />
        )}
      </Dialog>
    </ThemeProvider>
  );
}

describe('image lightbox', () => {
  it('shows only zoom controls and closes with Escape, restoring focus', async () => {
    render(<Preview />);
    const trigger = screen.getByRole('button', { name: 'Open picture' });
    fireEvent.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Screenshot' });
    const toolbar = within(dialog).getByRole('toolbar');
    expect(within(toolbar).getAllByRole('button')).toHaveLength(3);
    expect(
      within(dialog).queryByRole('button', { name: 'Rotate right' }),
    ).toBeNull();
    const image = within(dialog).getByRole('img');
    Object.defineProperties(image, {
      naturalWidth: { value: 1200 },
      naturalHeight: { value: 700 },
    });
    fireEvent.load(image);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Zoom in' }));
    expect(image.style.transform).toContain('scale(1.25)');
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Reset and fit image' }),
    );
    expect(image.style.transform).toContain('scale(1)');
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('downloads real bytes from the authorized preview URL without credentials or referer', async () => {
    const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const fetchImage = vi
      .fn()
      .mockResolvedValue(
        new Response(bytes, { headers: { 'Content-Type': 'image/png' } }),
      );
    vi.stubGlobal('fetch', fetchImage);
    render(<Preview />);
    fireEvent.click(screen.getByRole('button', { name: 'Open picture' }));
    const button = screen.getByRole('button', { name: 'Download' });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(downloadBlob).toHaveBeenCalledOnce());
    expect(fetchImage).toHaveBeenCalledOnce();
    expect(fetchImage).toHaveBeenCalledWith(
      'https://assets.example/signed.png',
      {
        signal: expect.any(AbortSignal),
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      },
    );
    const [blob, name] = vi.mocked(downloadBlob).mock.calls[0];
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(bytes);
    expect(name).toBe('Screenshot.png');
  });

  it('reports a rejected download without navigating or changing the displayed image', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('Access denied', { status: 403 })),
    );
    render(<Preview />);
    fireEvent.click(screen.getByRole('button', { name: 'Open picture' }));
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Image download failed',
    );
    expect(downloadBlob).not.toHaveBeenCalled();
    expect(screen.getByRole('img')).toHaveAttribute(
      'src',
      'https://assets.example/signed.png',
    );
    expect(screen.getByRole('button', { name: 'Download' })).toBeEnabled();
  });

  it('aborts an outstanding image download when the preview closes', async () => {
    let signal: AbortSignal | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, options: RequestInit) => {
        signal = options.signal ?? undefined;
        return new Promise<Response>((_resolve, reject) => {
          signal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          );
        });
      }),
    );
    render(<Preview />);
    fireEvent.click(screen.getByRole('button', { name: 'Open picture' }));
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Close image preview' }),
    );
    await waitFor(() => expect(signal?.aborted).toBe(true));
    expect(downloadBlob).not.toHaveBeenCalled();
  });

  it('clears an old pending download when the authorized image URL is renewed', async () => {
    let oldSignal: AbortSignal | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, options: RequestInit) => {
        oldSignal = options.signal ?? undefined;
        return new Promise<Response>((_resolve, reject) => {
          oldSignal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          );
        });
      }),
    );
    const view = (src: string) => (
      <Dialog open>
        <ImageLightbox src={src} title="Picture" />
      </Dialog>
    );
    const { rerender } = render(view('https://assets.example/old.png'));
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    expect(screen.getByRole('button', { name: 'Download' })).toBeDisabled();
    rerender(view('https://assets.example/renewed.png'));
    await waitFor(() => expect(oldSignal?.aborted).toBe(true));
    expect(screen.getByRole('button', { name: 'Download' })).toBeEnabled();
    expect(screen.getByRole('img')).toHaveAttribute(
      'src',
      'https://assets.example/renewed.png',
    );
    expect(downloadBlob).not.toHaveBeenCalled();
  });
});
