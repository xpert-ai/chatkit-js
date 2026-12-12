import {
  ArrowUp,
  Pause,
  Play,
  Square,
} from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { cn } from '../../lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from '../ui/tooltip';

export type SendButtonShortcut = {
  label: string;
  keys: string;
};

export type SendButtonProps = {
  disabled?: boolean;
  isLoading?: boolean;
  showStop?: boolean;
  stopDisabled?: boolean;
  onStop?: () => void;
  stopLabel?: string;
  stopIcon?: 'stop' | 'pause';
  showResume?: boolean;
  resumeDisabled?: boolean;
  onResume?: () => void;
  resumeLabel?: string;
  sendLabel?: string;
  shortcuts?: SendButtonShortcut[];
};

export function SendButton({
  disabled = false,
  isLoading = false,
  showStop = isLoading,
  stopDisabled = false,
  onStop,
  stopLabel = 'Stop',
  stopIcon = 'stop',
  showResume = false,
  resumeDisabled = false,
  onResume,
  resumeLabel = 'Resume',
  sendLabel = 'Send',
  shortcuts,
}: SendButtonProps) {
  if (showStop || showResume) {
    const label = showStop ? stopLabel : resumeLabel;
    const Icon = showStop ? (stopIcon === 'pause' ? Pause : Square) : Play;
    return (
      <button
        data-slot="composer-send-button"
        type="button"
        onClick={(event) => {
          // A synchronous runtime update may turn this same DOM button into
          // a submit button before the browser performs its default action.
          event.preventDefault();
          (showStop ? onStop : onResume)?.();
        }}
        disabled={showStop ? stopDisabled : resumeDisabled}
        className={cn(
          'flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-chat-item',
          'bg-foreground text-background',
          'transition-transform duration-150 ease-out',
          'hover:scale-105 active:scale-95',
          'disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100',
        )}
        aria-label={label}
        title={label}
      >
        <Icon
          size={14}
          fill="currentColor"
          stroke="currentColor"
          strokeWidth={0}
        />
      </button>
    );
  }

  const button = (
    <button
      data-slot="composer-send-button"
      type="submit"
      disabled={disabled}
      className={cn(
        'flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-chat-item',
        'bg-foreground text-background',
        'transition-all duration-150 ease-out',
        'hover:scale-105 active:scale-95',
        'disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100',
      )}
      aria-label={sendLabel}
    >
      <ArrowUp size={17} strokeWidth={2.5} />
    </button>
  );

  if (!shortcuts?.length || disabled) {
    return button;
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent
        side="top"
        sideOffset={10}
        hideArrow
        className={cn(
          'min-w-36 border border-border/70 bg-background px-3 py-2 text-foreground shadow-lg',
          'rounded-chat-panel',
        )}
      >
        <div className="space-y-1">
          {shortcuts.map((shortcut) => (
            <div
              key={`${shortcut.label}-${shortcut.keys}`}
              className="flex items-center justify-between gap-4 text-sm"
            >
              <span className="font-medium">{shortcut.label}</span>
              <kbd className="inline-flex min-w-16 items-center justify-center rounded-chat-item bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                {shortcut.keys}
              </kbd>
            </div>
          ))}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}

export default SendButton;
