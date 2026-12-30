import React from 'react';
import { failStartupImport, StartupBoundary } from './StartupBoundary';
import ReactDOM from 'react-dom/client';
import { NuqsAdapter } from 'nuqs/adapters/react';
import type { ChatKitOptions } from '@xpert-ai/chatkit-types';
import { decodeBase64, encodeBase64 } from '@xpert-ai/chatkit-web-shared';

import { HostedApp } from './HostedApp';
import './index.css';
import { ParentMessengerProvider } from './providers/ParentMessenger';
import { useParentMessenger } from './hooks/useParentMessenger';

const SharedConversationFrame = React.lazy(async () => ({
  default: (
    await import('./components/sharing/SharedConversationFrame').catch(
      failStartupImport,
    )
  ).SharedConversationFrame,
}));

/**
 * Decode base64 options from URL hash
 */
type ChatKitFrameUrlParams = {
  referrer?: string;
  profile?: string;
  channelId?: string;
  options?: ChatKitOptions;
};

function decodeFrameParamsFromUrl(): ChatKitFrameUrlParams {
  if (typeof window === 'undefined') return {};

  const hash = window.location.hash;
  const encoded = hash.startsWith('#') ? hash.slice(1) : hash;

  if (!encoded) return {};

  try {
    const params = decodeBase64<ChatKitFrameUrlParams>(encoded);
    return {
      channelId:
        typeof params?.channelId === 'string' && params.channelId.trim()
          ? params.channelId
          : undefined,
      options: params?.options,
      referrer: params?.referrer,
      profile: params?.profile,
    };
  } catch (error) {
    console.warn('[chatkit-ui] Failed to decode options from URL hash:', error);
    return {};
  }
}

const initialClientSecret =
  typeof window === 'undefined'
    ? ''
    : (new URLSearchParams(window.location.search).get('clientSecret') ?? '');

const isSharedConversation =
  new URLSearchParams(window.location.search).get('view') ===
  'shared-conversation';
// Shared frames use their own credential-free channel protocol.
const initialFrameParams = isSharedConversation
  ? {}
  : decodeFrameParamsFromUrl();
const initialOptions = initialFrameParams.options ?? null;

const AppContainer = () => {
  const [options, setOptions] = React.useState<ChatKitOptions | null>(
    initialOptions,
  );
  const wasReadOnly = React.useRef(
    initialOptions?.workbench?.readOnly === true,
  );
  const parent = useParentMessenger({
    onSetOptions(next) {
      const readOnly = next?.workbench?.readOnly === true;
      if (readOnly || wasReadOnly.current) {
        // A lazy-import retry reloads just this document. Never boot the previous chat or Project.
        const url = new URL(window.location.href);
        url.searchParams.delete('clientSecret');
        url.hash = encodeBase64({ ...initialFrameParams, options: next });
        window.history.replaceState(window.history.state, '', url);
      }
      wasReadOnly.current = readOnly;
      setOptions(next);
    },
  });
  return (
    <HostedApp
      options={options}
      parent={parent}
      initialClientSecret={initialClientSecret}
    />
  );
};

const root = document.getElementById('root');
if (!root) throw new Error('Missing ChatKit root element.');
ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <StartupBoundary theme={initialOptions?.theme}>
      {isSharedConversation ? (
        <React.Suspense fallback={null}>
          <SharedConversationFrame />
        </React.Suspense>
      ) : (
        <NuqsAdapter>
          <ParentMessengerProvider
            channelId={initialFrameParams.channelId}
            initialOptions={initialOptions}
          >
            <AppContainer />
          </ParentMessengerProvider>
        </NuqsAdapter>
      )}
    </StartupBoundary>
  </React.StrictMode>,
);
