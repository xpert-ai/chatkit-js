// @vitest-environment-options {"url":"https://chat.example.test/"}
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { UrlPreviewContent } from './UrlPreviewContent';

const sandbox = 'allow-scripts allow-forms allow-downloads';
const address = 'https://reports.example.test/app?q=1#section';

function preview(url: string, kind: 'browser' | 'file' = 'browser') {
  return (
    <UrlPreviewContent preview={{ key: 'tab', title: 'Tab', kind, url }} />
  );
}

describe('Workbench URL frame', () => {
  it('keeps the origin and complete address of an external HTTPS application', () => {
    render(preview(address));
    const frame = screen.getByTitle('Tab');
    expect(frame).toHaveAttribute('src', address);
    expect(frame).toHaveAttribute('sandbox', `${sandbox} allow-same-origin`);
    expect(frame).toHaveAttribute('referrerpolicy', 'no-referrer');
  });

  it('recreates the frame when returning to a protected origin in the same tab', () => {
    const { rerender } = render(preview(address));
    const external = screen.getByTitle('Tab');
    rerender(preview('https://chat.example.test:443/page'));
    expect(screen.getByTitle('Tab')).not.toBe(external);
    expect(screen.getByTitle('Tab')).toHaveAttribute('sandbox', sandbox);
    rerender(preview(address));
    expect(screen.getByTitle('Tab')).toHaveAttribute(
      'sandbox',
      `${sandbox} allow-same-origin`,
    );
  });

  it.each(['https://reports.example.test', 'null'])(
    'keeps the opaque sandbox when an ancestor is %s',
    (origin) => {
      const ancestors = ['https://wrapper.example.test', origin];
      const original = Object.getOwnPropertyDescriptor(
        location,
        'ancestorOrigins',
      );
      Object.defineProperty(location, 'ancestorOrigins', {
        configurable: true,
        value: {
          length: ancestors.length,
          contains: (s: string) => ancestors.includes(s),
        },
      });
      try {
        render(preview(address));
        expect(screen.getByTitle('Tab')).toHaveAttribute('sandbox', sandbox);
      } finally {
        if (original)
          Object.defineProperty(location, 'ancestorOrigins', original);
        else Reflect.deleteProperty(location, 'ancestorOrigins');
      }
    },
  );

  it('keeps HTTP pages and file previews isolated', () => {
    const { rerender } = render(preview('http://reports.example.test/app'));
    expect(screen.getByTitle('Tab')).toHaveAttribute('sandbox', sandbox);
    rerender(preview(address, 'file'));
    expect(screen.getByTitle('Tab')).toHaveAttribute('sandbox', sandbox);
  });
});
