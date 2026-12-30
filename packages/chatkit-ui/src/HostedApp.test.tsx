import React from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { ChatKitOptions } from '@xpert-ai/chatkit-types';
import { HostedApp } from './HostedApp';

vi.mock('./App', () => ({
  default: function HostedAppProbe({
    clientSecret,
    options,
  }: {
    clientSecret: string;
    options: ChatKitOptions;
  }) {
    const [draft, setDraft] = React.useState('');
    return (
      <>
        <input
          aria-label="Draft"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <output>{clientSecret}</output>
        <span>{options.api.xpertId ?? options.group?.id}</span>
      </>
    );
  },
}));

afterEach(cleanup);

it('never carries a private credential or draft into a public link, even under the same assistant', async () => {
  const sendCommand = vi
    .fn()
    .mockResolvedValueOnce('private-secret')
    .mockResolvedValueOnce('visitor-one')
    .mockResolvedValueOnce('visitor-two');
  const parent = { isParentAvailable: true, sendCommand };
  const view = (id?: string) => (
    <HostedApp
      options={{
        api: {
          apiUrl: '/api',
          xpertId: 'assistant',
          projectId: id ?? 'one',
          getClientSecret: vi.fn(),
        },
        composer: { projects: { enabled: true } },
        workbench: { enabled: true, readOnly: id !== undefined },
      }}
      parent={parent}
      initialClientSecret="private-initial"
    />
  );
  const { rerender } = render(view());
  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent('private-secret'),
  );
  fireEvent.change(screen.getByLabelText('Draft'), {
    target: { value: 'private' },
  });
  rerender(view('one'));
  expect(screen.getByLabelText('Draft')).toHaveValue('');
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent('visitor-one'),
  );
  rerender(view('two'));
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent('visitor-two'),
  );
  expect(sendCommand.mock.calls.slice(1)).toEqual([
    ['onGetClientSecret', null],
    ['onGetClientSecret', null],
  ]);
});

it('isolates drafts and credentials across Assistant/group navigation without remounting for presentation updates', async () => {
  const sendCommand = vi.fn().mockResolvedValue('cs-first');
  const parent = { isParentAvailable: true, sendCommand };
  let options: ChatKitOptions = {
    api: { apiUrl: '/api', xpertId: 'a', getClientSecret: vi.fn() },
  };
  const view = () => (
    <HostedApp
      options={options}
      parent={parent}
      initialClientSecret="cs-initial"
    />
  );
  const { rerender } = render(view());
  await waitFor(() =>
    expect(screen.getByRole('status').textContent).toBe('cs-first'),
  );
  fireEvent.change(screen.getByLabelText('Draft'), {
    target: { value: 'private draft' },
  });
  const input = screen.getByLabelText('Draft');
  options = { ...options, locale: 'zh-CN', theme: { colorScheme: 'dark' } };
  rerender(view());
  expect(screen.getByLabelText('Draft')).toBe(input);
  expect(input).toHaveValue('private draft');
  expect(sendCommand).toHaveBeenCalledTimes(1);

  let resolveLate!: (value: string) => void;
  sendCommand.mockImplementationOnce(
    () =>
      new Promise<string>((resolve) => {
        resolveLate = resolve;
      }),
  );
  options = { ...options, api: { ...options.api, xpertId: 'b' } };
  rerender(view());
  expect(screen.getByLabelText('Draft')).toHaveValue('');
  expect(screen.getByRole('status').textContent).toBe('');
  // Ensure the old request is actually in flight before changing scope.
  await waitFor(() => expect(sendCommand).toHaveBeenCalledTimes(2));
  sendCommand.mockResolvedValue('gs-group');
  options = { ...options, group: { id: 'group-one' } };
  rerender(view());
  await waitFor(() =>
    expect(screen.getByRole('status').textContent).toBe('gs-group'),
  );
  await act(async () => resolveLate('cs-stale'));
  expect(screen.getByRole('status').textContent).toBe('gs-group');

  fireEvent.change(screen.getByLabelText('Draft'), {
    target: { value: 'group draft' },
  });
  options = { ...options, sessionKey: 'new-navigation' };
  rerender(view());
  expect(screen.getByLabelText('Draft')).toHaveValue('');
  await waitFor(() => expect(sendCommand).toHaveBeenCalledTimes(4));
});

it('refreshes the Project credential in place when the host selects the new sibling', async () => {
  const sendCommand = vi
    .fn()
    .mockResolvedValueOnce('cs-A')
    .mockResolvedValueOnce('cs-B');
  const parent = { isParentAvailable: true, sendCommand };
  const view = (projectId: string) => (
    <HostedApp
      options={{
        api: {
          apiUrl: '/api',
          xpertId: 'a',
          projectId,
          getClientSecret: vi.fn(),
        },
        composer: { projects: { enabled: true } },
      }}
      parent={parent}
      initialClientSecret=""
    />
  );
  const { rerender } = render(view('A'));
  await screen.findByText('cs-A');
  const mounted = screen.getByLabelText('Draft');
  rerender(view('B'));
  expect(screen.queryByText('cs-A')).toBeNull();
  await screen.findByText('cs-B');
  expect(sendCommand).toHaveBeenLastCalledWith('onGetClientSecret', null);
  expect(screen.getByLabelText('Draft')).toBe(mounted);
});
