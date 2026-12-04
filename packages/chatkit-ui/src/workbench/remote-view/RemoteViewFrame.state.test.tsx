import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../providers/Theme';
import { REMOTE_COMPONENT_CHANNEL } from '../protocol';
import { RemoteViewFrame } from './RemoteViewFrame';
import {
  manifest,
  mocks,
  runtimeScope,
  dispatchFrameMessage,
  getContentWindow,
} from './RemoteViewFrame.test-fixture';
import { remoteViewState } from './view-state';

describe('remote view preferences', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.resetAllMocks();
    mocks.client.viewHosts.getManifest.mockResolvedValue(manifest);
    mocks.client.viewHosts.getRemoteComponentEntry.mockResolvedValue(
      '<html><body>View</body></html>',
    );
    mocks.client.viewHosts.revokeFileAccessSession.mockResolvedValue(undefined);
  });

  it('bounds preferences and isolates identities without storing data anonymously', () => {
    const state = { treeState: 'x'.repeat(18000), directoryPage: 2 };
    expect(remoteViewState(undefined, state)).toBeNull();
    expect(sessionStorage.length).toBe(0);
    expect(remoteViewState('user-a', state)).toEqual(state);
    expect(remoteViewState('user-a')).toEqual(state);
    expect(remoteViewState('user-b')).toBeNull();
    expect(
      remoteViewState('user-a', { treeState: 'x'.repeat(24001) }),
    ).toBeNull();
    expect(
      remoteViewState('user-a', {
        one: 'x'.repeat(20000),
        two: 'x'.repeat(20000),
      }),
    ).toBeNull();
    expect(remoteViewState('user-a', { nested: { id: 'private' } })).toBeNull();
    expect(remoteViewState('user-a')).toEqual(state);
  });

  it('restores saved state only after authorization and rejects stale or foreign messages', async () => {
    const element = (
      preferenceScope = 'user-a',
      conversationId = runtimeScope.conversationId,
    ) => (
      <ThemeProvider>
        <RemoteViewFrame
          preferenceScope={preferenceScope}
          manifest={manifest}
          hostId="agent-1"
          runtimeScope={{ ...runtimeScope, conversationId }}
          locale="en-US"
          title="Documents"
          hostEvent={null}
          viewHosts={mocks.client.viewHosts}
          onNotify={vi.fn()}
          onClientCommand={vi.fn()}
        />
      </ThemeProvider>
    );
    let mounted = render(element());
    const initialize = async () => {
      const iframe = await screen.findByTitle<HTMLIFrameElement>('Documents');
      const post = vi.spyOn(getContentWindow(iframe), 'postMessage');
      fireEvent.load(iframe);
      await act(async () => {});
      const init = post.mock.calls
        .filter(([message]) => message.type === 'init')
        .at(-1)![0];
      return { iframe, init };
    };
    let { iframe, init } = await initialize();
    const message = {
      channel: REMOTE_COMPONENT_CHANNEL,
      protocolVersion: 1,
      type: 'saveViewState',
      instanceId: init.instanceId,
      scopeRevision: init.scopeRevision,
      state: { treeState: '{"expanded":["root"]}' },
    };
    dispatchFrameMessage(iframe, { ...message, scopeRevision: -1 });
    dispatchFrameMessage(iframe, { ...message, scopeRevision: undefined });
    window.dispatchEvent(new MessageEvent('message', { data: message }));
    expect(sessionStorage.length).toBe(0);
    dispatchFrameMessage(iframe, message);
    expect(sessionStorage.length).toBe(1);
    mounted.unmount();
    mounted = render(element());
    ({ iframe, init } = await initialize());
    expect(init.viewState).toEqual(message.state);
    mounted.unmount();
    mounted = render(element('user-b'));
    ({ init } = await initialize());
    expect(init.viewState).toBeNull();
    mounted.unmount();
    mounted = render(element('user-a', 'other-conversation'));
    ({ init } = await initialize());
    expect(init.viewState).toBeNull();
    mounted.unmount();
  });
});
