import * as React from 'react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import {
  Download,
  Loader2,
  X,
} from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { useTheme as usePrimitiveTheme } from '@xpert-ai/chatkit-primitives';
import { useTheme } from '../../providers/Theme';
import {
  getDensitySpacing,
  getSurfaceThemeStyle,
} from '../../lib/theme-surfaces';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import { downloadBlob } from '../../lib/files/download';
import { ImagePreview } from './ImagePreview';

/** An already-authorized image preview; no resource identifiers are resolved here. */
export function ImageLightbox({
  src,
  title,
  alt,
  onError,
}: {
  src: string;
  title: string;
  alt?: string;
  onError?: () => void;
}) {
  const { t } = useChatkitTranslation();
  const theme = useTheme({ optional: true });
  const primitiveTheme = usePrimitiveTheme({ optional: true });
  const { spacing } = getDensitySpacing(theme?.theme.density ?? 'normal');
  const style = {
    ...primitiveTheme?.style,
    ...(theme ? getSurfaceThemeStyle(theme.theme) : {}),
  };
  const pending = React.useRef<AbortController | null>(null);
  const [downloading, setDownloading] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => {
    setDownloading(false);
    setFailed(false);
    return () => {
      pending.current?.abort();
      pending.current = null;
    };
  }, [src]);
  const download = async () => {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setDownloading(true);
    setFailed(false);
    try {
      // Read only the opaque URL already authorized by the host for this image.
      // No platform API route, credentials, or alternative resource is inferred.
      const response = await fetch(src, {
        signal: controller.signal,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      });
      if (!response.ok) throw new Error('Image download failed');
      const blob = await response.blob();
      controller.signal.throwIfAborted();
      if (!blob.type.startsWith('image/'))
        throw new Error('Image download unavailable');
      const extension = blob.type
        .split('/')[1]
        .split(';')[0]
        .replace('jpeg', 'jpg');
      const name = title.replace(/[\\/\p{Cc}]/gu, '_');
      downloadBlob(
        blob,
        /\.(png|jpe?g|webp|gif)$/i.test(name) ? name : `${name}.${extension}`,
      );
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      if (pending.current === controller) pending.current = null;
      if (!controller.signal.aborted) setDownloading(false);
    }
  };
  const buttonClass =
    'inline-flex items-center justify-center rounded-chat-item bg-popover text-popover-foreground shadow-sm ring-1 ring-border hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 pointer-coarse:min-h-11 pointer-coarse:min-w-11';
  return (
    <DialogPrimitive.Portal container={primitiveTheme?.portalContainer}>
      <DialogPrimitive.Overlay
        data-slot="image-lightbox-overlay"
        style={style}
        className={`fixed inset-0 z-50 ${theme?.isDarkMode ? 'bg-background/90' : 'bg-foreground/90'}`}
      />
      <DialogPrimitive.Content
        data-slot="image-lightbox"
        style={style}
        className="fixed inset-0 z-50 flex h-dvh w-screen min-w-0 flex-col outline-none"
        aria-describedby={undefined}
      >
        <DialogPrimitive.Title className="sr-only">
          {title}
        </DialogPrimitive.Title>
        <ImagePreview
          src={src}
          title={alt ?? title}
          layout="lightbox"
          onError={onError}
          referrerPolicy="no-referrer"
        />
        <div
          className="absolute right-3 top-3 z-10 flex"
          style={{ gap: 8 * spacing }}
        >
          <button
            type="button"
            className={buttonClass}
            style={{ width: 40 * spacing, height: 40 * spacing }}
            aria-label={t('workbench.files.download')}
            title={t('workbench.files.download')}
            onClick={() => void download()}
            disabled={downloading}
          >
            {downloading ? (
              <Loader2 size={18 * spacing} className="animate-spin" />
            ) : (
              <Download size={18 * spacing} />
            )}
          </button>
          <DialogPrimitive.Close asChild>
            <button
              type="button"
              className={buttonClass}
              style={{ width: 40 * spacing, height: 40 * spacing }}
              aria-label={t('message.toolGroup.attachments.close')}
              title={t('message.toolGroup.attachments.close')}
            >
              <X size={18 * spacing} />
            </button>
          </DialogPrimitive.Close>
        </div>
        {failed && (
          <p
            role="alert"
            className="absolute right-3 top-16 rounded-chat-panel bg-popover p-3 text-sm text-popover-foreground shadow-lg"
          >
            {t('message.toolGroup.attachments.downloadFailed')}
          </p>
        )}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
