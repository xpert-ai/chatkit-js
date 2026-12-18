import * as React from 'react';
import {
  parseResourceCard,
  type TMessageContentResourceCard,
} from '@xpert-ai/chatkit-types';
import type { ChatGroupSnapshot } from '@xpert-ai/xpert-sdk';
import { Button } from '../ui/button';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import type { ResourceCardActions } from '../../resource-cards/types';
import type { ExecuteResourceAction } from '../../resource-cards/gateway';
import { useResourceCardGateway } from '../../resource-cards/useResourceCardGateway';

export type RecordActions = {
  group: ChatGroupSnapshot;
  execute: ExecuteResourceAction;
  append: (text: string) => void;
};
type Pending = {
  recipientId: string;
  revision: number;
  text: string;
  ticket: string;
};
type RecordProps = {
  actions: RecordActions;
  card: TMessageContentResourceCard;
  messageId: string;
  position?: string;
  open: ResourceCardActions['openResourceCard'];
};

export function GroupRecord(props: RecordProps) {
  const { group } = props.actions;
  return (
    <RecordPanel
      key={JSON.stringify([
        group.id,
        group.viewerParticipantId,
        group.xpertId,
        props.messageId,
        props.card.id,
        props.card.data.revision,
        props.card.data.actions,
      ])}
      {...props}
    />
  );
}

const row = 'flex flex-wrap items-center gap-[var(--density-gap,0.5rem)]';

