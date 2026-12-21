import { useState, useEffect } from 'react';
import type { XpertRemoteViewHostEventMessage } from '@xpert-ai/xpert-sdk';
import {
  CHATKIT_INTERNAL_PARENT_EVENT,
  normalizeChatKitHostEvent,
} from '../host-events';
export function useWorkbenchHostEvent(
  enabled: boolean,
  threadId: string | null | undefined,
) {
  const [hostEvent, setHostEvent] =
    useState<XpertRemoteViewHostEventMessage | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const handleHostEvent = (event: Event) => {
      const normalized = normalizeChatKitHostEvent(event, threadId);
      if (normalized) setHostEvent(normalized);
    };
    window.addEventListener(CHATKIT_INTERNAL_PARENT_EVENT, handleHostEvent);
    return () =>
      window.removeEventListener(
        CHATKIT_INTERNAL_PARENT_EVENT,
        handleHostEvent,
      );
  }, [enabled, threadId]);
  return [hostEvent, setHostEvent] as const;
}
