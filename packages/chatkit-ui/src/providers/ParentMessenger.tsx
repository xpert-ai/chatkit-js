import type {
  ChatKitWorkbenchNavigation,
  ChatKitMessageFocusRequest,
  ChatKitMessageFocusResult,
} from '@xpert-ai/chatkit-types';
import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import {
  STATE_VARIABLE_HUMAN,
  type ChatKitOptions,
  type ChatKitPetAnimationName,
  type ChatKitReferenceCompositionMode,
  type FollowUpBehavior,
  type SendUserMessageParams,
  type ToolOutputAttachmentPreviewRequest,
  type WorkspaceConnectorConnectRequest,
} from '@xpert-ai/chatkit-types';
import {
  isTrustedChatKitMessageEvent,
  safeRandomUUID,
  type Capability,
  type WindowDragRegions,
} from '@xpert-ai/chatkit-web-shared';
import type { Message } from '@xpert-ai/xpert-sdk';
import { flushSync } from 'react-dom';
import { useStreamManager } from '../hooks/useStream';
import { buildInjectedRequestOptions } from '../lib/request-options';
import { isRuntimeCapabilitiesSelection } from '../lib/message-metadata';
import {
  buildHumanMessageInputPayload,
  type ComposerValuePayload,
  normalizeReferences,
} from '../lib/references';
import type { RuntimeCapabilitiesSelection } from '../lib/runtime-capabilities';
import { createMessageId } from '../lib/utils';

type CommandMessageMap = {
  onRealtimeVoiceCommand: import('@xpert-ai/chatkit-types').RealtimeVoiceCommand;
  onApprovalDecision: import('@xpert-ai/chatkit-types').ApprovalDecisionRequest;
  onApprovalAction: import('@xpert-ai/chatkit-types').ApprovalActionRequest;
  onConnectWorkspaceConnector: WorkspaceConnectorConnectRequest;
  onSendUserMessage: SendUserMessageParams;
  onSetComposerValue: ComposerValuePayload | null;
  onSetRuntimeCapabilities: RuntimeCapabilitiesSelection | null;
  onSetOptions: ChatKitOptions | null;
  onSetPetEnabled: { enabled: boolean };
  onFocusMessage: ChatKitMessageFocusRequest;
  onFocusComposer: null;
  onPrepareLeave: null;
  onSetThreadId: { threadId: string | null };
  onClientToolCall: unknown;
  onToolOutputAttachmentPreview: ToolOutputAttachmentPreviewRequest;
  onWorkbenchNavigationChange: ChatKitWorkbenchNavigation;
  onWorkbenchClientCommand: {
    commandKey: string;
    payload?: unknown;
    hostType: 'agent';
    hostId: string;
    viewKey: string;
  };
  onGetClientSecret: string | null;
  onWidgetAction: {
    action:
      | string
      | {
          type: string;
          payload?: Record<string, unknown>;
        };
    widgetItem: unknown;
  };
};

type ParentCommandMessage<
  K extends keyof CommandMessageMap = keyof CommandMessageMap,
> = {
  type: 'command';
  nonce: string;
  command: K;
  data: CommandMessageMap[K];
};

type ParentResponseMessage = {
  type: 'response';
  nonce: string;
  response?: unknown;
  error?: unknown;
};

type ParentEventPayloadMap = {
  window_drag_regions: WindowDragRegions;
  public_event: [Capability.Event, unknown];
  chat_minimize_change: { minimized: boolean };
  pet_options_change: { pet: ChatKitOptions['pet'] | null };
  pet_state_change: { state: ChatKitPetAnimationName };
};

type ParentEventName = keyof ParentEventPayloadMap;

export const CHATKIT_INTERNAL_PARENT_EVENT =
  'chatkit:internal-parent-event' as const;

export type ChatKitInternalParentEventDetail = {
  event: ParentEventName;
  data: ParentEventPayloadMap[ParentEventName];
};

