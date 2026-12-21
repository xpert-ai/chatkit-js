import * as React from 'react';
import type { XpertExtensionViewManifest } from '@xpert-ai/xpert-sdk';
import {
  PanelsTopLeft,
  Search,
} from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { IconDefinitionRenderer } from '../components/ui/icon-definition';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../components/ui/popover';
import { useChatkitTranslation } from '../i18n/useChatkitTranslation';
import { resolveManifestText } from './manifest-text';
import { useTheme } from '../providers/Theme';
import { getDensitySpacing } from '../lib/theme-surfaces';
import { Input } from '../components/ui/input';
import { cn } from '../lib/utils';

export type WorkbenchViewMenuProps = {
  views: XpertExtensionViewManifest[];
  locale: string;
  onSelect: (key: string) => void;
  openedViewKeys?: string[];
  children: React.ReactElement;
};

export function WorkbenchViewMenu({
  views,
  locale,
  onSelect,
  openedViewKeys = [],
  children,
}: WorkbenchViewMenuProps) {
  const { t } = useChatkitTranslation();
  const theme = useTheme({ optional: true });
  const iconSize = Math.max(
    16,
    20 * getDensitySpacing(theme?.theme.density ?? 'normal').spacing,
  );
  const [open, setOpen] = React.useState(false);
  const closeTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const keyboardOpen = React.useRef(false);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const contentRef = React.useRef<HTMLDivElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const firstViewRef = React.useRef<HTMLButtonElement>(null);
  const titleId = React.useId();
  const [query, setQuery] = React.useState('');

  const cancelClose = () => clearTimeout(closeTimer.current);
  const close = () => {
    cancelClose();
    setOpen(false);
  };
  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = setTimeout(() => {
      if (!contentRef.current?.contains(document.activeElement)) setOpen(false);
    }, 150);
  };
  React.useEffect(() => () => clearTimeout(closeTimer.current), []);
  React.useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const visibleViews = React.useMemo(() => {
    const needle = query.trim().toLocaleLowerCase(locale);
    if (!needle) return views;
    return views.filter((view) => {
      const label = resolveManifestText(
        view.workbench?.menu?.label ?? view.title,
        view.key,
        locale,
      );
      const description = resolveManifestText(view.description, '', locale);
      return `${label} ${description} ${view.key}`
        .toLocaleLowerCase(locale)
        .includes(needle);
    });
  }, [locale, query, views]);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
      }}
    >
      <PopoverTrigger
        asChild
        ref={triggerRef}
        onPointerEnter={(event) => {
          if (event.pointerType === 'touch') return;
          cancelClose();
          keyboardOpen.current = false;
          setOpen(true);
        }}
        onPointerLeave={scheduleClose}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown') return;
          event.preventDefault();
          cancelClose();
          keyboardOpen.current = true;
          setOpen(true);
        }}
        // The child keeps its direct-click workbench action.
        onClick={(event) => event.preventDefault()}
      >
        {children}
      </PopoverTrigger>
      <PopoverContent
        ref={contentRef}
        side="bottom"
        align="end"
        sideOffset={8}
        collisionPadding={12}
        aria-labelledby={titleId}
        className="w-72 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-chat-panel border-border/60 p-[calc(0.25rem*var(--chat-density-scale,1))] shadow-lg"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          if (keyboardOpen.current) searchRef.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (keyboardOpen.current) triggerRef.current?.focus();
          keyboardOpen.current = false;
        }}
        onPointerEnter={cancelClose}
        onPointerLeave={scheduleClose}
        onFocusCapture={cancelClose}
        onBlurCapture={scheduleClose}
      >
        <span id={titleId} className="sr-only">
          {t('workbench.views')}
        </span>
        <div className="pb-[calc(0.375rem*var(--chat-density-scale,1))]">
          <div className="flex items-center gap-[calc(0.5rem*var(--chat-density-scale,1))] rounded-chat-item border border-transparent px-[calc(0.5rem*var(--chat-density-scale,1))] focus-within:border-ring">
            <span className="flex size-[calc(1.5rem*var(--chat-density-scale,1))] shrink-0 items-center justify-center">
              <Search
                size={iconSize}
                className="shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </span>
            <Input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onPointerEnter={cancelClose}
              aria-label={t('workbench.viewSearch')}
              placeholder={t('workbench.viewSearch')}
              autoComplete="off"
              spellCheck={false}
              className="h-8 min-w-0 appearance-none rounded-none border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
            />
          </div>
        </div>
        {/* Keep scrollbar space on the right so headings and item icons share a left edge. */}
        <div className="max-h-72 space-y-[calc(0.125rem*var(--chat-density-scale,1))] overflow-y-auto overscroll-contain [scrollbar-gutter:stable] [scrollbar-width:thin]!">
          {visibleViews.map((view, index) => {
            const label = resolveManifestText(
              view.workbench?.menu?.label ?? view.title,
              view.key,
              locale,
            );
            return (
              <button
                key={view.key}
                ref={index === 0 ? firstViewRef : undefined}
                type="button"
                title={label}
                className={cn(
                  'flex w-full items-center gap-[calc(0.5rem*var(--chat-density-scale,1))] rounded-chat-item px-[calc(0.5rem*var(--chat-density-scale,1))] py-[calc(0.25rem*var(--chat-density-scale,1))] text-left text-sm transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                  openedViewKeys.includes(view.key) && 'bg-muted/50',
                )}
                onClick={() => {
                  close();
                  onSelect(view.key);
                }}
              >
                <span className="flex size-[calc(1.5rem*var(--chat-density-scale,1))] shrink-0 items-center justify-center">
                  <IconDefinitionRenderer
                    icon={view.workbench?.menu?.icon ?? view.icon}
                    size={iconSize}
                    fallback={
                      <PanelsTopLeft
                        size={iconSize}
                        className="shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    }
                  />
                </span>
                <span className="min-w-0 truncate">{label}</span>
                {openedViewKeys.includes(view.key) && (
                  <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                    {t('workbench.opened')}
                  </span>
                )}
              </button>
            );
          })}
          {!visibleViews.length && (
            <p className="px-2 py-3 text-sm text-muted-foreground">
              {t('workbench.noViewMatches')}
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function WorkbenchViewsIcon({ count }: { count: number }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M7 17H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v1"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <rect
        x="7"
        y="7"
        width="14"
        height="14"
        rx="3.5"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      {count > 0 && (
        <text
          x="14"
          y="14.5"
          textAnchor="middle"
          dominantBaseline="central"
          fill="currentColor"
          fontSize={count > 99 ? 7 : count > 9 ? 8.5 : 11}
          fontWeight="500"
        >
          {count > 99 ? '99+' : count}
        </text>
      )}
    </svg>
  );
}
