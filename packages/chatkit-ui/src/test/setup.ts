import '@testing-library/jest-dom/vitest';

// jsdom has no media-query engine. Tests for responsive behavior override matches.
if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) =>
      Object.assign(new EventTarget(), {
        media: query,
        matches: false,
        onchange: null,
        addListener(this: MediaQueryList, listener: EventListener) {
          this.addEventListener('change', listener);
        },
        removeListener(this: MediaQueryList, listener: EventListener) {
          this.removeEventListener('change', listener);
        },
      }),
  });
}

// Radix form controls measure their hidden inputs. jsdom has no layout engine.
if (
  typeof window !== 'undefined' &&
  typeof window.ResizeObserver !== 'function'
) {
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

// jsdom has no layout or scrolling. Radix Select calls this while moving focus;
// actual scrolling and menu positioning are verified in the browser.
if (
  typeof Element !== 'undefined' &&
  typeof Element.prototype.scrollIntoView !== 'function'
) {
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    writable: true,
    value() {},
  });
}

// Node 24's Response.blob() uses jsdom's Blob, which lacks arrayBuffer().
// Keep jsdom's Blob/File constructors so FileReader continues to accept them.
if (typeof Blob.prototype.arrayBuffer !== 'function') {
  Object.defineProperty(Blob.prototype, 'arrayBuffer', {
    configurable: true,
    writable: true,
    value(this: Blob): Promise<ArrayBuffer> {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (reader.result instanceof ArrayBuffer) resolve(reader.result);
          else
            reject(new TypeError('Expected an ArrayBuffer from FileReader.'));
        };
        reader.onerror = () => reject(reader.error);
        reader.readAsArrayBuffer(this);
      });
    },
  });
}

// jsdom does not implement Blob.text(); preserve Blob/File identity and UTF-8 bytes.
if (typeof Blob.prototype.text !== 'function') {
  Object.defineProperty(Blob.prototype, 'text', {
    configurable: true,
    writable: true,
    async value(this: Blob): Promise<string> {
      return new TextDecoder().decode(await this.arrayBuffer());
    },
  });
}

// Undici may cache a Blob constructor from an earlier jsdom realm in a reused
// test worker. Normalize Response blobs only when File/FileReader cannot consume
// that constructor; keep real bytes and the current browser objects together.
if (
  typeof Response === 'function' &&
  !((await new Response().blob()) instanceof Blob)
) {
  Object.defineProperty(Response.prototype, 'blob', {
    configurable: true,
    writable: true,
    async value(this: Response): Promise<Blob> {
      return new Blob([await this.arrayBuffer()], {
        type: this.headers.get('Content-Type') ?? '',
      });
    },
  });
}

// CodeMirror measures text ranges after mounting. jsdom has no layout, so
// return the same empty rect list as a detached element in that environment.
if (
  typeof Range !== 'undefined' &&
  typeof Range.prototype.getClientRects !== 'function'
) {
  Object.defineProperty(Range.prototype, 'getClientRects', {
    configurable: true,
    writable: true,
    value: () => document.createElement('span').getClientRects(),
  });
}
