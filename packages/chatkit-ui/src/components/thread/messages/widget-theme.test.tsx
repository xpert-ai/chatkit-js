import { render, screen } from '@testing-library/react';
import { A2UIProvider, type Types } from '@xpert-ai/a2ui-react';
import type { ChatKitTheme } from '@xpert-ai/chatkit-types';
import { expect, it } from 'vitest';
import { ThemeProvider } from '../../../providers/Theme';
import { WidgetMessage } from './widget';

it('themes a mounted A2UI card and its controls without replacing the surface', async () => {
  const surfaceId = 'choices';
  const components: Types.ComponentInstance[] = [
    { id: 'panel', component: { Card: { child: 'body' } } },
    {
      id: 'body',
      component: { Column: { children: { explicitList: ['heading', 'row'] } } },
    },
    {
      id: 'heading',
      component: {
        Text: { text: { literalString: 'Choose' }, usageHint: 'h2' },
      },
    },
    {
      id: 'row',
      component: { Row: { children: { explicitList: ['input', 'submit'] } } },
    },
    {
      id: 'input',
      component: {
        TextField: {
          label: { literalString: 'Name' },
          text: { path: '/name' },
        },
      },
    },
    {
      id: 'submit',
      component: {
        Button: { child: 'label', primary: true, action: { name: 'go' } },
      },
    },
    { id: 'label', component: { Text: { text: { literalString: 'Go' } } } },
  ];
  const data = {
    type: 'Widget' as const,
    widgets: [
      {
        name: 'form',
        messages: [
          { surfaceUpdate: { surfaceId, components } },
          { beginRendering: { surfaceId, root: 'panel' } },
        ],
      },
    ],
  };
  const view = (theme: ChatKitTheme) => (
    <ThemeProvider theme={theme}>
      <A2UIProvider>
        <WidgetMessage messageId="test" data={data} />
      </A2UIProvider>
    </ThemeProvider>
  );
  const { rerender } = render(
    view({
      colorScheme: 'light',
      radius: 'sharp',
      density: 'compact',
      typography: { baseSize: 14 },
    }),
  );
  const heading = await screen.findByRole('heading', { name: 'Choose' });
  const input = screen.getByRole('textbox');
  const button = screen.getByRole('button', { name: 'Go' });
  const panel = heading.closest('[data-slot="card"]');
  const root = heading.closest<HTMLElement>('[data-density]');
  if (!root) throw new Error('Missing widget theme root');
  expect(panel).toHaveClass('rounded-chat-panel', 'ck-card', 'bg-card');
  expect(heading).toHaveClass('text-lg');
  expect(heading.parentElement).toHaveClass('gap-[var(--density-gap,0.5rem)]');
  expect(button).toHaveClass('rounded-chat-item', 'ck-button', 'bg-primary');
  expect(input).toHaveClass('ck-control');
  expect(root.style.getPropertyValue('--chat-panel-radius')).toBe('0px');
  expect(root.style.getPropertyValue('--chat-density-scale')).toBe('0.75');
  expect(document.documentElement.style.fontSize).toBe('14px');
  rerender(
    view({
      colorScheme: 'dark',
      radius: 'round',
      density: 'spacious',
      typography: { baseSize: 16 },
    }),
  );
  expect(screen.getByRole('textbox')).toBe(input);
  expect(screen.getByRole('button', { name: 'Go' })).toBe(button);
  expect(root).toHaveClass('dark');
  expect(root.style.getPropertyValue('--chat-panel-radius')).toContain('+ 4px');
  expect(root.style.getPropertyValue('--chat-density-scale')).toBe('1.25');
  expect(document.documentElement.style.fontSize).toBe('16px');
});