type ParentEventMessage<K extends ParentEventName = ParentEventName> = {
  type: 'event';
  event: K;
  data: ParentEventPayloadMap[K];
};

type ParentMessage =
  | ParentCommandMessage
  | ParentResponseMessage
  | ParentEventMessage;

type ParentEnvelope = Partial<ParentMessage> & {
  __xpaiChatKit: true;
  channelId?: string;
};

const handledSendUserMessageNonces = new Set<string>();
const handledSendUserMessageEvents = new WeakSet<MessageEvent>();

const getParentOrigin = () => {
  if (typeof document === 'undefined' || !document.referrer) return '*';
  try {
    return new URL(document.referrer).origin;
  } catch {
    return '*';
  }
};

export type ParentMessenger = {
  isParentAvailable: boolean;
  sendCommand: <C extends keyof CommandMessageMap>(
    command: C,
    data?: CommandMessageMap[C],
    transfer?: Transferable[],
  ) => Promise<unknown>;
  sendEvent: <E extends ParentEventName>(
    event: E,
    data: ParentEventPayloadMap[E],
    transfer?: Transferable[],
  ) => void;
};

type OnSetOptionsHandler = (options: ChatKitOptions | null) => void;
type OnSetPetEnabledHandler = (enabled: boolean) => void;
type OnSetComposerValueHandler = (
  payload: ComposerValuePayload | null,
) => void | Promise<void>;
type OnSetRuntimeCapabilitiesHandler = (
  selection: RuntimeCapabilitiesSelection | null,
) => void | Promise<void>;
type OnFocusMessageHandler = (
  request: ChatKitMessageFocusRequest,
) => Promise<ChatKitMessageFocusResult>;
type OnFocusComposerHandler = () => void | Promise<void>;

type ParentMessengerContextValue = ParentMessenger & {
  markSurfaceReady?: () => void;
  updateComposer: (payload: ComposerValuePayload) => Promise<void>;
  focusComposer: () => Promise<void>;
  registerOnSetOptions: (handler: OnSetOptionsHandler) => () => void;
  registerOnSetPetEnabled: (handler: OnSetPetEnabledHandler) => () => void;
  registerOnSetComposerValue: (
    handler: OnSetComposerValueHandler,
  ) => () => void;
  registerOnSetRuntimeCapabilities: (
    handler: OnSetRuntimeCapabilitiesHandler,
  ) => () => void;
  registerOnPrepareLeave?: (handler: () => Promise<boolean>) => () => void;
  registerOnFocusMessage?: (handler: OnFocusMessageHandler) => () => void;
  registerOnFocusComposer: (handler: OnFocusComposerHandler) => () => void;
};

export const ParentMessengerContext =
  createContext<ParentMessengerContextValue | null>(null);

export type ParentMessengerProviderProps = {
  /** The hosted entry supplies this while its chat surface loads asynchronously. */
  initialOptions?: ChatKitOptions | null;
  channelId?: string;
  children: ReactNode;
};

