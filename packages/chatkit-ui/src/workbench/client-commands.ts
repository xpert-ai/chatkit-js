import type {
  ChatKitWorkbenchClientCommandRequest,
  ChatKitWorkbenchFileResource,
} from '@xpert-ai/chatkit-types';
import type { XpertViewQuery } from '@xpert-ai/xpert-sdk';
import {
  field,
  parseAppendReferences,
  parseNavigation,
  toolNavigation,
  type WorkbenchTool,
  parseNavigationSession,
  parsePreview,
  type NavigationSession,
  type NavigationPayload,
  type ExecutionNavigationRequest,
  type ExecutionNavigationResult,
} from './client-command-payload';
import type {
  ResourceFileWorkbenchPreview,
  WorkbenchPreview,
} from './preview/types';
import type { MessageFocusRequest } from './useMessageFocus';
import type { ComposerValuePayload } from '../lib/references';
import {
  parseFileResource,
  parseInlineFilePreview,
} from './file-preview-payload';

export type WorkbenchCommandHost = {
  apiUrl: string;
  /** Public group identity and thread, independent of the main Assistant's private runtime. */
  group?: { id: string; threadId: string | null | undefined };
  /** Project bound to the current, resolved runtime, never supplied by the command payload. */
  projectId?: string;
  isCurrent?: (navigation?: NavigationPayload) => boolean;
  prepareLeave?: () => Promise<boolean>;
  /** Only supplied by a visible remote view with a live Workbench context. */
  openTool?: (
    tool: WorkbenchTool,
  ) => { success: true } | { success: false; code: string };
  openView: (key: string, query: XpertViewQuery) => boolean | Promise<boolean>;
  /** Let a routed host render legacy View types this shell cannot display yet. */
  forwardUnavailableView?: boolean;
  openPreview: (preview: WorkbenchPreview) => void;
  openExternal?: (url: string) => boolean;
  copyText?: (text: string) => Promise<boolean>;
  resolveFile?: (
    resource: ChatKitWorkbenchFileResource,
  ) => Promise<ResourceFileWorkbenchPreview>;
  revealChat: () => void;
  updateComposer: (value: ComposerValuePayload) => Promise<void>;
  focusComposer: () => Promise<void>;
  openExecution?: (
    request: ExecutionNavigationRequest,
  ) => Promise<ExecutionNavigationResult>;
  openMessage?: (
    request: MessageFocusRequest,
  ) => Promise<ExecutionNavigationResult>;
  navigate?: (
    session: NavigationSession,
    request: ChatKitWorkbenchClientCommandRequest,
  ) => void;
  forward: (request: ChatKitWorkbenchClientCommandRequest) => Promise<unknown>;
};
export type ViewToolAccess = Required<Pick<WorkbenchCommandHost, 'openTool'>>;

const invalid = () => ({ success: false, code: 'bad_request' });
export const unsupportedCommand = (commandKey: string) => ({
  success: false,
  code: 'unsupported',
  commandKey,
});

