import { fireEvent, render, screen } from '@testing-library/react';
import { createResourceCardContent } from '@xpert-ai/chatkit-types';
import { expect, it } from 'vitest';
import { MessageResourceCards } from './index';
import { groupDisplays } from '../../../group/group-display';
import { GroupMessageDisplay } from '../../../group/GroupMessageDisplay';
import { ThemeProvider } from '../../../../providers/Theme';
const row = (id: string, n = 12) =>
  createResourceCardContent({
    group: { key: 'records' },
    title: 'Record ' + id,
    description: 'Current summary ' + id,
    resource: { namespace: 'example', type: 'record', id },
    open: { target: 'workbench.view', viewKey: 'view' },
    content: [
      {
        kind: 'fields',
        fields: Array.from({ length: n }, (_, k) => ({
          label: 'Line ' + k,
          value: id + ' field ' + k,
        })),
      },
    ],
  });
it('keeps the first summary and opening action, groups related records, and discloses details on demand', () => {
  const first = row('A');
  const message = {
    id: 'reply',
    type: 'assistant' as const,
    content: [first, first, row('B'), row('C')],
  };
  const card = <MessageResourceCards message={message} />;
  const ui = render(
    <ThemeProvider
      theme={{ colorScheme: 'light', radius: 'sharp', density: 'compact' }}
    >
      {card}
    </ThemeProvider>,
  );
  expect(screen.getAllByTestId('resource-card')).toHaveLength(3);
  expect(screen.getByText('Current summary A')).toBeVisible();
  expect(screen.getByText('Record B')).not.toBeVisible();
  expect(screen.getByText('A field 11')).not.toBeVisible();
  const [details, others] = screen.getAllByRole('button', { expanded: false });
  fireEvent.click(details);
  expect(screen.getByText('A field 11')).toBeVisible();
  fireEvent.click(others);
  expect(screen.getByText('Record B')).toBeVisible();
  expect(screen.getByText('B field 0')).not.toBeVisible();
  ui.rerender(
    <ThemeProvider
      theme={{ colorScheme: 'dark', radius: 'round', density: 'spacious' }}
    >
      {card}
    </ThemeProvider>,
  );
  expect(screen.getByText('A field 11')).toBeVisible();
  fireEvent.click(details);
  fireEvent.click(others);
  expect(screen.getByText('A field 11')).not.toBeVisible();
  expect(screen.getByText('Record B')).not.toBeVisible();
});
it('keeps long server-rendered A2UI surfaces inside the disclosure and preserves the open action', () => {
  const item = row('ledger');
  const card = createResourceCardContent({
    ...item.data,
    presentation: {
      kind: 'a2ui',
      version: '0.8',
      messages: [
        {
          surfaceUpdate: {
            surfaceId: 'local',
            components: [
              {
                id: 'line',
                component: {
                  Text: { text: { literalString: 'A2UI details' } },
                },
              },
            ],
          },
        },
        { beginRendering: { surfaceId: 'local', root: 'line' } },
      ],
    },
  });
  render(
    <MessageResourceCards
      message={{ id: 'detail', type: 'assistant', content: [card] }}
    />,
  );
  const detail = screen.getByText('A2UI details');
  expect(detail).not.toBeVisible();
  expect(screen.queryByText('ledger field 0')).toBeNull();
  fireEvent.click(screen.getByRole('button', { expanded: false }));
  expect(detail).toBeVisible();
  fireEvent.click(screen.getByRole('button', { expanded: true }));
  expect(detail).not.toBeVisible();
});
it('groups records in a single group reply without merging neighboring messages', () => {
  const cards = groupDisplays({ display: [row('A'), row('B')] });
  render(
    <>
      <GroupMessageDisplay blocks={cards} messageId="a" />
      <GroupMessageDisplay
        blocks={groupDisplays({ display: [row('C')] })}
        messageId="b"
      />
    </>,
  );
  expect(screen.getByText('Record A')).toBeVisible();
  expect(screen.getByText('Record B')).not.toBeVisible();
  expect(screen.getByText('Record C')).toBeVisible();
  const [, others] = screen.getAllByRole('button', { expanded: false });
  fireEvent.click(others);
  expect(screen.getByText('Record B')).toBeVisible();
  expect(screen.getByText('B field 0')).not.toBeVisible();
});
it('keeps short records directly readable', () => {
  render(
    <MessageResourceCards
      message={{ id: 'm', type: 'assistant', content: [row('small', 2)] }}
    />,
  );
  expect(screen.getByText('small field 1')).toBeVisible();
});