function RecordPanel({
  actions,
  card,
  messageId,
  position,
  open,
}: RecordProps) {
  const { t } = useChatkitTranslation();
  const [pending, setPending] = React.useState<Pending>();
  const [choosing, choose] = React.useState(false);
  const [summary, setSummary] = React.useState('');
  const { group } = actions;
  const { offers, busy, notice, stale, run, setNotice } =
    useResourceCardGateway({
      scope: { groupId: group.id, assistantId: group.xpertId },
      viewer: group.viewerParticipantId,
      execute: actions.execute,
      card,
      messageId,
    });
  const active = React.useRef(actions);
  active.current = actions;
  const recipients = group.members.filter(
    (m) => m.active && m.kind === 'assistant',
  );
  const recipient = recipients.find((m) => m.id === pending?.recipientId);
  const unavailable = t('resourceCard.unavailable');

  React.useEffect(() => {
    if (pending && !recipient) {
      setPending(undefined);
      setNotice(unavailable);
    }
  }, [pending, recipient, unavailable, setNotice]);

  React.useEffect(() => {
    if (!summary && !pending) return;
    const clear = () => {
      setSummary('');
      setPending(undefined);
    };
    const expiry = window.setTimeout(clear, 60000);
    document.addEventListener('visibilitychange', clear);
    return () => {
      window.clearTimeout(expiry);
      document.removeEventListener('visibilitychange', clear);
    };
  }, [summary, pending]);

  function refresh(navigate: boolean) {
    setSummary('');
    choose(false);
    void run({ operation: 'refresh' }, async ({ data }) => {
      if (!navigate) {
        if (typeof data?.text !== 'string' || !data.text)
          return setNotice(unavailable);
        setSummary(data.text);
        setNotice('');
        return;
      }
      const refreshed = parseResourceCard({ ...card.data, open: data?.open });
      if (
        !refreshed?.open.selectionId ||
        refreshed.open.target !== 'workbench.view' ||
        !open
      )
        return setNotice(unavailable);
      const opened = await open({ ...card, data: refreshed }, messageId);
      setNotice(opened.success ? '' : unavailable);
    });
  }

  function quote() {
    choose(false);
    setSummary('');
    void run({ operation: 'quote' }, ({ data }) => {
      if (typeof data?.text !== 'string' || !data.text)
        return setNotice(unavailable);
      active.current.append(data.text);
      setNotice(t('resourceCard.actions.added'));
    });
  }

  function review(recipientId: string) {
    setSummary('');
    void run({ operation: 'review', recipientId }, ({ data, revision }) => {
      const member = active.current.group.members.find(
        (m) => m.id === recipientId && m.kind === 'assistant' && m.active,
      );
      if (
        !member ||
        typeof data?.text !== 'string' ||
        !data.text ||
        typeof data.ticket !== 'string' ||
        !data.ticket ||
        revision === undefined
      )
        return setNotice(unavailable);
      setPending({
        recipientId,
        text: data.text,
        ticket: data.ticket,
        revision,
      });
      setNotice('');
      choose(false);
    });
  }

  function confirm() {
    if (!pending || !recipient) return;
    // The grant is single-use even when the response cannot be observed.
    setPending(undefined);
    void run(
      {
        operation: 'confirm',
        recipientId: pending.recipientId,
        ticket: pending.ticket,
        revision: pending.revision,
      },
      ({ data }) => {
        if (typeof data?.messageId !== 'string' || !data.messageId)
          setNotice(t('resourceCard.actions.unknown'));
        else setNotice(t('resourceCard.actions.accepted'));
      },
    );
  }

  return (
    <section
      data-testid="group-record"
      className="flex flex-col gap-[var(--density-gap,0.5rem)] rounded-chat-panel border border-border bg-card p-[var(--density-padding,1rem)] text-card-foreground"
      aria-busy={busy}
    >
      <div className={row + ' justify-between'}>
        <div className="font-medium">
          {t('group.snapshotResource.record')} {position}
        </div>
        {!pending && offers.refresh && (
          <Button
            size="sm"
            variant="ghost"
            disabled={!offers.refresh.enabled || busy}
            aria-expanded={!!summary}
            onClick={() => (summary ? setSummary('') : refresh(false))}
          >
            {summary
              ? t('group.snapshotResource.hideSummary')
              : offers.refresh.label}
          </Button>
        )}
      </div>
      {summary && (
        <p
          data-testid="record-summary"
          className="break-words rounded-chat-item bg-muted p-[var(--density-padding,1rem)] text-sm text-muted-foreground"
          aria-live="polite"
        >
          {summary}
        </p>
      )}
      <div className="text-xs text-muted-foreground">
        {t('group.snapshotResource.hint')}
      </div>
      {!pending && (
        <div className={row}>
          {offers.refresh && open && (
            <Button
              size="sm"
              variant="outline"
              disabled={!offers.refresh.enabled || busy}
              onClick={() => refresh(true)}
            >
              {t('group.snapshotResource.inspect')}
            </Button>
          )}
          {offers.quote && (
            <Button
              size="sm"
              variant="outline"
              disabled={!offers.quote.enabled || busy || stale}
              onClick={quote}
            >
              {offers.quote.label}
            </Button>
          )}
          {offers.review && offers.confirm && (
            <Button
              size="sm"
              variant="outline"
              disabled={
                !offers.review.enabled ||
                !offers.confirm.enabled ||
                !recipients.length ||
                busy ||
                stale
              }
              aria-expanded={choosing}
              onClick={() => choose(!choosing)}
            >
              {offers.review.label}
            </Button>
          )}
        </div>
      )}
      {choosing && !stale && (
        <div className={row}>
          {recipients.map((m) => (
            <Button
              key={m.id}
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => review(m.id)}
            >
              {m.name}
            </Button>
          ))}
        </div>
      )}
      {pending && recipient && offers.confirm && (
        <div className="flex flex-col gap-[var(--density-gap,0.5rem)] border-t border-border pt-[var(--density-gap,0.5rem)]">
          <div className="font-medium">
            {t('group.snapshotResource.to', { name: recipient.name })}
          </div>
          <p>{pending.text}</p>
          <div className={row}>
            <Button
              size="sm"
              disabled={busy || !offers.confirm.enabled || stale}
              onClick={confirm}
            >
              {offers.confirm.label}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => setPending(undefined)}
            >
              {t('group.snapshotResource.cancel')}
            </Button>
          </div>
        </div>
      )}
      {notice && (
        <p role="status" className="text-xs text-muted-foreground">
          {notice}
        </p>
      )}
    </section>
  );
}