export async function executeWorkbenchCommand(
  request: ChatKitWorkbenchClientCommandRequest,
  host: WorkbenchCommandHost,
): Promise<unknown> {
  const { commandKey, payload } = request;
  const stale = () => ({ success: false, code: 'stale_context' });
  if (host.isCurrent?.() === false) return stale();
  if (commandKey === 'workbench.clipboard.write') {
    const text = field(payload, 'text');
    if (typeof text !== 'string' || text.length > 100000) return invalid();
    if (!host.copyText) return unsupportedCommand(commandKey);
    return { success: await host.copyText(text) };
  }
  if (commandKey === 'assistant.composer.append_references') {
    const references = parseAppendReferences(payload);
    if (!references) return invalid();
    await host.updateComposer({ references, appendReferences: true });
    if (host.isCurrent?.() === false) return stale();
    host.revealChat();
    // Do not ask the plugin to retry a reference already appended when focus fails.
    let focused = true;
    try {
      await host.focusComposer();
    } catch {
      focused = false;
    }
    return { success: true, status: 'appended', focused };
  }
  if (
    commandKey === 'workbench.file.open' ||
    commandKey === 'workbench.browser.open'
  ) {
    if (
      commandKey === 'workbench.file.open' &&
      field(payload, 'resource') !== undefined
    ) {
      const resource = parseFileResource(payload);
      if (!resource) return invalid();
      if (!host.resolveFile) return unsupportedCommand(commandKey);
      try {
        const preview = await host.resolveFile(resource);
        if (host.isCurrent?.() === false) return stale();
        host.openPreview(preview);
        return { success: true, status: 'opened', tabId: preview.key };
      } catch {
        return host.isCurrent?.() === false
          ? stale()
          : { success: false, code: 'file_unavailable' };
      }
    }
    const file =
      commandKey === 'workbench.file.open'
        ? parseInlineFilePreview(payload)
        : null;
    if (file) {
      file.key = `chatkit.preview.inline-file:${JSON.stringify([request.hostId, request.viewKey, file.key])}`;
      host.openPreview(file);
      return { success: true, status: 'opened', tabId: file.key };
    }
    const preview = parsePreview(
      commandKey === 'workbench.file.open' ? 'file' : 'browser',
      payload,
      host.apiUrl,
    );
    if (!preview) return invalid();
    if (
      commandKey === 'workbench.browser.open' &&
      field(payload, 'target') !== undefined
    ) {
      if (field(payload, 'target') !== 'external') return invalid();
      if (!host.openExternal) return unsupportedCommand(commandKey);
      return host.openExternal(preview.url)
        ? { success: true, status: 'opened', url: preview.url }
        : { success: false, code: 'popup_blocked' };
    }
    host.openPreview(preview);
    return {
      success: true,
      status: 'opened',
      tabId: preview.key,
      ...(preview.file ? { file: preview.file } : { url: preview.url }),
    };
  }
  if (commandKey === 'workbench.navigation.open') {
    const navigation = parseNavigation(payload);
    if (!navigation.target) return invalid();
    if (navigation.target === 'workbench.tool') {
      const input = toolNavigation.safeParse(payload);
      if (!input.success) return invalid();
      // A missing or restricted native tool must never fall through to a routed host.
      if (!host.openTool || request.resourceCard)
        return unsupportedCommand(commandKey);
      const result = host.openTool(input.data.tool);
      return result.success
        ? { success: true, status: 'opened', ...input.data }
        : result;
    }
    if (navigation.target === 'group.message') {
      if (
        !host.group?.threadId ||
        navigation.conversationId !== host.group.id ||
        navigation.threadId !== host.group.threadId ||
        !navigation.messageId ||
        navigation.executionId
      )
        return invalid();
      if (!host.openMessage) return unsupportedCommand(commandKey);
      return host.openMessage({
        conversationId: host.group.id,
        threadId: host.group.threadId,
        messageId: navigation.messageId,
      });
    }
    // Opening a view of the current Project must not replace the active conversation.
    const currentProjectView =
      navigation.target === 'assistant.project' &&
      Boolean(
        navigation.projectId && navigation.projectId === host.projectId,
      ) &&
      Boolean(navigation.viewKey) &&
      (!navigation.xpertId || navigation.xpertId === request.hostId) &&
      !navigation.conversationId &&
      !navigation.threadId &&
      !navigation.executionId &&
      !navigation.messageId;
    if (
      [
        'assistant.project',
        'assistant.conversation',
        'assistant.execution',
      ].includes(navigation.target) &&
      !currentProjectView &&
      host.prepareLeave &&
      !(await host.prepareLeave())
    )
      return { success: false, code: 'unsaved_changes' };
    if (host.isCurrent?.() === false) return stale();
    const executionTarget = navigation.target === 'assistant.execution';
    if (
      executionTarget &&
      (!navigation.conversationId || !navigation.executionId)
    )
      return invalid();
    if (
      executionTarget ||
      (navigation.target === 'assistant.conversation' && navigation.executionId)
    ) {
      if (!navigation.conversationId || !navigation.executionId)
        return invalid();
      const result = await host.openExecution?.({
        conversationId: navigation.conversationId,
        executionId: navigation.executionId,
        threadId: navigation.threadId,
        projectId: navigation.projectId,
      });
      if (host.isCurrent?.() === false) return stale();
      // Only a context the embedded client cannot handle falls back to the host.
      if (result && (result.success || result.code !== 'unsupported'))
        return result;
      if (executionTarget) {
        // Older hosts understand conversation navigation with an execution anchor.
        return executeWorkbenchCommand(
          {
            ...request,
            payload: { ...navigation, target: 'assistant.conversation' },
          },
          { ...host, openExecution: undefined },
        );
      }
    }
    if (navigation.target === 'workbench.view' || currentProjectView) {
      if (!navigation.viewKey) return invalid();
      if (await host.openView(navigation.viewKey, navigation.query))
        return {
          success: true,
          status: 'opened',
          target: navigation.target,
          viewKey: navigation.viewKey,
          ...navigation.query,
        };
      if (!host.forwardUnavailableView)
        return {
          success: false,
          code: 'view_unavailable',
          viewKey: navigation.viewKey,
        };
    }

    if (
      navigation.target === 'assistant.conversation' ||
      navigation.target === 'assistant.project'
    ) {
      if (
        (navigation.target === 'assistant.conversation' &&
          !navigation.conversationId) ||
        (navigation.target === 'assistant.project' && !navigation.projectId)
      )
        return invalid();
      if (!host.navigate) return unsupportedCommand(commandKey);
      const result = await host.forward(request);
      // Successful authorized navigation may intentionally change the active conversation.
      if (host.isCurrent?.(navigation) === false) return stale();
      const session = parseNavigationSession(result);
      if (!session) {
        if (
          field(result, 'success') === true &&
          field(result, 'status') === 'opened' &&
          !field(result, 'session')
        ) {
          if (navigation.messageId) {
            if (
              !navigation.threadId ||
              !navigation.conversationId ||
              !host.openMessage
            )
              return unsupportedCommand(commandKey);
            return host.openMessage({
              conversationId: navigation.conversationId,
              threadId: navigation.threadId,
              messageId: navigation.messageId,
            });
          }
          return { success: true, status: 'opened', target: navigation.target };
        }
        const message = field(result, 'message');
        return {
          success: false,
          code:
            field(result, 'success') === true
              ? 'invalid_session'
              : (field(result, 'code') ?? 'unsupported'),
          ...(typeof message === 'string' ? { message } : {}),
        };
      }
      // An authorization result may canonicalize the Assistant, but cannot silently change the requested resource.
      if (
        (navigation.target === 'assistant.conversation' &&
          session.conversationId !== navigation.conversationId) ||
        (navigation.target === 'assistant.conversation' && !session.threadId) ||
        (navigation.threadId && navigation.threadId !== session.threadId) ||
        (navigation.projectId && navigation.projectId !== session.projectId)
      )
        return { success: false, code: 'navigation_mismatch' };
      host.navigate(session, request);
      if (navigation.messageId && session.conversationId && session.threadId) {
        if (!host.openMessage) return unsupportedCommand(commandKey);
        return host.openMessage({
          conversationId: session.conversationId,
          threadId: session.threadId,
          messageId: navigation.messageId,
        });
      }
      return {
        success: true,
        status: 'opened',
        target: navigation.target,
        conversationId: session.conversationId,
        threadId: session.threadId,
        xpertId: session.assistantId,
        projectId: session.projectId,
      };
    }
  }
  const result = await host.forward(request);
  return host.isCurrent?.() === false ? stale() : result;
}
