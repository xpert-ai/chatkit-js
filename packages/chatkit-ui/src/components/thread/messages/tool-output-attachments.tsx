import * as React from 'react';

import { Dialog, DialogTrigger } from '../../ui/dialog';
import { useTheme } from '../../../providers/Theme';
import { getDensitySpacing } from '../../../lib/theme-surfaces';
import { ImageLightbox } from '../../file-preview/ImageLightbox';
import type {
  ToolOutputAttachmentPreviewRequest,
  ToolOutputImageAttachment,
  ToolOutputPresentation,
} from '@xpert-ai/chatkit-types';
import {
  ImageIcon,
  Loader2,
  RefreshCw,
} from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { isEqual } from 'lodash-es';

import { useChatkitTranslation } from '../../../i18n/useChatkitTranslation';
import {
  parseToolOutputAttachmentPreview,
  toolOutputAttachmentKey,
} from '../../../lib/tool-output-attachments';
import { ParentMessengerContext } from '../../../providers/ParentMessenger';
import { Button } from '../../ui/button';

type PreviewState =
  | { status: 'loading' }
  | { status: 'success'; previewUrl: string }
  | { status: 'error' };

function useToolOutputAttachmentPreview(
  request: ToolOutputAttachmentPreviewRequest,
) {
  const parentMessenger = React.useContext(ParentMessengerContext);
  const sendCommand = parentMessenger?.sendCommand;
  const isParentAvailable = parentMessenger?.isParentAvailable;
  // Streaming reparses the same descriptor. Only changed request values should
  // resolve a new preview; keep the full descriptor and execution scope intact.
  const requestRef = React.useRef(request);
  if (!isEqual(requestRef.current, request)) requestRef.current = request;
  const stableRequest = requestRef.current;
  const [attempt, setAttempt] = React.useState(0);
  const [state, setState] = React.useState<PreviewState>({
    status: 'loading',
  });
  React.useEffect(() => {
    if (!isParentAvailable || !sendCommand) {
      setState({ status: 'error' });
      return;
    }

    let cancelled = false;
    let refreshTimer: number | null = null;
    setState({ status: 'loading' });

    void sendCommand('onToolOutputAttachmentPreview', stableRequest)
      .then((response) => {
        if (cancelled) return;
        const preview = parseToolOutputAttachmentPreview(response);
        if (!preview) {
          setState({ status: 'error' });
          return;
        }

        if (preview.expiresAt) {
          const remainingLifetime = Date.parse(preview.expiresAt) - Date.now();
          if (remainingLifetime <= 0) {
            setState({ status: 'error' });
            return;
          }
          refreshTimer = window.setTimeout(
            () => setAttempt((current) => current + 1),
            Math.max(1_000, Math.floor(remainingLifetime * 0.8)),
          );
        }

        setState({ status: 'success', previewUrl: preview.previewUrl });
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' });
      });

    return () => {
      cancelled = true;
      if (refreshTimer !== null) window.clearTimeout(refreshTimer);
    };
  }, [attempt, isParentAvailable, sendCommand, stableRequest]);

  return {
    state,
    fail: () => setState({ status: 'error' }),
    retry: () => setAttempt((current) => current + 1),
  };
}

function attachmentTitle(
  attachment: ToolOutputImageAttachment,
  fallback: string,
) {
  return (
    attachment.title ??
    attachment.alt ??
    (attachment.anchors?.page
      ? `${fallback} · ${attachment.anchors.page}`
      : fallback)
  );
}

function ToolOutputImageAttachmentCard({
  attachment,
  index,
  toolCallId,
  executionId,
  onInteract,
}: {
  attachment: ToolOutputImageAttachment;
  index: number;
  toolCallId?: string;
  executionId?: string;
  onInteract?: () => void;
}) {
  const { t } = useChatkitTranslation();
  const theme = useTheme({ optional: true });
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const { state, fail, retry } = useToolOutputAttachmentPreview({
    attachment,
    toolCallId,
    executionId,
  });
  const fallbackTitle = t('message.toolGroup.attachments.imageTitle', {
    index: index + 1,
  });
  const title = attachmentTitle(attachment, fallbackTitle);
  const { spacing } = getDensitySpacing(theme?.theme.density ?? 'normal');
  const ratio =
    attachment.width && attachment.height
      ? attachment.width / attachment.height
      : 16 / 9;
  const previewStyle: React.CSSProperties = {
    width: Math.min(160, 112 * ratio) * spacing,
    maxWidth: '100%',
    aspectRatio: ratio,
  };

  if (state.status === 'loading') {
    return (
      <div
        className="flex shrink-0 items-center justify-center overflow-hidden rounded-chat-panel border border-border bg-muted/30"
        style={previewStyle}
        aria-label={t('message.toolGroup.attachments.loading', { title })}
      >
        <Loader2
          className="h-5 w-5 animate-spin text-muted-foreground"
          aria-hidden="true"
        />
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div
        className="flex shrink-0 flex-col items-center justify-center gap-1 overflow-hidden rounded-chat-panel border border-dashed border-border bg-muted/30 px-2 text-center"
        style={previewStyle}
      >
        <ImageIcon
          className="h-5 w-5 text-muted-foreground"
          aria-hidden="true"
        />
        <span className="line-clamp-2 text-[11px] text-muted-foreground">
          {t('message.toolGroup.attachments.unavailable')}
        </span>
        <Button
          variant="ghost"
          size="sm"
          className="pointer-coarse:min-h-11"
          onClick={() => {
            onInteract?.();
            retry();
          }}
        >
          <RefreshCw className="h-3 w-3" aria-hidden="true" />
          {t('message.toolGroup.attachments.retry')}
        </Button>
      </div>
    );
  }

  return (
    <Dialog
      open={previewOpen}
      onOpenChange={(open) => {
        if (open) onInteract?.();
        setPreviewOpen(open);
      }}
    >
      <DialogTrigger asChild>
        <button
          type="button"
          className="group block shrink-0 cursor-zoom-in overflow-hidden rounded-chat-panel border border-border bg-muted/30 transition-colors hover:border-ring/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          style={previewStyle}
          aria-label={t('message.toolGroup.attachments.open', { title })}
          title={title}
        >
          <img
            className="block h-full w-full object-contain"
            src={state.previewUrl}
            alt={attachment.alt ?? title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={fail}
          />
        </button>
      </DialogTrigger>
      {previewOpen && (
        <ImageLightbox
          src={state.previewUrl}
          title={title}
          alt={attachment.alt}
          onError={fail}
        />
      )}
    </Dialog>
  );
}

export function ToolOutputAttachments({
  presentation,
  toolCallId,
  executionId,
  onInteract,
}: {
  presentation: ToolOutputPresentation;
  toolCallId?: string;
  executionId?: string;
  onInteract?: () => void;
}) {
  return (
    <div
      className="flex min-w-0 flex-wrap items-start gap-[calc(0.5rem*var(--chat-density-scale,1))]"
      data-testid="tool-output-attachments"
    >
      {presentation.attachments.map((attachment, index) => (
        <ToolOutputImageAttachmentCard
          key={toolOutputAttachmentKey(attachment)}
          attachment={attachment}
          index={index}
          toolCallId={toolCallId}
          executionId={executionId}
          onInteract={onInteract}
        />
      ))}
    </div>
  );
}
