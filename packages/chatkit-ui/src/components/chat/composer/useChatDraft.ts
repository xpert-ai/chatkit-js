import type {
  ChatKitThreadReference,
  ChatKitReference,
  ToolOption,
} from '@xpert-ai/chatkit-types';
import * as React from 'react';
import {
  createComposerTextParts,
  getComposerEditingLength,
  getComposerPlainText,
  normalizeComposerParts,
  replaceComposerRange,
  setComposerSelectionOffset,
  type ComposerPart,
} from '../../../lib/composer-parts';
import { getReferenceKey } from '../../../lib/references';
import {
  createEmptyRuntimeCapabilitiesSelection,
  toggleRuntimeCapabilitySelection,
  type RuntimeCapabilityOption,
} from '../../../lib/runtime-capabilities';
import type { ThreadMentionPaletteHandle } from '../../composer/ThreadMentionPalette';
import {
  getRemovedComposerCapabilityParts,
  removeComposerCapabilityPartsFromSelection,
  type useRuntimeCapabilitiesState,
} from '../runtime-capabilities';
import type { ThreadMentionState } from './draft-utils';
import type { DraftContext } from './draft-storage';
import { useDraftPersistence } from './useDraftPersistence';

type ChatDraftOptions = Partial<
  Pick<
    ReturnType<typeof useRuntimeCapabilitiesState>,
    | 'setRunRuntimeCapabilities'
    | 'setRuntimeCapabilityPalette'
    | 'applyExternalRuntimeCapabilities'
    | 'runtimeCapabilitiesReady'
  >
> & { draftContext?: DraftContext };

