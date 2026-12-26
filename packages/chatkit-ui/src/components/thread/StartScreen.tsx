import { useStarterActions } from '../../workbench/browser-preview/useStarterActions';
import * as React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowUpRight,
  BookOpen,
  Compass,
  Globe,
  HelpCircle,
  Lightbulb,
  PanelsTopLeft,
  Pencil,
  Search,
  Sparkles,
  Zap,
} from '@xpert-ai/chatkit-primitives/components/ui/icons';
import type { ChatKitOptions, IconName } from '@xpert-ai/chatkit-types';
import { cn } from '../../lib/utils';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import { ChatkitAvatar, type ChatkitAvatarData } from '../ui/chatkit-avatar';

type StartScreenOption = NonNullable<ChatKitOptions['startScreen']>;

export type StartScreenProps = {
  floating?: { hasDraft: boolean };
  startScreen?: StartScreenOption;
  assistantTitle?: string;
  assistantDescription?: string;
  assistantAvatar?: ChatkitAvatarData | null;
  showAvatar?: boolean;
  avatarMotionId?: string;
  onSelect?: (prompt: string) => void;
  disabled?: boolean;
  className?: string;
};

// Icon mapping for XpertIcon types used in start screen
function getIconComponent(icon?: IconName): React.ReactNode {
  const iconMap: Record<string, React.ReactNode> = {
    'circle-question': <HelpCircle size={20} />,
    lightbulb: <Lightbulb size={20} />,
    sparkle: <Sparkles size={20} />,
    write: <Pencil size={20} />,
    search: <Search size={20} />,
    globe: <Globe size={20} />,
    analytics: <PanelsTopLeft size={20} />,
    'book-open': <BookOpen size={20} />,
    compass: <Compass size={20} />,
    bolt: <Zap size={20} />,
  };

  return icon ? iconMap[icon] || iconMap['sparkle'] : iconMap['sparkle'];
}

export function StartScreen({
  floating,
  startScreen,
  assistantTitle,
  assistantDescription,
  assistantAvatar,
  showAvatar = false,
  avatarMotionId,
  onSelect,
  disabled = false,
  className,
}: StartScreenProps) {
  const { t } = useChatkitTranslation();
  const reducedMotion = useReducedMotion();
  const configuredTitle = assistantTitle?.trim();
  const greeting = startScreen?.greeting?.trim();
  const configuredDescription = assistantDescription?.trim();
  const title = configuredTitle;
  const description =
    configuredDescription ||
    (greeting && greeting !== configuredTitle
      ? greeting
      : !configuredTitle
        ? t('startScreen.greeting')
        : undefined);
  const floatingTitle = title || description || t('startScreen.greeting');
  const prompts = useStarterActions(startScreen?.prompts, onSelect);
  if (floating) {
    return (
      <div data-slot="floating-start">
        <h2>{floatingTitle}</h2>
        {!floating.hasDraft && prompts.length > 0 && (
          <div>
            {prompts.slice(0, 2).map((item, index) => (
              <button
                key={index}
                type="button"
                className="rounded-chat-item"
                disabled={disabled || item.unavailable}
                title={item.label}
                onClick={item.select}
              >
                <span className="truncate">{item.label}</span>
                <ArrowUpRight />
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }
  const hasStarterPrompts = prompts.length > 0;
  const hasPrompts =
    startScreen?.promptsLayout !== 'list' && prompts.length > 0;

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center px-4 py-5',
        className,
      )}
      data-slot="chatkit-start-screen"
    >
      {showAvatar && assistantAvatar && (
        <motion.div
          data-slot="chatkit-start-avatar"
          layoutId={!reducedMotion ? avatarMotionId : undefined}
          transition={{ layout: { duration: 0.34, ease: [0.22, 1, 0.36, 1] } }}
          className="mb-[18px] size-[76px] shrink-0"
        >
          <ChatkitAvatar
            avatar={assistantAvatar}
            label={title ?? description ?? t('startScreen.greeting')}
            className="size-full rounded-[23px] border border-border/30 shadow-sm"
            imageClassName="object-cover"
          />
        </motion.div>
      )}

      {/* Assistant identity */}
      <div className="w-full max-w-[540px] text-center">
        {title && (
          <h2 className="mb-2 text-[25px] font-semibold leading-[1.4] tracking-[-0.025em] text-foreground">
            {title}
          </h2>
        )}
        {description && !hasStarterPrompts && (
          <p className="mx-auto line-clamp-3 max-w-full text-sm leading-[1.5] text-muted-foreground">
            {description}
          </p>
        )}
      </div>

      {/* Prompt suggestions */}
      {hasPrompts && (
        <div className="mt-7 w-full max-w-[540px]">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {prompts.map((item, index) => (
              <button
                key={index}
                type="button"
                disabled={disabled || item.unavailable}
                onClick={item.select}
                className={cn(
                  'flex min-w-0 cursor-pointer items-start gap-[9px] rounded-[12px] border border-transparent bg-muted px-[14px] py-[14px] text-left text-xs leading-[1.5] text-card-foreground transition-colors duration-200',
                  'hover:bg-muted/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50',
                )}
              >
                <span
                  className="flex size-5 shrink-0 items-center justify-center text-[var(--success)] [&>svg]:size-4"
                  aria-hidden="true"
                >
                  {getIconComponent(item.icon)}
                </span>
                <span className="line-clamp-3 font-normal" title={item.label}>
                  {item.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default StartScreen;
