import { useEffect, useState } from 'react';
import type { ChatKitAIMessage } from '../../../providers/stream/types';
import { useChatkitTranslation } from '../../../i18n/useChatkitTranslation';

/** Only timestamps belonging to this run may seed the turn's clock. */
export function getRunStartedAt(
  messages: ChatKitAIMessage[],
  runId: string | null,
): number | null {
  if (!runId) return null;
  const executionTimes: number[] = [];
  const messageTimes: number[] = [];
  const add = (times: number[], value?: string) => {
    const time = value ? Date.parse(value) : NaN;
    if (Number.isFinite(time)) times.push(time);
  };
  for (const message of messages) {
    for (const run of message.agentRuns ?? []) {
      if (run.id === runId || (run.isRoot && run.runId === runId)) {
        add(executionTimes, run.startedAt ?? run.createdAt);
      }
    }
    if (message.executionId === runId) add(messageTimes, message.createdAt);
  }
  const times = executionTimes.length ? executionTimes : messageTimes;
  return times.length ? Math.min(...times) : null;
}

type RunClock = {
  scope: string | null;
  runId: string | null;
  startedAt: number;
};

export function useRunningPlaceholder({
  scope,
  runId,
  startedAt,
  running,
  enabled,
  placeholder,
}: Omit<RunClock, 'startedAt'> & {
  startedAt: number | null;
  running: boolean;
  enabled: boolean;
  placeholder: string;
}) {
  const { t } = useChatkitTranslation();
  const [clock, setClock] = useState<RunClock | null>(null);
  const [now, setNow] = useState(Date.now);
  // Observe turns even outside fullscreen; changing presentation must not reset time.
  useEffect(() => {
    if (!running) {
      setClock((previous) =>
        runId && previous?.scope === scope && previous.runId === runId
          ? previous
          : null,
      );
      return;
    }
    const observedAt = Date.now();
    setClock((previous) => {
      const sameTurn =
        previous &&
        (previous.scope === scope || previous.scope === null) &&
        (previous.runId === runId || previous.runId === null);
      return {
        scope,
        runId,
        // A delayed first message must not restart a clock already observed locally.
        startedAt: sameTurn
          ? Math.min(previous.startedAt, startedAt ?? previous.startedAt)
          : (startedAt ?? observedAt),
      };
    });
    setNow(observedAt);
  }, [scope, runId, startedAt, running]);

  useEffect(() => {
    if (!enabled || !running) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [enabled, running]);

  if (!enabled || !running) return placeholder;
  const elapsed = Math.max(
    0,
    Math.floor((now - (clock?.startedAt ?? now)) / 1000),
  );
  const hours = Math.floor(elapsed / 3600);
  const minutes = Math.floor((elapsed % 3600) / 60);
  const seconds = elapsed % 60;
  const duration = [
    hours ? t('workbench.floatingChat.elapsedHours', { count: hours }) : null,
    hours || minutes
      ? t('workbench.floatingChat.elapsedMinutes', { count: minutes })
      : null,
    t('workbench.floatingChat.elapsedSeconds', { count: seconds }),
  ]
    .filter(Boolean)
    .join(' ');
  return t('workbench.floatingChat.processingElapsed', { duration });
}
