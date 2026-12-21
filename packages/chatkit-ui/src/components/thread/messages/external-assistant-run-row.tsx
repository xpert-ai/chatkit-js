import * as React from 'react';
import {
  Bot,
  ChevronRight,
} from '@xpert-ai/chatkit-primitives/components/ui/icons';
import type { AgentRunInfo } from '../../../lib/agent-runs';
import {
  getAgentRunDuration,
  getAgentRunTitle,
  isRunningRunStatus,
} from '../../../lib/agent-run-render-tree';
import { useChatkitTranslation } from '../../../i18n/useChatkitTranslation';
import { cn } from '../../../lib/utils';
import { formatStepDuration, getAgentRunStatusConfig } from './agent-run-group';
import { ChatkitAvatar } from '../../ui/chatkit-avatar';
import { ExternalAssistantCancelButton } from './external-assistant-cancel-button';
import { resolveExternalAssistantAvatar } from './external-assistant-avatar';

export function ExternalAssistantAvatar({
  info,
  className,
}: {
  info: AgentRunInfo;
  className?: string;
}) {
  const { t } = useChatkitTranslation();
  const avatar = resolveExternalAssistantAvatar(info);
  return avatar ? (
    <ChatkitAvatar
      avatar={avatar}
      label={getAgentRunTitle(info, t('message.agentRun.defaultTitle')) ?? ''}
      className={cn('size-5 shrink-0', className)}
    />
  ) : (
    <Bot
      className={cn('size-4 shrink-0 text-muted-foreground', className)}
      aria-hidden="true"
    />
  );
}

export function SubAgentReplySource({
  info,
  onOpen,
}: {
  info: AgentRunInfo;
  onOpen: (id: string) => void;
}) {
  const { t } = useChatkitTranslation();
  const name = getAgentRunTitle(info, t('message.agentRun.defaultTitle'));
  const label = t('workbench.externalAssistants.replyFrom', { name });
  return (
    <button
      type="button"
      data-sub-agent-reply={info.id}
      onClick={() => onOpen(info.id)}
      aria-label={label}
      title={t('workbench.externalAssistants.openRun', { name })}
      className="inline-flex min-w-0 max-w-full items-center gap-2 rounded-chat-item px-1.5 py-1 text-sm text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <ExternalAssistantAvatar info={info} />
      <span className="truncate">{label}</span>
      <ChevronRight aria-hidden="true" className="size-3.5 shrink-0" />
    </button>
  );
}

export function AgentRunStatus({ info }: { info: AgentRunInfo }) {
  const { t } = useChatkitTranslation();
  const [now, setNow] = React.useState(Date.now);
  const running = isRunningRunStatus(info.status);
  React.useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [running]);
  const config = getAgentRunStatusConfig(
    info.status,
    false,
    info.businessOutcome,
  );
  const StatusIcon = config.icon;
  const duration = getAgentRunDuration(info, now);
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground"
      role="status"
      title={info.businessOutcome?.message}
    >
      <StatusIcon
        className={cn(
          'h-3.5 w-3.5',
          config.iconClass,
          config.spin && 'animate-spin',
        )}
        aria-hidden="true"
      />
      {t(`message.agentRun.status.${config.labelKey}`, {
        defaultValue: info.status ?? config.labelKey,
      })}
      {duration !== null && (
        <>
          <span className="tabular-nums">{formatStepDuration(duration)}</span>
        </>
      )}
    </span>
  );
}

export function ExternalAssistantRunRow({
  info,
  onOpen,
  onCancel,
  cancelPending,
  cancelRequested,
}: {
  info: AgentRunInfo;
  onOpen: (id: string) => void;
  onCancel?: () => void;
  cancelPending?: boolean;
  cancelRequested?: boolean;
}) {
  const { t } = useChatkitTranslation();
  const title = getAgentRunTitle(info, t('message.agentRun.defaultTitle'));
  return (
    <div
      className="flex min-w-0 items-center gap-2"
      data-agent-call-id={info.id}
      data-invocation-kind={info.invocationKind}
    >
      <button
        type="button"
        onClick={() => onOpen(info.id)}
        aria-label={t('workbench.externalAssistants.openRun', { name: title })}
        className="group flex min-w-0 flex-1 items-center gap-2 rounded-chat-item p-[calc(0.5rem*var(--chat-density-scale,1))] text-left text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ExternalAssistantAvatar info={info} />
        <span className="min-w-0 flex-1 truncate text-sm font-medium">
          {title}
        </span>
        <AgentRunStatus info={info} />
        <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
      </button>
      {onCancel &&
        info.invocationKind === 'external_assistant' &&
        isRunningRunStatus(info.status) && (
          <ExternalAssistantCancelButton
            name={title ?? ''}
            onCancel={onCancel}
            pending={cancelPending}
            requested={cancelRequested}
          />
        )}
    </div>
  );
}
