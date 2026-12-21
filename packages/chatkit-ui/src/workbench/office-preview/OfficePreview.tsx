import * as React from 'react';
import { z } from 'zod';
import { safeRandomUUID } from '@xpert-ai/chatkit-web-shared';
import type {
  Client,
  XpertExtensionViewManifest,
  XpertViewRuntimeScopeInput,
} from '@xpert-ai/xpert-sdk';
import type { FilePreviewContent } from '../../components/file-preview/types';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import { useTheme } from '../../providers/Theme';
import { createRemoteTheme } from '../remote-view/remote-theme';
import {
  parseRemoteComponentMessage,
  REMOTE_COMPONENT_CHANNEL,
  REMOTE_COMPONENT_PROTOCOL_VERSION,
} from '../protocol';
import {
  officeRenderer,
  READ_PREVIEW,
  trustedPreview,
  type OfficeRenderer,
} from './manifest';
import { validatePreviewFile } from './validate-file';

type Host = {
  views: XpertExtensionViewManifest[];
  client: Pick<Client['viewHosts'], 'getManifest' | 'getRemoteComponentEntry'>;
  hostId: string;
  runtimeScope: XpertViewRuntimeScopeInput;
  locale: string;
  visible: boolean;
};
export const OfficePreviewContext = React.createContext<Host | null>(null);

type Entry = {
  html: string;
  manifest: XpertExtensionViewManifest;
  mimeType: string;
  blob: Blob;
};
const emptyPayload = z.object({}).strict();
const policy =
  "default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:; worker-src blob:; style-src 'unsafe-inline'; img-src data: blob:; font-src data: blob:; connect-src data: blob:; base-uri 'none'; form-action 'none'; frame-src 'none'";

export function OfficePreview({
  content,
  title,
  onError,
}: {
  content: FilePreviewContent;
  title: string;
  onError?: () => void;
}) {
  const { t } = useChatkitTranslation();
  const host = React.useContext(OfficePreviewContext);
  const renderer = officeRenderer(content.kind);
  const manifest =
    renderer && host?.views.find((view) => trustedPreview(view, renderer));
  if (!host || !renderer || !manifest || !content.blob)
    return (
      <p role="status" className="p-4 text-muted-foreground">
        {t('workbench.files.previewUnavailable')}
      </p>
    );
  return (
    <AuthorizedPreview
      key={JSON.stringify([
        host.hostId,
        host.runtimeScope,
        manifest.key,
        manifest.source.version,
      ])}
      host={host}
      blob={content.blob}
      fileName={content.fileName}
      title={title}
      renderer={renderer}
      onError={onError}
    />
  );
}

function AuthorizedPreview({
  host,
  blob,
  fileName,
  title,
  renderer,
  onError,
}: {
  host: Host;
  blob: Blob;
  fileName: string;
  title: string;
  renderer: OfficeRenderer;
  onError?: () => void;
}) {
  const { client, hostId, runtimeScope } = host;
  const [entry, setEntry] = React.useState<Entry>();
  const [invalid, setInvalid] = React.useState<Blob>();
  const { t } = useChatkitTranslation();
  React.useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setEntry(undefined);
    setInvalid(undefined);
    void (async () => {
      const manifest = await client.getManifest('agent', hostId, renderer.key, {
        runtimeScope,
        signal,
      });
      signal.throwIfAborted();
      if (!trustedPreview(manifest, renderer)) throw new Error('unavailable');
      const [html, mimeType] = await Promise.all([
        client.getRemoteComponentEntry('agent', hostId, manifest.key, {
          runtimeScope,
          signal,
        }),
        validatePreviewFile(blob, renderer, signal).catch(() => {
          if (!signal.aborted) setInvalid(blob);
          return null;
        }),
      ]);
      signal.throwIfAborted();
      if (!mimeType) return;
      if (!/<head>/i.test(html)) throw new Error('invalid_entry');
      const restricted = html.replace(
        /<head>/i,
        `<head><meta http-equiv="Content-Security-Policy" content="${policy}">`,
      );
      setEntry({ html: restricted, manifest, mimeType, blob });
    })().catch(() => {
      if (!signal.aborted) onError?.();
    });
    return () => controller.abort();
  }, [client, hostId, runtimeScope, blob, renderer, onError]);
  if (invalid === blob)
    return (
      <p role="alert" className="p-4">
        {t('workbench.files.invalidOfficePreview', { limit: renderer.limit })}
      </p>
    );
  if (!entry || entry.blob !== blob)
    return (
      <p role="status" className="p-4">
        {t('workbench.files.loading')}
      </p>
    );
  return (
    <PreviewFrame
      entry={entry}
      title={title}
      fileName={fileName}
      locale={host.locale}
      visible={host.visible}
    />
  );
}

// This frame has exactly one operation. Never attach the generic Workbench
// command router, editor lifecycle, file access sessions or persistent state.
function PreviewFrame({
  entry,
  title,
  fileName,
  locale,
  visible,
}: {
  entry: Entry;
  title: string;
  fileName: string;
  locale: string;
  visible: boolean;
}) {
  const ref = React.useRef<HTMLIFrameElement>(null);
  // Do not grant a second read after a reload or self-navigation of this WindowProxy.
  const delivered = React.useRef(false);
  const [instanceId] = React.useState(() => safeRandomUUID());
  const { theme, isDarkMode, themeRootRef, themeRevision } = useTheme();
  const remoteTheme = React.useMemo(() => {
    void themeRevision;
    return createRemoteTheme(
      themeRootRef.current ?? document.documentElement,
      isDarkMode,
      theme.radius,
    );
  }, [themeRootRef, themeRevision, isDarkMode, theme.radius]);
  React.useLayoutEffect(() => {
    const target = ref.current?.contentWindow;
    if (!target) return;
    function send(type: string, body: object) {
      target?.postMessage(
        {
          channel: REMOTE_COMPONENT_CHANNEL,
          protocolVersion: REMOTE_COMPONENT_PROTOCOL_VERSION,
          instanceId,
          scopeRevision: 0,
          type,
          ...body,
        },
        '*',
      );
    }
    const init = () =>
      send('init', {
        manifest: { key: entry.manifest.key },
        initialQuery: {},
        locale,
        theme: remoteTheme,
        visible,
      });
    const receive = (event: MessageEvent) => {
      if (event.source !== target || event.origin !== 'null') return;
      const message = parseRemoteComponentMessage(event.data);
      if (!message) return;
      if (message.type === 'ready') return init();
      if (
        message.instanceId !== instanceId ||
        message.scopeRevision !== 0 ||
        !message.requestId
      )
        return;
      const { requestId } = message;
      if (
        delivered.current ||
        message.type !== 'invokeClientCommand' ||
        message.commandKey !== READ_PREVIEW ||
        !emptyPayload.safeParse(message.payload).success
      ) {
        send('error', { requestId, code: 'unsupported' });
        return;
      }
      delivered.current = true;
      send('clientCommandResult', {
        requestId,
        result: {
          success: true,
          fileName: fileName.split(/[\\/]/).pop(),
          mimeType: entry.mimeType,
          blob: entry.blob,
        },
      });
    };
    window.addEventListener('message', receive);
    init();
    return () => window.removeEventListener('message', receive);
  }, [entry, fileName, instanceId, locale, remoteTheme, visible]);
  return (
    <iframe
      ref={ref}
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      title={title}
      srcDoc={entry.html}
      className="block h-full w-full border-0 bg-background"
    />
  );
}
