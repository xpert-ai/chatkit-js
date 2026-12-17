import * as React from 'react';
import {
  Braces,
  ChevronDown,
  FileCode2,
  FileText,
  Paperclip,
  X,
} from '@xpert-ai/chatkit-primitives/components/ui/icons';
import type {
  ChatAttachmentFile,
  ChatAttachmentsState,
} from '../../components/chat/attachments';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../../components/ui/popover';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import { getSurfaceThemeStyle } from '../../lib/theme-surfaces';
import { useTheme } from '../../providers/Theme';

function pathOf(file: ChatAttachmentFile) {
  return file.workspacePath ?? file.filePath;
}

function FileIcon({ name }: { name: string }) {
  if (/\.json$/i.test(name))
    return <Braces className="text-accent-foreground" />;
  if (/\.html?$/i.test(name))
    return <FileCode2 className="text-muted-foreground" />;
  return <FileText className="text-muted-foreground" />;
}

type Props = {
  files: ChatAttachmentFile[];
  uploads?: ChatAttachmentsState['readyUploads'];
  onRemove: (file: ChatAttachmentFile) => void;
};

/** Keep a single row and reserve space for the count before truncating a filename. */
export function FloatingFiles({ files: workspace, uploads, onRemove }: Props) {
  const files = uploads?.length
    ? [...workspace, ...uploads.map((upload) => upload.file)]
    : workspace;
  const keyOf = (file: ChatAttachmentFile) =>
    uploads?.find((upload) => upload.file === file)?.localId ??
    pathOf(file) ??
    file.fileAssetId ??
    file.fileId ??
    file.id;
  const [open, setOpen] = React.useState<ChatAttachmentFile | 'all' | null>(
    null,
  );
  const { t } = useChatkitTranslation();
  const { theme } = useTheme();
  const strip = React.useRef<HTMLDivElement>(null);
  const [capacity, setCapacity] = React.useState(3);
  React.useLayoutEffect(() => {
    const el = strip.current;
    if (!el) return;
    function measure(node: HTMLDivElement) {
      const style = getComputedStyle(node);
      const unit = parseFloat(style.fontSize) || 14;
      const width = node.clientWidth / unit;
      setCapacity(width >= 39 ? 3 : width >= 26 ? 2 : width >= 13 ? 1 : 0);
    }
    measure(el);
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => measure(el));
    observer.observe(el);
    return () => observer.disconnect();
  }, [theme.density]);
  const visible = files.slice(0, capacity);
  const remaining = files.length - visible.length;
  const allLabel = t('workbench.composer.viewAll', { total: files.length });
  const label = (file: ChatAttachmentFile) =>
    file.originalName?.split('/').pop() ||
    pathOf(file)?.split('/').pop() ||
    t('workbench.composer.file');
  const remove = (file: ChatAttachmentFile) => (
    <button
      type="button"
      className="floating-file-remove rounded-chat-item"
      aria-label={t('workbench.composer.removeFile', { name: label(file) })}
      onClick={() => {
        const upload = uploads?.find((item) => item.file === file);
        if (upload) upload.remove();
        else onRemove(file);
      }}
    >
      <X />
    </button>
  );
  function list(active?: ChatAttachmentFile) {
    if (open !== (active ?? 'all')) return null;
    const counts = new Map<string, number>();
    for (const file of files)
      counts.set(label(file), (counts.get(label(file)) ?? 0) + 1);
    return (
      <PopoverContent
        side="top"
        align="start"
        collisionPadding={8}
        aria-label={allLabel}
        style={getSurfaceThemeStyle(theme)}
        className="floating-file-list rounded-chat-panel"
      >
        <h3>{t('workbench.composer.files', { total: files.length })}</h3>
        <div className="min-h-0 overflow-y-auto overscroll-contain">
          {files.map((file) => {
            const name = label(file);
            const path = pathOf(file);
            const duplicate = (counts.get(name) ?? 0) > 1;
            return (
              <div className="flex items-start" key={keyOf(file)}>
                <details
                  className="min-w-0 flex-1"
                  open={file === active || undefined}
                >
                  <summary className="rounded-chat-item" title={path || name}>
                    <FileIcon name={name} />
                    <span className="min-w-0 flex-1 truncate">
                      {name}
                      {duplicate && path && (
                        <small className="block truncate text-muted-foreground">
                          {path.split('/').at(-2)}
                        </small>
                      )}
                    </span>
                    <ChevronDown />
                  </summary>
                  <div className="floating-file-path text-muted-foreground">
                    {path ?? file.mimeType ?? name}
                  </div>
                </details>
                {remove(file)}
              </div>
            );
          })}
        </div>
      </PopoverContent>
    );
  }
  return (
    <div ref={strip} data-slot="floating-files">
      {visible.map((file) => {
        const name = label(file);
        const dot = name.lastIndexOf('.');
        const split = dot > 0 && name.length - dot <= 8;
        return (
          <div
            className="floating-file rounded-chat-item bg-muted"
            data-slot="workspace-file-reference"
            key={keyOf(file)}
          >
            <Popover
              open={open === file}
              onOpenChange={(next) => setOpen(next ? file : null)}
            >
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="rounded-chat-item"
                  title={pathOf(file) ?? name}
                  aria-label={t('workbench.composer.viewFile', { name })}
                >
                  <FileIcon name={name} />
                  <span className="flex min-w-0">
                    <span className="truncate">
                      {split ? name.slice(0, dot) : name}
                    </span>
                    {split && <span>{name.slice(dot)}</span>}
                  </span>
                </button>
              </PopoverTrigger>
              {list(file)}
            </Popover>
            {remove(file)}
          </div>
        );
      })}
      {remaining > 0 && (
        <Popover
          open={open === 'all'}
          onOpenChange={(next) => setOpen(next ? 'all' : null)}
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              className="floating-file-count rounded-chat-item bg-muted"
              title={allLabel}
              aria-label={allLabel}
            >
              {capacity > 0 ? (
                `+${remaining}`
              ) : (
                <>
                  <Paperclip />
                  <span className="truncate">
                    {t('workbench.composer.files', { total: files.length })}
                  </span>
                  <ChevronDown />
                </>
              )}
            </button>
          </PopoverTrigger>
          {list()}
        </Popover>
      )}
    </div>
  );
}