export function ParentMessengerProvider({
  channelId,
  initialOptions,
  children,
}: ParentMessengerProviderProps) {
  const { streamRef } = useStreamManager();
  const parentOriginRef = useRef<string>('*');
  const pendingRef = useRef(
    new Map<
      string,
      { resolve: (value: unknown) => void; reject: (error: unknown) => void }
    >(),
  );
  const onSetOptionsHandlersRef = useRef(new Set<OnSetOptionsHandler>());
  const onSetPetEnabledHandlersRef = useRef(new Set<OnSetPetEnabledHandler>());
  const onSetComposerValueHandlersRef = useRef(
    new Set<OnSetComposerValueHandler>(),
  );
  const onSetRuntimeCapabilitiesHandlersRef = useRef(
    new Set<OnSetRuntimeCapabilitiesHandler>(),
  );
  const runtimeTransitionRef = useRef(0);
  const enteringDisplay = useRef(false);
  const onPrepareLeaveRef = useRef<(() => Promise<boolean>) | null>(null);
  const onFocusMessageRef = useRef<OnFocusMessageHandler | null>(null);
  const onFocusComposerHandlersRef = useRef(new Set<OnFocusComposerHandler>());
  const latestOptionsRef = useRef<ChatKitOptions | null>(
    initialOptions ?? null,
  );
  // Native iframe load can precede registration of composer and stream handlers.
  // Credentials and options must keep flowing while the surface is pending.
  const startupCommands = useRef<Array<(ready: boolean) => void> | null>(
    initialOptions === undefined ? null : [],
  );
  const markSurfaceReady = useCallback(() => {
    const waiting = startupCommands.current;
    startupCommands.current = null;
    waiting?.forEach((dispatch) => dispatch(true));
  }, []);

  const isParentAvailable = useMemo(() => {
    return typeof window !== 'undefined' && window.parent !== window;
  }, []);

  useEffect(() => {
    parentOriginRef.current = getParentOrigin();
  }, []);

  const registerOnSetOptions = useCallback((handler: OnSetOptionsHandler) => {
    onSetOptionsHandlersRef.current.add(handler);
    return () => {
      onSetOptionsHandlersRef.current.delete(handler);
    };
  }, []);

  const registerOnSetPetEnabled = useCallback(
    (handler: OnSetPetEnabledHandler) => {
      onSetPetEnabledHandlersRef.current.add(handler);
      return () => {
        onSetPetEnabledHandlersRef.current.delete(handler);
      };
    },
    [],
  );

  const registerOnSetComposerValue = useCallback(
    (handler: OnSetComposerValueHandler) => {
      onSetComposerValueHandlersRef.current.add(handler);
      return () => {
        onSetComposerValueHandlersRef.current.delete(handler);
      };
    },
    [],
  );

  const registerOnSetRuntimeCapabilities = useCallback(
    (handler: OnSetRuntimeCapabilitiesHandler) => {
      onSetRuntimeCapabilitiesHandlersRef.current.add(handler);
      return () => {
        onSetRuntimeCapabilitiesHandlersRef.current.delete(handler);
      };
    },
    [],
  );

  const registerOnPrepareLeave = useCallback(
    (handler: () => Promise<boolean>) => {
      onPrepareLeaveRef.current = handler;
      return () => {
        if (onPrepareLeaveRef.current === handler)
          onPrepareLeaveRef.current = null;
      };
    },
    [],
  );

  const registerOnFocusMessage = useCallback(
    (handler: OnFocusMessageHandler) => {
      onFocusMessageRef.current = handler;
      return () => {
        if (onFocusMessageRef.current === handler)
          onFocusMessageRef.current = null;
      };
    },
    [],
  );

  const registerOnFocusComposer = useCallback(
    (handler: OnFocusComposerHandler) => {
      onFocusComposerHandlersRef.current.add(handler);
      return () => {
        onFocusComposerHandlersRef.current.delete(handler);
      };
    },
    [],
  );

  const updateComposer = useCallback(async (payload: ComposerValuePayload) => {
    if (!onSetComposerValueHandlersRef.current.size)
      throw new Error('Composer is not ready.');
    await Promise.all(
      [...onSetComposerValueHandlersRef.current].map((handler) =>
        handler(payload),
      ),
    );
  }, []);
  const focusComposer = useCallback(async () => {
    await Promise.all(
      [...onFocusComposerHandlersRef.current].map((handler) => handler()),
    );
  }, []);

  useEffect(() => {
    if (!isParentAvailable) return;

    const pending = pendingRef.current;
    const sendResponse = (
      nonce: string,
      response?: unknown,
      error?: unknown,
    ) => {
      const message: ParentEnvelope = {
        __xpaiChatKit: true,
        ...(channelId ? { channelId } : {}),
        type: 'response',
        nonce,
        response,
        error,
      };
      window.parent.postMessage(message, parentOriginRef.current);
    };

    const handleMessage = (event: MessageEvent) => {
      if (
        !isTrustedChatKitMessageEvent(event, {
          channelId,
          expectedOrigin: parentOriginRef.current,
          expectedSource: window.parent,
        })
      ) {
        return;
      }

      const payload = event.data as ParentEnvelope;
      if (
        (enteringDisplay.current ||
          latestOptionsRef.current?.workbench?.publicProjectId !== undefined) &&
        payload.type === 'command' &&
        payload.command !== 'onSetOptions' &&
        payload.command !== 'onPrepareLeave'
      ) {
        // Reject before queuing so a later ordinary session cannot replay a visitor command.
        if (payload.nonce)
          sendResponse(
            payload.nonce,
            undefined,
            new Error('Read-only project.'),
          );
        return;
      }
      if (
        startupCommands.current &&
        payload.type === 'command' &&
        payload.command !== 'onSetOptions' &&
        payload.command !== 'onPrepareLeave'
      ) {
        startupCommands.current.push((ready) => {
          if (ready) handleMessage(event);
          else if (payload.nonce)
            sendResponse(
              payload.nonce,
              undefined,
              new Error('Runtime transition superseded.'),
            );
        });
        return;
      }

      if (
        payload.type === 'command' &&
        payload.command === 'onSendUserMessage'
      ) {
        const nonce = typeof payload.nonce === 'string' ? payload.nonce : null;
        if (nonce) {
          if (handledSendUserMessageNonces.has(nonce)) return;
          handledSendUserMessageNonces.add(nonce);
        } else {
          if (handledSendUserMessageEvents.has(event)) return;
          handledSendUserMessageEvents.add(event);
        }

        const params = payload.data as SendUserMessageParams;
        const prompt =
          typeof params.text === 'string'
            ? params.text.trim()
            : typeof params.state?.[STATE_VARIABLE_HUMAN]?.input === 'string'
              ? params.state[STATE_VARIABLE_HUMAN].input.trim()
              : '';
        const references = normalizeReferences(
          params.references ?? params.state?.[STATE_VARIABLE_HUMAN]?.references,
        );
        const referenceComposition =
          params.referenceComposition ??
          (params.state?.[STATE_VARIABLE_HUMAN]?.referenceComposition as
            | ChatKitReferenceCompositionMode
            | undefined);
        const humanInput = buildHumanMessageInputPayload({
          content: prompt,
          references,
          referenceComposition,
        });

        if (!humanInput) {
          if (payload.nonce) {
            sendResponse(payload.nonce, { ok: true });
          }
          return;
        }
        const runtimeCapabilitiesCandidate =
          params.runtimeCapabilities ??
          params.state?.[STATE_VARIABLE_HUMAN]?.runtimeCapabilities;
        const runtimeCapabilities = isRuntimeCapabilitiesSelection(
          runtimeCapabilitiesCandidate,
        )
          ? runtimeCapabilitiesCandidate
          : undefined;
        const requestedModel =
          typeof params.model === 'string' && params.model.trim()
            ? params.model.trim()
            : typeof params.state?.[STATE_VARIABLE_HUMAN]?.model === 'string' &&
                params.state[STATE_VARIABLE_HUMAN].model.trim()
              ? params.state[STATE_VARIABLE_HUMAN].model.trim()
              : streamRef.current?.selectedModelId;
        const requestHumanInput =
          params.planMode === true ||
          params.state?.[STATE_VARIABLE_HUMAN]?.planMode === true ||
          runtimeCapabilities ||
          requestedModel
            ? {
                ...humanInput,
                ...(params.planMode === true ||
                params.state?.[STATE_VARIABLE_HUMAN]?.planMode === true
                  ? { planMode: true }
                  : {}),
                ...(runtimeCapabilities ? { runtimeCapabilities } : {}),
                ...(requestedModel ? { model: requestedModel } : {}),
              }
            : humanInput;

        const newMessage: Message & {
          references?: typeof references;
          submittedInput?: string;
          referenceComposition?: ChatKitReferenceCompositionMode;
          followUpMode?: FollowUpBehavior;
          runtimeCapabilities?: RuntimeCapabilitiesSelection;
          model?: string;
        } = {
          id: createMessageId(),
          type: 'human',
          content: prompt,
          submittedInput: humanInput.input,
          ...(humanInput.referenceComposition
            ? { referenceComposition: humanInput.referenceComposition }
            : {}),
          ...(references.length > 0 ? { references } : {}),
          ...(runtimeCapabilities ? { runtimeCapabilities } : {}),
          ...(requestedModel ? { model: requestedModel } : {}),
        };
        const stream = streamRef.current;
        const activeFollowUpMode = stream?.isLoading
          ? params.followUpMode && params.followUpMode !== 'default'
            ? params.followUpMode
            : 'queue'
          : undefined;
        const requestOptions = buildInjectedRequestOptions({
          defaults: latestOptionsRef.current?.request,
          state: params.state,
          humanInput: requestHumanInput,
        });

        stream?.submit(
          {
            input: requestHumanInput,
            ...(requestOptions.state ? { state: requestOptions.state } : {}),
          },
          {
            newThread: params.newThread,
            ...(activeFollowUpMode ? { followUpMode: activeFollowUpMode } : {}),
            ...(requestOptions.context
              ? { context: requestOptions.context }
              : {}),
            ...(requestOptions.config ? { config: requestOptions.config } : {}),
            ...(!activeFollowUpMode
              ? {
                  optimisticValues: (prev) => {
                    const prevMessages = prev?.messages ?? [];
                    return { ...prev, messages: [...prevMessages, newMessage] };
                  },
                }
              : {}),
          },
        );
        if (payload.nonce) {
          sendResponse(payload.nonce, { ok: true });
        }
        return;
      }

      if (
        payload.type === 'command' &&
        payload.command === 'onSetComposerValue'
      ) {
        const nextPayload =
          (payload.data as ComposerValuePayload | null) ?? null;
        const normalizedPayload =
          nextPayload && Array.isArray(nextPayload.references)
            ? {
                ...nextPayload,
                references: normalizeReferences(nextPayload.references),
              }
            : nextPayload;

        void Promise.all(
          [...onSetComposerValueHandlersRef.current].map((handler) =>
            Promise.resolve(handler(normalizedPayload)),
          ),
        )
          .then(() => {
            if (payload.nonce) {
              sendResponse(payload.nonce, { ok: true });
            }
          })
          .catch((error) => {
            if (payload.nonce) {
              sendResponse(payload.nonce, undefined, error);
            }
          });
        return;
      }

      if (
        payload.type === 'command' &&
        payload.command === 'onSetRuntimeCapabilities'
      ) {
        const selection = isRuntimeCapabilitiesSelection(payload.data)
          ? (payload.data as RuntimeCapabilitiesSelection)
          : null;
        void Promise.all(
          [...onSetRuntimeCapabilitiesHandlersRef.current].map((handler) =>
            Promise.resolve(handler(selection)),
          ),
        )
          .then(() => {
            if (payload.nonce) {
              sendResponse(payload.nonce, { ok: true });
            }
          })
          .catch((error) => {
            if (payload.nonce) {
              sendResponse(payload.nonce, undefined, error);
            }
          });
        return;
      }

      if (payload.type === 'command' && payload.command === 'onSetOptions') {
        const next = (payload.data as ChatKitOptions | null) ?? null;
        const transition = ++runtimeTransitionRef.current;
        const project = next?.workbench?.publicProjectId;
        if (project !== undefined) enteringDisplay.current = true;
        void (async () => {
          if (
            runtimeBinding(latestOptionsRef.current) !== runtimeBinding(next) &&
            onPrepareLeaveRef.current &&
            !(await onPrepareLeaveRef.current())
          )
            throw new Error('Workbench has unsaved changes.');
          if (transition !== runtimeTransitionRef.current)
            throw new Error('Runtime transition superseded.');
          if (runtimeBinding(latestOptionsRef.current) !== runtimeBinding(next))
            startupCommands.current
              ?.splice(0)
              .forEach((dispatch) => dispatch(false));
          const previous = latestOptionsRef.current?.workbench?.publicProjectId;
          if (previous !== undefined && project === undefined) {
            // A fresh conversation surface must install its own stream and composer first.
            startupCommands.current = [];
          }
          const apply = () =>
            onSetOptionsHandlersRef.current.forEach((handler) => handler(next));
          if (previous !== project || project !== undefined) {
            // Commit removal of private content before the host reveals the frame.
            flushSync(apply);
            if (project !== undefined) streamRef.current = null;
          } else apply();
          latestOptionsRef.current = next;
          enteringDisplay.current = false;
          if (payload.nonce) sendResponse(payload.nonce, { ok: true });
        })().catch((error: unknown) => {
          if (payload.nonce) sendResponse(payload.nonce, undefined, error);
        });
        return;
      }

      if (payload.type === 'command' && payload.command === 'onSetPetEnabled') {
        const data = payload.data as { enabled?: unknown } | null | undefined;
        const enabled = data?.enabled === true;
        onSetPetEnabledHandlersRef.current.forEach((handler) => {
          handler(enabled);
        });
        if (payload.nonce) {
          sendResponse(payload.nonce, { ok: true });
        }
        return;
      }

      if (payload.type === 'command' && payload.command === 'onPrepareLeave') {
        void (onPrepareLeaveRef.current?.() ?? Promise.resolve(true))
          .then((ready) => {
            if (payload.nonce) sendResponse(payload.nonce, ready);
          })
          .catch((error) => {
            if (payload.nonce) sendResponse(payload.nonce, undefined, error);
          });
        return;
      }
      if (payload.type === 'command' && payload.command === 'onFocusMessage') {
        const data = payload.data;
        if (
          !data ||
          typeof data !== 'object' ||
          !('conversationId' in data) ||
          typeof data.conversationId !== 'string' ||
          !('threadId' in data) ||
          typeof data.threadId !== 'string' ||
          !('messageId' in data) ||
          typeof data.messageId !== 'string'
        ) {
          if (payload.nonce)
            sendResponse(payload.nonce, {
              success: false,
              code: 'bad_request',
            });
          return;
        }
        const request = {
          conversationId: data.conversationId,
          threadId: data.threadId,
          messageId: data.messageId,
        };
        void Promise.resolve()
          .then<ChatKitMessageFocusResult>(
            () =>
              onFocusMessageRef.current?.(request) ?? {
                success: false,
                code: 'not_ready',
              },
          )
          .then(
            (result) => {
              if (payload.nonce) sendResponse(payload.nonce, result);
            },
            () => {
              if (payload.nonce)
                sendResponse(payload.nonce, {
                  success: false,
                  code: 'message_load_failed',
                });
            },
          );
        return;
      }

      if (payload.type === 'command' && payload.command === 'onFocusComposer') {
        void Promise.all(
          [...onFocusComposerHandlersRef.current].map((handler) =>
            Promise.resolve(handler()),
          ),
        )
          .then(() => {
            if (payload.nonce) {
              sendResponse(payload.nonce, { ok: true });
            }
          })
          .catch((error) => {
            if (payload.nonce) {
              sendResponse(payload.nonce, undefined, error);
            }
          });
        return;
      }

      if (payload.type === 'command' && payload.command === 'onSetThreadId') {
        const data = payload.data as
          | { threadId: string | null }
          | null
          | undefined;
        const nextThreadId = data?.threadId ?? null;
        const transition = ++runtimeTransitionRef.current;
        const stream = streamRef.current;
        void (async () => {
          if (!stream)
            throw new Error('ChatKit is not ready to load a thread.');
          if (stream.threadId !== nextThreadId) {
            if (
              onPrepareLeaveRef.current &&
              !(await onPrepareLeaveRef.current())
            )
              throw new Error('Workbench has unsaved changes.');
            if (transition !== runtimeTransitionRef.current)
              throw new Error('Runtime transition superseded.');
            stream.reset(nextThreadId, undefined, {
              suppressThreadChange: true,
            });
          }
          // Reopening the selected thread may need to refresh a partial or failed load.
          if (nextThreadId) await stream.loadThread(nextThreadId);
          if (payload.nonce) sendResponse(payload.nonce, { ok: true });
        })().catch((error: unknown) => {
          if (payload.nonce) sendResponse(payload.nonce, undefined, error);
        });
        return;
      }

      if (payload.type !== 'response') return;
      if (typeof payload.nonce !== 'string') return;
      const handler = pendingRef.current.get(payload.nonce);
      if (!handler) return;

      if (payload.error !== undefined) {
        handler.reject(payload.error);
      } else {
        handler.resolve(payload.response);
      }
      pendingRef.current.delete(payload.nonce);
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      startupCommands.current?.splice(0).forEach((dispatch) => dispatch(false));
      pending.forEach((handler) => {
        handler.reject(new Error('Parent messenger closed'));
      });
      pending.clear();
    };
  }, [channelId, isParentAvailable, streamRef]);

  const sendCommand = useCallback(
    <K extends keyof CommandMessageMap>(
      command: K,
      data?: CommandMessageMap[K],
      transfer?: Transferable[],
    ) => {
      if (!isParentAvailable) {
        return Promise.reject(new Error('Parent window not available'));
      }

      const nonce = safeRandomUUID();
      const message: ParentEnvelope = {
        __xpaiChatKit: true,
        ...(channelId ? { channelId } : {}),
        type: 'command',
        nonce,
        command,
        data: data ?? null,
      };

      return new Promise<unknown>((resolve, reject) => {
        pendingRef.current.set(nonce, { resolve, reject });
        window.parent.postMessage(message, parentOriginRef.current, transfer);
      });
    },
    [channelId, isParentAvailable],
  );

  const sendEvent = useCallback(
    <E extends ParentEventName>(
      event: E,
      data: ParentEventPayloadMap[E],
      transfer?: Transferable[],
    ) => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent<ChatKitInternalParentEventDetail>(
            CHATKIT_INTERNAL_PARENT_EVENT,
            {
              detail: { event, data },
            },
          ),
        );
      }
      if (!isParentAvailable) return;
      const message: ParentEnvelope = {
        __xpaiChatKit: true,
        ...(channelId ? { channelId } : {}),
        type: 'event',
        event,
        data,
      };
      window.parent.postMessage(message, parentOriginRef.current, transfer);
    },
    [channelId, isParentAvailable],
  );

  const value = useMemo(
    () => ({
      markSurfaceReady,
      updateComposer,
      focusComposer,
      isParentAvailable,
      sendCommand,
      sendEvent,
      registerOnSetOptions,
      registerOnSetPetEnabled,
      registerOnSetComposerValue,
      registerOnSetRuntimeCapabilities,
      registerOnFocusComposer,
      registerOnPrepareLeave,
      registerOnFocusMessage,
    }),
    [
      markSurfaceReady,
      updateComposer,
      focusComposer,
      isParentAvailable,
      sendCommand,
      sendEvent,
      registerOnSetOptions,
      registerOnSetPetEnabled,
      registerOnSetComposerValue,
      registerOnSetRuntimeCapabilities,
      registerOnFocusComposer,
      registerOnPrepareLeave,
      registerOnFocusMessage,
    ],
  );

  return (
    <ParentMessengerContext.Provider value={value}>
      {children}
    </ParentMessengerContext.Provider>
  );
}

/** Theme/composer updates do not flush editors; a replacement runtime must pass the leave gate. */
function runtimeBinding(options: ChatKitOptions | null) {
  const api = options?.api;
  return JSON.stringify([
    api?.apiUrl,
    api?.xpertId,
    api && 'projectId' in api ? api.projectId : undefined,
    options?.group?.id,
    options?.sessionKey,
    options?.workbench?.publicProjectId,
    options?.initialThread,
  ]);
}
