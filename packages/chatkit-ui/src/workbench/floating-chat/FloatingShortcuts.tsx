import { useStarterActions } from '../browser-preview/useStarterActions';
import * as React from 'react';
import type { StartScreenPrompt } from '@xpert-ai/chatkit-types';
import {
  ArrowDownRight,
  ChevronDown,
  Search,
  Zap,
} from '@xpert-ai/chatkit-primitives/components/ui/icons';
import type { CommandShortcutsProps } from '../../components/chat/composer/ComposerCommandShortcuts';
import { Button } from '../../components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../../components/ui/popover';
import { resolveLocalizedText } from '../../i18n/localized-text';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import { getResourceCommandEntries } from '../../lib/resource-commands';
import { getSurfaceThemeStyle } from '../../lib/theme-surfaces';
import { useTheme } from '../../providers/Theme';

type Props = CommandShortcutsProps & {
  starters?: StartScreenPrompt[];
  onStarter: (prompt: string) => void;
  hasDraft: boolean;
  startersDisabled: boolean;
};
type Entry = {
  id: string;
  group: string;
  label: string;
  description?: string;
  keywords?: string;
  disabled: boolean;
  select: () => void;
  replacesDraft?: boolean;
};

export function FloatingShortcuts(props: Props) {
  const { t } = useChatkitTranslation();
  const { theme } = useTheme();
  const [open, setOpen] = React.useState(false);
  const selecting = React.useRef(false);
  const { workflow, resources, starters } = props;
  if (
    !workflow.commands.length &&
    !workflow.shortcutCommand &&
    !resources.length &&
    !starters?.length
  )
    return null;
  const title = t(
    workflow.shortcutCommand
      ? 'composer.promptWorkflows.scenarios'
      : 'workbench.composer.shortcuts',
  );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={title}
          title={title}
          data-slot="floating-shortcuts"
          className="pointer-events-auto rounded-chat-item"
        >
          <Zap />
          <span>{title}</span>
          <ChevronDown />
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="floating-command-menu rounded-chat-panel"
        side="top"
        align="start"
        collisionPadding={8}
        aria-label={title}
        style={getSurfaceThemeStyle(theme)}
        onCloseAutoFocus={(event) => {
          // Selection handlers restore the editor's caret, including workflow arguments.
          if (selecting.current) event.preventDefault();
          selecting.current = false;
        }}
      >
        <ShortcutPicker
          {...props}
          close={(selected) => {
            selecting.current = selected;
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

function ShortcutPicker({
  workflow,
  resources,
  onResource,
  onWorkflow,
  starters,
  onStarter,
  hasDraft,
  disabled,
  startersDisabled,
  close,
}: Props & { close: (selected: boolean) => void }) {
  const { t, i18n } = useChatkitTranslation();
  const [query, setQuery] = React.useState('');
  const [group, setGroup] = React.useState<string>();
  const [confirm, setConfirm] = React.useState<string>();
  const results = React.useRef<HTMLDivElement>(null);
  const starterActions = useStarterActions(starters, onStarter);
  const entries: Entry[] = [];
  const active = workflow.shortcutCommand;
  for (const scenario of active?.workflow?.scenarios ?? []) {
    entries.push({
      id: `scenario:${scenario.id}`,
      group: t('composer.promptWorkflows.scenarios'),
      label: scenario.label,
      description: scenario.args,
      disabled,
      select: () => workflow.chooseScenario(scenario.args),
    });
  }
  for (const command of workflow.commands) {
    const label =
      resolveLocalizedText(command.label, i18n.language) ?? command.name;
    // Only abbreviate tagged workflows with an explicit localized title prefix.
    const prefix =
      command.workflow?.tags?.length && label.includes(' · ')
        ? label.split(' · ')[0]
        : undefined;
    entries.push({
      id: command.id,
      group: prefix || t('workbench.composer.commands'),
      label:
        prefix && label.length > prefix.length + 3
          ? label.slice(prefix.length + 3)
          : label,
      keywords: [
        command.name,
        command.category,
        ...(command.workflow?.tags ?? []),
      ].join(' '),
      description:
        resolveLocalizedText(command.description, i18n.language) ??
        command.argsHint,
      disabled,
      select: () => {
        workflow.selectShortcut(command);
        onWorkflow();
      },
    });
  }
  for (const entry of getResourceCommandEntries(resources, i18n.language)) {
    entries.push({
      id: entry.id,
      group: t('workbench.composer.resources'),
      label: entry.label,
      keywords: entry.name,
      description: entry.description,
      disabled,
      select: () => onResource(entry.item, entry.subcommand),
    });
  }
  starterActions.forEach((starter, index) =>
    entries.push({
      id: `starter:${index}`,
      group: t('workbench.composer.examples'),
      label: starter.label,
      disabled: startersDisabled || starter.unavailable,
      select: starter.select,
      replacesDraft: hasDraft && !starter.link,
    }),
  );
  const groups = Array.from(new Set(entries.map((entry) => entry.group)));
  const selected = group && groups.includes(group) ? group : groups[0];
  const needle = query.trim().toLowerCase();
  const matching = entries.filter((entry) =>
    needle
      ? [entry.group, entry.label, entry.keywords]
          .join(' ')
          .toLowerCase()
          .includes(needle)
      : entry.group === selected,
  );
  const pending = entries.find((entry) => entry.id === confirm);
  function choose(entry: Entry) {
    if (entry.disabled) return;
    if (entry.replacesDraft && confirm !== entry.id) {
      setConfirm(entry.id);
      return;
    }
    close(true);
    entry.select();
  }
  if (pending)
    return (
      <div className="floating-replace">
        <p>{t('workbench.composer.replace')}</p>
        <div className="flex flex-wrap justify-end gap-(--density-gap)">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => close(false)}
          >
            {t('workbench.composer.keep')}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={pending.disabled}
            onClick={() => choose(pending)}
          >
            {t('workbench.composer.useExample')}
          </Button>
        </div>
      </div>
    );
  const hint = t('workbench.composer.search');
  return (
    <div
      className="flex min-h-0 flex-col"
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        const buttons = Array.from(
          results.current?.querySelectorAll<HTMLButtonElement>(
            'button:enabled',
          ) ?? [],
        );
        const current = buttons.findIndex((button) => button === event.target);
        if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
          event.preventDefault();
          buttons[0]?.click();
        } else if (
          (event.key === 'ArrowUp' || event.key === 'ArrowDown') &&
          buttons.length
        ) {
          event.preventDefault();
          const index =
            event.key === 'ArrowDown'
              ? current + 1
              : current < 0
                ? buttons.length - 1
                : current - 1;
          buttons[(index + buttons.length) % buttons.length]?.focus();
        }
      }}
    >
      <label className="floating-search">
        <Search />
        <input
          type="search"
          aria-label={hint}
          placeholder={hint}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            results.current?.scrollTo?.(0, 0);
          }}
        />
      </label>
      {!needle && groups.length > 1 && (
        <div className="floating-categories rounded-chat-item bg-muted">
          {groups.map((name) => (
            <button
              type="button"
              key={name}
              className="rounded-chat-item"
              aria-pressed={name === selected}
              onClick={() => {
                setGroup(name);
                results.current?.scrollTo?.(0, 0);
              }}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      <div
        className="floating-results min-h-0 overflow-y-auto overscroll-contain"
        ref={results}
      >
        {matching.map((entry) => {
          const label = needle
            ? `${entry.group} · ${entry.label}`
            : entry.label;
          const title =
            entry.description && entry.description !== entry.label
              ? `${label}\n${entry.description}`
              : label;
          return (
            <button
              key={entry.id}
              type="button"
              className="rounded-chat-item"
              title={title}
              disabled={entry.disabled}
              onClick={() => choose(entry)}
            >
              <span className="min-w-0 truncate">{label}</span>
              <ArrowDownRight />
            </button>
          );
        })}
        {!matching.length && (
          <p className="text-muted-foreground">
            {t('workbench.composer.noResults')}
          </p>
        )}
      </div>
    </div>
  );
}