export function useChatDraft({
  setRunRuntimeCapabilities,
  setRuntimeCapabilityPalette,
  draftContext,
  applyExternalRuntimeCapabilities,
  runtimeCapabilitiesReady,
}: ChatDraftOptions = {}) {
  const [composerParts, setComposerParts] = React.useState<ComposerPart[]>([]);
  const [renderedComposerParts, setRenderedComposerParts] = React.useState<
    ComposerPart[]
  >([]);

  const [draftReferences, updateDraftReferences] = React.useState<
    ChatKitReference[]
  >([]);
  const draftReferencesRef = React.useRef<ChatKitReference[]>([]);
  const [composerDomVersion, setComposerDomVersion] = React.useState(0);
  const [selectedTool, setSelectedTool] = React.useState<ToolOption | null>(
    null,
  );

  const [threadMention, setThreadMention] =
    React.useState<ThreadMentionState | null>(null);

  const composerInputRef = React.useRef<HTMLDivElement>(null);
  const isComposerComposingRef = React.useRef(false);
  const threadMentionPaletteRef =
    React.useRef<ThreadMentionPaletteHandle>(null);

  const composerPartsRef = React.useRef<ComposerPart[]>([]);
  const pendingComposerCaretOffsetRef = React.useRef<number | null>(null);
  const composerFocusFrameRef = React.useRef<number | null>(null);
  const cancelComposerFocus = React.useCallback(() => {
    if (composerFocusFrameRef.current !== null) {
      cancelAnimationFrame(composerFocusFrameRef.current);
      composerFocusFrameRef.current = null;
    }
    pendingComposerCaretOffsetRef.current = null;
  }, []);
  React.useEffect(() => cancelComposerFocus, [cancelComposerFocus]);

  const draft = React.useMemo(
    () => getComposerPlainText(composerParts),
    [composerParts],
  );

  const trimmedDraft = draft.trim();
  const onComposerCapabilityRemovedRef = React.useRef<
    (option: RuntimeCapabilityOption) => void
  >(() => undefined);

  const [restoration, setRestoration] = React.useState<ComposerPart[] | null>(
    null,
  );
  React.useEffect(() => {
    if (!restoration || !runtimeCapabilitiesReady) return;
    let selection = createEmptyRuntimeCapabilitiesSelection();
    for (const part of restoration) {
      if (
        part.type === 'capability' &&
        !(
          part.capability.type === 'skill' &&
          part.capability.capability.resource
        )
      ) {
        selection = toggleRuntimeCapabilitySelection(
          selection,
          part.capability.type,
          part.capability.id,
          true,
        );
      }
    }
    applyExternalRuntimeCapabilities?.(selection);
  }, [restoration, runtimeCapabilitiesReady, applyExternalRuntimeCapabilities]);

  const restoreParts = React.useCallback(
    (parts: ComposerPart[], references: ChatKitReference[]) => {
      cancelComposerFocus();
      draftReferencesRef.current = references;
      updateDraftReferences(references);
      composerPartsRef.current = parts;
      setRestoration(parts);
      setComposerParts(parts);
      setRenderedComposerParts(parts);
      setComposerDomVersion((version) => version + 1);
      setThreadMention(null);
      setSelectedTool(null);
    },
    [cancelComposerFocus],
  );
  const {
    save,
    saveReferences,
    beginSubmission,
    bindDraftThread,
    recovered,
    contextId,
  } = useDraftPersistence(draftContext, restoreParts);

  const setDraftReferences: React.Dispatch<
    React.SetStateAction<ChatKitReference[]>
  > = React.useCallback(
    (value) => {
      const next =
        typeof value === 'function' ? value(draftReferencesRef.current) : value;
      draftReferencesRef.current = next;
      updateDraftReferences(next);
      saveReferences(next);
    },
    [saveReferences],
  );

  const commitComposerParts = React.useCallback(
    (
      nextParts: ComposerPart[],
      options?: {
        caretOffset?: number | null;
        resetDom?: boolean;
        syncRemovedCapabilityTokens?: boolean;
        persist?: boolean;
      },
    ) => {
      cancelComposerFocus();
      setRestoration(null);
      const normalized = normalizeComposerParts(nextParts);
      const previous = composerPartsRef.current;
      composerPartsRef.current = normalized;
      if (options?.persist !== false) save(normalized);

      if (typeof options?.caretOffset === 'number') {
        pendingComposerCaretOffsetRef.current = options.caretOffset;
      }

      if (options?.syncRemovedCapabilityTokens ?? true) {
        const removedCapabilities = getRemovedComposerCapabilityParts(
          previous,
          normalized,
        );

        if (removedCapabilities.length > 0) {
          removedCapabilities.forEach((part) =>
            onComposerCapabilityRemovedRef.current(part.capability),
          );
          setRunRuntimeCapabilities?.((selection) =>
            removeComposerCapabilityPartsFromSelection(
              selection,
              removedCapabilities,
            ),
          );
        }
      }

      setComposerParts(normalized);
      if (options?.resetDom) {
        setRenderedComposerParts(normalized);
        setComposerDomVersion((version) => version + 1);
      }
    },
    [cancelComposerFocus, setRunRuntimeCapabilities, save],
  );

  const setComposerText = React.useCallback(
    (text: string, caretOffset = text.length) => {
      commitComposerParts(createComposerTextParts(text), {
        caretOffset,
        resetDom: true,
        syncRemovedCapabilityTokens: true,
      });
    },
    [commitComposerParts],
  );

  const focusComposerAt = React.useCallback(
    (position?: number) => {
      cancelComposerFocus();
      if (isComposerComposingRef.current) return;
      const nextPosition =
        position ?? getComposerEditingLength(composerPartsRef.current);
      pendingComposerCaretOffsetRef.current = nextPosition;
      // A click on an empty surface must not move the caret back to zero if
      // typing or IME composition begins before this frame runs.
      composerFocusFrameRef.current = requestAnimationFrame(() => {
        composerFocusFrameRef.current = null;
        pendingComposerCaretOffsetRef.current = null;
        const input = composerInputRef.current;
        if (!input || isComposerComposingRef.current) return;
        setComposerSelectionOffset(input, nextPosition);
      });
    },
    [cancelComposerFocus],
  );

  React.useLayoutEffect(() => {
    composerPartsRef.current = composerParts;
    const caretOffset = pendingComposerCaretOffsetRef.current;
    if (typeof caretOffset === 'number') {
      cancelComposerFocus();
      const input = composerInputRef.current;
      if (input && !isComposerComposingRef.current) {
        setComposerSelectionOffset(input, caretOffset);
      }
    }
  }, [cancelComposerFocus, composerDomVersion, composerParts]);

  const selectThreadMention = React.useCallback(
    (reference: ChatKitThreadReference) => {
      const mention = threadMention;
      if (!mention) return;
      const part: ComposerPart = {
        type: 'thread',
        key: getReferenceKey(reference),
        reference,
      };
      commitComposerParts(
        replaceComposerRange(
          composerPartsRef.current,
          mention.start,
          mention.end,
          [part, ...createComposerTextParts(' ')],
        ),
        {
          caretOffset: mention.start + 2,
          resetDom: true,
        },
      );
      setThreadMention(null);
      setRuntimeCapabilityPalette?.(null);
      focusComposerAt(mention.start + 2);
    },
    [
      threadMention,
      commitComposerParts,
      setRuntimeCapabilityPalette,
      focusComposerAt,
    ],
  );

  const removeThreadToken = React.useCallback(
    (key: string) => {
      commitComposerParts(
        composerPartsRef.current.filter(
          (part) => part.type !== 'thread' || part.key !== key,
        ),
        { resetDom: true },
      );
      focusComposerAt();
    },
    [commitComposerParts, focusComposerAt],
  );
  return {
    draftContextId: contextId,
    draftReferences,
    setDraftReferences,
    beginDraftSubmission: beginSubmission,
    bindDraftThread,
    recoveredDraft: recovered,
    selectedTool,
    composerParts,
    composerPartsRef,
    commitComposerParts,
    setThreadMention,
    setSelectedTool,
    composerInputRef,
    focusComposerAt,
    cancelComposerFocus,
    setComposerText,
    trimmedDraft,
    isComposerComposingRef,
    draft,
    onComposerCapabilityRemovedRef,
    threadMention,
    threadMentionPaletteRef,
    selectThreadMention,
    composerDomVersion,
    renderedComposerParts,
    removeThreadToken,
  };
}
