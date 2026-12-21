import { render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../providers/Theme';
import { MarkdownText } from './markdown-text';

const loaded = vi.hoisted(() => ({ code: vi.fn(), diagram: vi.fn() }));
vi.mock('./syntax-highlighter', () => {
  loaded.code();
  return {
    SyntaxHighlighter: ({ children }: { children: string }) => (
      <pre data-testid="highlighted">{children}</pre>
    ),
  };
});
vi.mock('mermaid', () => {
  loaded.diagram();
  return {
    default: {
      initialize: vi.fn(),
      render: async () => ({ svg: '<svg></svg>' }),
    },
  };
});

it('loads renderers only for the fenced blocks that actually appear', async () => {
  const view = (source: string) => (
    <ThemeProvider>
      <MarkdownText>{source}</MarkdownText>
    </ThemeProvider>
  );
  const { rerender } = render(view('A dashboard with **two** measures.'));
  expect(loaded.code).not.toHaveBeenCalled();
  expect(loaded.diagram).not.toHaveBeenCalled();

  rerender(view('```ts\nconst v = 42;\n```'));
  expect(screen.getByText('const v = 42;')).toBeVisible();
  expect(await screen.findByTestId('highlighted')).toHaveTextContent(
    'const v = 42;',
  );
  expect(loaded.code).toHaveBeenCalledOnce();
  expect(loaded.diagram).not.toHaveBeenCalled();

  rerender(view('```mermaid\ngraph TD; A-->B;\n```'));
  await waitFor(() => expect(loaded.diagram).toHaveBeenCalledOnce());
});
