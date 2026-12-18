import { useMemo, type ReactNode } from 'react';
import { ResourceCardThumbnail } from './thumbnail';
import { cardStyles, ResourceStyles } from './styles';

/** Shared visual shell; resource protocols and authorization stay with their callers. */
export function ResourceCardLayout({
  title,
  css,
  icon,
  description,
  action,
  children,
  compact = false,
  dense = false,
  preview,
}: {
  title: string;
  css?: string;
  icon: ReactNode;
  description?: ReactNode;
  action: ReactNode;
  children?: ReactNode;
  /** A single delivered file keeps its navigation and download in the header. */
  compact?: boolean;
  dense?: boolean;
  preview?: ReactNode;
}) {
  const styles = useMemo(() => cardStyles(css), [css]);
  return (
    <div
      style={styles.card}
      className={
        '@container/resource-card min-w-0 rounded-chat-panel border border-border bg-card text-card-foreground ' +
        (dense
          ? 'px-[calc(var(--density-padding,1rem)*0.75)] py-[var(--density-gap,0.5rem)]'
          : 'p-[var(--density-padding,1rem)]')
      }
      data-testid="resource-card"
    >
      <div
        style={styles.header}
        className="flex items-center gap-[calc(var(--density-gap,0.5rem)*1.5)]"
      >
        {preview ??
          (compact ? (
            <ResourceCardThumbnail>{icon}</ResourceCardThumbnail>
          ) : (
            <div
              className="flex size-[max(1.5rem,calc(1.75rem*var(--density-spacing,1)))] shrink-0 items-center justify-center [&>*]:size-full! [&>*]:text-[length:max(1.5rem,calc(1.75rem*var(--density-spacing,1)))]!"
              aria-hidden="true"
            >
              {icon}
            </div>
          ))}
        <div className="min-w-0 flex-1">
          <div
            style={styles.title}
            className={
              compact || dense
                ? 'truncate font-medium'
                : 'line-clamp-2 [overflow-wrap:anywhere] font-medium'
            }
            title={title}
          >
            {title}
          </div>
          {description && (
            <div
              style={styles.description}
              className={
                compact
                  ? 'mt-1 truncate text-sm text-muted-foreground'
                  : dense
                    ? 'mt-1 line-clamp-2 [overflow-wrap:anywhere] text-sm text-muted-foreground @[26rem]/resource-card:line-clamp-1'
                    : 'mt-1 line-clamp-2 whitespace-normal [overflow-wrap:anywhere] text-sm text-muted-foreground'
              }
            >
              {description}
            </div>
          )}
        </div>
        {action}
      </div>
      <ResourceStyles.Provider value={styles}>
        {children}
      </ResourceStyles.Provider>
    </div>
  );
}
