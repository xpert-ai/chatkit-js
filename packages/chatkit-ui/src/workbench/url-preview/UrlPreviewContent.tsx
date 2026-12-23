import type * as React from 'react';
import { ExternalLink } from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import type { UrlWorkbenchPreview } from '../preview/types';
import { ImagePreview } from '../../components/file-preview/ImagePreview';

const previewSandbox = 'allow-scripts allow-forms allow-downloads';

// Web apps need their own origin for module scripts and same-origin requests.
// Never grant it to a document that could share an origin with the host UI.
function isExternalWebPage(url: URL) {
  if (
    url.protocol !== 'https:' ||
    typeof window === 'undefined' ||
    url.origin === window.location.origin
  ) {
    return false;
  }
  const ancestors = window.location.ancestorOrigins;
  if (ancestors?.length) {
    return !ancestors.contains(url.origin) && !ancestors.contains('null');
  }
  if (window.top === window) return true;
  // Without ancestorOrigins, the referrer identifies at most the direct parent.
  if (window.parent !== window.top || !document.referrer) return false;
  const parentOrigin = new URL(document.referrer).origin;
  return parentOrigin !== 'null' && parentOrigin !== url.origin;
}

export function UrlPreviewContent({
  preview,
  toolbar,
  reloadKey,
}: {
  preview: UrlWorkbenchPreview;
  toolbar?: React.ReactNode;
  reloadKey?: number;
}) {
  const { t } = useChatkitTranslation();
  const page = preview.file?.evidence?.locator?.page;
  const url = new URL(preview.url);
  if (page) url.hash = `page=${page}`;
  const sandbox =
    preview.kind === 'browser' && isExternalWebPage(url)
      ? `${previewSandbox} allow-same-origin`
      : previewSandbox;
  return (
    <section
      className="flex h-full min-h-0 flex-col"
      aria-label={preview.title}
    >
      {toolbar ?? (
        <div className="flex shrink-0 items-center gap-2 border-y px-3 py-2 text-xs text-muted-foreground">
          <span className="min-w-0 flex-1 truncate" title={preview.url}>
            {preview.title}
          </span>
          <a
            href={url.href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 rounded-md px-2 py-1 hover:bg-muted"
          >
            <ExternalLink size={14} />
            {t('workbench.preview.openExternal')}
          </a>
        </div>
      )}
      {preview.file?.evidence && (
        <div className="max-h-32 shrink-0 overflow-auto border-b px-3 py-2 text-sm">
          <p className="text-xs font-medium text-muted-foreground">
            {t('workbench.preview.evidence')}
            {page ? ` · ${t('workbench.preview.page', { page })}` : ''}
          </p>
          <p className="whitespace-pre-wrap">
            {preview.file.evidence.text ?? preview.file.evidence.displayValue}
          </p>
        </div>
      )}
      {preview.file?.mimeType?.startsWith('image/') ? (
        <ImagePreview
          src={url.href}
          title={preview.title}
          referrerPolicy="no-referrer"
        />
      ) : (
        <iframe
          key={`${sandbox}:${reloadKey ?? 0}`}
          title={preview.title}
          src={url.href}
          sandbox={sandbox}
          referrerPolicy="no-referrer"
          className="min-h-0 w-full flex-1 border-0 bg-background"
        />
      )}
    </section>
  );
}
