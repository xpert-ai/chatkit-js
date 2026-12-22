import { Fieldset } from '@xpert-ai/chatkit-primitives';
import {
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  A2UIProvider,
  useA2UI,
  type A2UIActionEvent,
} from '@xpert-ai/a2ui-react';
import { HTTPError } from '@xpert-ai/xpert-sdk';
import {
  encodeWidgetAgentAction,
  findWidgetAgentAction,
  WIDGET_ACTION_MAX_LENGTH,
} from '@xpert-ai/chatkit-types';
import { StreamContext } from '../../../providers/stream/context';
import { useChatkitTranslation } from '../../../i18n/useChatkitTranslation';

type WidgetActionsProps = {
  messageId: string;
  widgetId?: string;
  widgetName?: string;
  surfaceId?: string;
  serverActions?: string[];
  agentActions?: string[];
  requiresIdleThread?: boolean;
  children: ReactNode;
};

export function WidgetActions({
  messageId,
  widgetId,
  widgetName,
  surfaceId,
  serverActions = [],
  agentActions = [],
  requiresIdleThread,
  children,
}: WidgetActionsProps) {
  const stream = useContext(StreamContext);
  const { sendAction } = useA2UI();
  const { t } = useChatkitTranslation();
  const [error, setError] = useState('');
  const [submission, setSubmission] = useState<{ buttonId?: string } | null>(
    null,
  );
  const submitting = submission !== null;
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [sent, setSent] = useState(false);
  const pending = useRef(false);
  const threadId = stream?.threadId;
  const waitForIdle = Boolean(requiresIdleThread && stream?.isLoading);
  const submitted =
    sent ||
    Boolean(
      findWidgetAgentAction(stream?.messages ?? [], {
        messageId,
        widgetId,
        surfaceId,
      }),
    );
  const scope = useRef<object | null>(null);

  useLayoutEffect(() => {
    scope.current = {};
    pending.current = false;
    setSubmission(null);
    setSent(false);
    setRefreshFailed(false);
    setError('');
    return () => {
      scope.current = null;
    };
  }, [threadId, messageId, widgetId, widgetName, surfaceId]);

  async function readWidget(origin: object | null) {
    if (!stream || !threadId || !widgetId || !origin) return;
    try {
      await stream.refreshWidget(threadId, messageId, widgetId, () => origin === scope.current);
      if (origin === scope.current) setRefreshFailed(false);
    } catch {
      // The action already committed. Retry only the read, never the action.
      if (origin === scope.current) setRefreshFailed(true);
    }
  }

  async function dispatch(action: A2UIActionEvent, buttonId?: string) {
    const toServer = serverActions.includes(action.actionId);
    const toAgent = !toServer && agentActions.includes(action.actionId);
    if (!toServer && !toAgent) {
      sendAction(action);
      return;
    }
    if (
      !stream ||
      !threadId ||
      !widgetId ||
      waitForIdle ||
      pending.current ||
      submitted
    )
      return;
    const origin = scope.current;
    // The ref blocks a second click before React renders the disabled fieldset.
    // Keep the clicked button busy through any server-requested thread refresh.
    pending.current = true;
    setSubmission({ buttonId });
    setError('');
    try {
      if (toAgent) {
        const input = encodeWidgetAgentAction({
          name: action.actionId,
          messageId,
          widgetId,
          widgetName,
          surfaceId,
          timestamp: new Date().toISOString(),
          context: action.context ?? {},
        });
        if (input.length > WIDGET_ACTION_MAX_LENGTH)
          throw new Error(t('widget.actionTooLarge'));
        await stream.submit(
          { input: { input } },
          {
            threadId,
            ...(stream.isLoading ? { followUpMode: 'queue' as const } : {}),
            onRunAccepted: () => {
              if (origin === scope.current) setSent(true);
            },
          },
        );
        return;
      }
      const result = await stream.client.threads.submitWidgetAction(threadId, {
        messageId,
        widgetId,
        action: action.actionId,
        context: action.context,
      });
      if (origin !== scope.current) return;
      if (result.refresh === 'thread') await stream.loadThread(threadId);
      else if (result.refresh === 'widget') await readWidget(origin);
    } catch (err) {
      if (origin !== scope.current) return;
      setError(actionErrorMessage(err, t('widget.actionFailed')));
      // A stale revision invalidates the buttons. Read the bound message only,
      // even during an active answer. Never resubmit a user's decision.
      if (toServer && err instanceof HTTPError && err.status === 409)
        await readWidget(origin);
    } finally {
      if (origin === scope.current) {
        pending.current = false;
        setSubmission(null);
      }
    }
  }

  return (
    <A2UIProvider
      onAction={dispatch}
      buttonActions={{ pendingId: submission?.buttonId, dispatch }}
    >
      <Fieldset
        disabled={
          !threadId || !widgetId || waitForIdle || submitting || submitted || refreshFailed
        }
        aria-busy={submitting}
        className="min-w-0"
      >
        {children}
      </Fieldset>
      {agentActions.length > 0 && (
        <p role="status" className="text-xs text-muted-foreground">
          {t(submitted ? 'widget.actionSent' : 'widget.actionStartsTurn')}
        </p>
      )}
      {refreshFailed && (
        <div role="alert" className="text-sm text-destructive">
          {t('widget.refreshFailed')}{' '}
          <button type="button" className="underline" disabled={submitting} onClick={async () => {
            if (pending.current) return;
            const origin = scope.current;
            pending.current = true;
            setSubmission({});
            await readWidget(origin);
            if (origin === scope.current) {
              pending.current = false;
              setSubmission(null);
            }
          }}>{t('widget.refresh')}</button>
        </div>
      )}
      {error && (
        <div role="alert" className="text-sm text-destructive">
          {error}
        </div>
      )}
    </A2UIProvider>
  );
}

function actionErrorMessage(error: unknown, fallback: string) {
  if (!(error instanceof HTTPError))
    return error instanceof Error ? error.message : fallback;
  try {
    const body: unknown = JSON.parse(error.text);
    if (
      body &&
      typeof body === 'object' &&
      'message' in body &&
      typeof body.message === 'string'
    )
      return body.message;
  } catch {
    // Proxies can return a non-JSON error page.
  }
  return fallback;
}
