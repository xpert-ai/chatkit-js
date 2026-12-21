import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';
import type { ResumeStreamOptions, StreamContextType } from '../types';
import { collectClientToolCalls } from './client-tools';
import {
  parseWidgetInteraction,
  widgetWake,
  type InlineWait,
} from './inline-widget';

type Options = {
  activeThreadIdRef: RefObject<string | null>;
  clientRef: RefObject<StreamContextType['client'] | null>;
  submitRef: RefObject<StreamContextType['submit'] | null>;
  getResumeOptions: () => ResumeStreamOptions;
  setError: (error: unknown) => void;
};

type Interaction = {
  wait: InlineWait;
  phase: 'waiting' | 'sending' | 'failed' | 'checking' | 'accepted';
};

function sameWait(a: InlineWait, b: InlineWait) {
  return (
    a.threadId === b.threadId &&
    a.executionId === b.executionId &&
    a.messageId === b.messageId &&
    a.widgetId === b.widgetId &&
    a.toolCallId === b.toolCallId
  );
}

export function useInlineWidget({
  activeThreadIdRef,
  clientRef,
  submitRef,
  getResumeOptions,
  setError,
}: Options) {
  // Lock synchronously, including double clicks before React commits the next render.
  const current = useRef<Interaction | null>(null);
  const [interaction, setInteraction] = useState<Interaction | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const update = useCallback((next: Interaction | null) => {
    current.current = next;
    setInteraction(next);
  }, []);

  const setInlineWait = useCallback(
    (wait: InlineWait | null) => {
      if (wait && current.current && sameWait(current.current.wait, wait))
        return;
      update(wait ? { wait, phase: 'waiting' } : null);
    },
    [update],
  );

  const wake = useCallback(
    async (entry: Interaction, reload?: StreamContextType['loadThread']) => {
      const { wait } = entry;
      const active = () =>
        mounted.current &&
        current.current?.wait === wait &&
        activeThreadIdRef.current === wait.threadId;
      if (!active() || current.current !== entry || !submitRef.current) return;
      const input = widgetWake(
        wait,
        activeThreadIdRef.current,
        wait.messageId,
        wait.widgetId,
      );
      if (!input) return;
      try {
        if (reload) {
          update({ wait, phase: 'checking' });
          // Losing the resume receipt does not mean the server rejected it.
          // Read a single authoritative snapshot before retrying the wake only.
          const thread = await clientRef.current?.threads.get(wait.threadId);
          if (!active()) {
            if (mounted.current && current.current?.wait === wait)
              update({ wait, phase: 'failed' });
            return;
          }
          const view = thread?.controlView;
          if (
            !thread ||
            thread.thread_id !== wait.threadId ||
            !view ||
            view.threadId !== wait.threadId ||
            view.state === 'confirming'
          ) {
            update({ wait, phase: 'failed' });
            return;
          }
          if (
            view.state !== 'input_required' ||
            view.runId !== wait.executionId
          ) {
            update({ wait, phase: 'accepted' });
            await reload(wait.threadId);
            return;
          }
          const calls = collectClientToolCalls(thread.operation);
          const card = calls.length === 1 && parseWidgetInteraction(calls[0]);
          if (
            thread.status !== 'interrupted' ||
            !view.actions.canRespond ||
            !card ||
            !sameWait(wait, {
              ...card,
              threadId: view.threadId,
              executionId: view.runId,
            })
          ) {
            update({ wait, phase: 'failed' });
            return;
          }
        }
        update({ wait, phase: 'sending' });
        const accepted = () => {
          if (active()) update({ wait, phase: 'accepted' });
        };
        await submitRef.current(input, {
          ...getResumeOptions(),
          onRunAccepted: accepted,
        });
        accepted();
      } catch (error) {
        if (!mounted.current || current.current?.wait !== wait) return;
        if (current.current.phase !== 'accepted')
          update({ wait, phase: 'failed' });
        if (active()) setError(error);
      }
    },
    [
      activeThreadIdRef,
      clientRef,
      submitRef,
      getResumeOptions,
      setError,
      update,
    ],
  );

  const completeInlineWidget = useCallback(
    (messageId: string, widgetId: string) => {
      if (
        interaction?.phase === 'waiting' &&
        interaction.wait.messageId === messageId &&
        interaction.wait.widgetId === widgetId
      )
        void wake(interaction);
    },
    [interaction, wake],
  );

  return {
    setInlineWait,
    completeInlineWidget,
    inlineWait:
      interaction &&
      ['waiting', 'checking', 'failed'].includes(interaction.phase)
        ? interaction.wait
        : null,
    inlineWidgetRetry:
      interaction &&
      (interaction.phase === 'failed' || interaction.phase === 'checking')
        ? {
            ...interaction.wait,
            checking: interaction.phase === 'checking',
            retry: (reload: StreamContextType['loadThread']) => {
              if (interaction.phase === 'failed')
                void wake(interaction, reload);
            },
          }
        : undefined,
  };
}
