import * as React from 'react';
import {
  countFileChangeLines,
  fileChangeRangeKey,
  type ChatFileChange,
  type FileChangeLineStats,
} from '@xpert-ai/chatkit-types';
import StreamContext from '../../../../../providers/Stream';
import { createFileChangeReview } from '../../../../../workbench/file-review/file-change-review';

/** Read immutable per-call reports, not the net change for the whole message. */
export function useToolFileLineStats(
  changes: ChatFileChange[],
  enabled: boolean,
) {
  const stream = React.useContext(StreamContext);
  const client = stream?.client;
  const conversationId = stream?.conversationId;
  const key = JSON.stringify([
    conversationId,
    changes.map(({ workspacePath, resource }) => [
      workspacePath,
      resource && fileChangeRangeKey(resource),
    ]),
  ]);
  const [loaded, setLoaded] = React.useState<{
    key: string;
    client: typeof client;
    stats: FileChangeLineStats;
  } | null>(null);
  React.useEffect(() => {
    if (
      !enabled ||
      !client ||
      !conversationId ||
      !changes.length ||
      changes.some((change) => !change.resource) ||
      (loaded?.key === key && loaded.client === client)
    )
      return;
    const controller = new AbortController();
    const review = createFileChangeReview(
      client,
      conversationId,
      {
        type: 'file_change_set',
        messageId: '',
        changes: changes.map(({ workspacePath, resource }) => ({
          workspacePath,
          resource,
        })),
      },
      '',
    );
    review.review
      .load('selected', controller.signal)
      .then((entries) => {
        if (controller.signal.aborted) return;
        const counts = entries.map(
          (entry) => entry.report && countFileChangeLines(entry.report),
        );
        let stats: FileChangeLineStats = {
          status: 'ready',
          added: 0,
          removed: 0,
        };
        for (const count of counts) {
          if (count?.status !== 'ready') {
            stats = { status: 'unavailable' };
            break;
          }
          stats.added += count.added;
          stats.removed += count.removed;
        }
        setLoaded({ key, client, stats });
      })
      .catch(() => {
        /* Optional counts never turn missing history into zero changes. */
      });
    return () => controller.abort();
  }, [enabled, client, conversationId, changes, key, loaded]);
  return loaded?.key === key &&
    loaded.client === client &&
    loaded.stats.status === 'ready'
    ? loaded.stats
    : null;
}
