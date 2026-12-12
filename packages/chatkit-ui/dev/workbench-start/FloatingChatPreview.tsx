import * as React from 'react';
import { createPortal } from 'react-dom';
import { Client } from '@xpert-ai/xpert-sdk';
import {
  FileImage,
  Plus,
  X,
} from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { FloatingChat } from '../../src/workbench/floating-chat/FloatingChat';
import {
  WorkbenchChatProvider,
  usePublishWorkbenchChat,
  useWorkbenchChat,
} from '../../src/workbench/floating-chat/context';
import { useWorkbenchPanelHost } from '../../src/workbench/useWorkbenchPanelHost';
import { ChatComposerForm } from '../../src/components/chat/composer/ChatComposerForm';
import { ToolbarButton } from '../../src/components/ui/toolbar-button';
import { useRunningPlaceholder } from '../../src/components/chat/session/useRunningPlaceholder';
import { MarkdownContent } from '../../src/components/thread/markdown-text';
import { Button } from '../../src/components/ui/button';
import { useCompletedTurn } from '../../src/workbench/floating-chat/useCompletedTurn';
import type { ChatKitAIMessage } from '../../src/providers/stream/types';

type PreviewRun = {
  id: string;
  startedAt: number;
  status: 'running' | 'completed' | 'stopped';
};
type PreviewRunProps = {
  run: PreviewRun | null;
  setRun: React.Dispatch<React.SetStateAction<PreviewRun | null>>;
};

/** Production surfaces, synthetic data: no requests leave this preview. */
export function FloatingChatPreview({
  onSideChat,
  onNotice,
}: {
  onSideChat: () => void;
  onNotice: (notice: string) => void;
}) {
  const [run, setRun] = React.useState<PreviewRun | null>(() =>
    new URLSearchParams(location.search).has('running')
      ? {
          id: 'preview-run',
          startedAt: Date.now() - 1068000,
          status: 'running',
        }
      : null,
  );
  React.useEffect(() => {
    if (!new URLSearchParams(location.search).has('completion')) return;
    const timer = setTimeout(
      () => setRun((current) => current && { ...current, status: 'completed' }),
      1200,
    );
    return () => clearTimeout(timer);
  }, []);
  return (
    <WorkbenchChatProvider scope="floating-preview" floating>
      <div className="absolute right-4 top-16 z-10 flex gap-[var(--density-gap)]">
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            setRun({
              id: crypto.randomUUID(),
              startedAt: Date.now(),
              status: 'running',
            })
          }
        >
          模拟开始新一轮
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={run?.status !== 'running'}
          onClick={() =>
            setRun((current) => current && { ...current, status: 'completed' })
          }
        >
          模拟完成本轮
        </Button>
      </div>
      <Surface
        onSideChat={onSideChat}
        onNotice={onNotice}
        run={run}
        setRun={setRun}
      />
    </WorkbenchChatProvider>
  );
}

function Surface({
  onSideChat,
  onNotice,
  run,
  setRun,
}: {
  onSideChat: () => void;
  onNotice: (notice: string) => void;
} & PreviewRunProps) {
  const host = useWorkbenchPanelHost();
  const chat = useWorkbenchChat();
  return (
    <>
      <FloatingChat
        active
        host={host.attach}
        onOpenChat={() => chat?.setMode('expanded')}
        onNewSideChat={onSideChat}
      />
      {host.container &&
        createPortal(
          <Conversation onNotice={onNotice} run={run} setRun={setRun} />,
          host.container,
        )}
    </>
  );
}

function Conversation({
  onNotice,
  run,
  setRun,
}: { onNotice: (notice: string) => void } & PreviewRunProps) {
  const chat = useWorkbenchChat();
  const [title, setTitle] = React.useState('规划 ChatKit 侧边聊天升级');
  const running = run?.status === 'running';
  const messages = React.useMemo<ChatKitAIMessage[]>(
    () =>
      run
        ? [
            {
              id: `${run.id}-reply`,
              type: 'ai',
              executionId: run.id,
              status: run.status === 'completed' ? 'success' : run.status,
              content:
                '已完成 **Workbench 对话框** 的交互调整，支持简约输入、悬停 Header 和聚焦展开消息列表。',
            },
          ]
        : [],
    [run],
  );
  const completion = useCompletedTurn({
    threadId: 'preview-thread',
    runId: run?.id ?? null,
    running,
    blocked: run?.status === 'stopped',
    controlState: run?.status,
    messages,
  });
  const placeholder = useRunningPlaceholder({
    scope: 'preview-thread',
    runId: run?.id ?? null,
    startedAt: run?.startedAt ?? null,
    running,
    enabled: true,
    placeholder: '和 AI 一起工作',
  });
  const [attachment, setAttachment] = React.useState(false);
  const sidebar = React.useRef({ pinned: false, archived: false });
  const input = React.useRef<HTMLDivElement>(null);
  const record = React.useRef({
    id: 'preview-record',
    threadId: 'preview-thread',
    projectId: 'preview-project',
    title,
  });
  record.current.title = title;
  const client = React.useMemo(() => {
    const client = new Client({ apiUrl: 'https://preview.invalid' });
    client.conversations.get = async () => record.current;
    client.conversations.getSidebar = async () => sidebar.current;
    client.conversations.updateSidebar = async (_, patch) =>
      (sidebar.current = { ...sidebar.current, ...patch });
    client.conversations.searchMessages = async () => ({
      items: [
        {
          id: 'preview-reply',
          role: 'assistant',
          content: '示例回复：标题菜单、附件和草稿在切换窗口大小时保持可用。',
          branching: { available: true },
        },
      ],
      total: 1,
    });
    client.conversations.branch = async () => ({
      id: 'preview-branch',
      threadId: 'preview-branch-thread',
      title: '示例聊天分支',
    });
    return client;
  }, []);
  usePublishWorkbenchChat({
    title,
    running,
    completion,
    conversationMenu: {
      context: {
        client,
        scopeKey: 'floating-preview',
        ready: true,
        running,
        activeConversationId: 'preview-record',
        activeThreadId: 'preview-thread',
        branchEnabled: true,
        rename: async (_, title) => setTitle(title),
        setSidebar: async (target, patch) => {
          const state = await client.conversations.updateSidebar(
            target.recordId,
            patch,
          );
          onNotice(
            state.archived
              ? '已归档示例会话 · 标题菜单可取消归档'
              : state.pinned
                ? '已置顶示例会话'
                : '已恢复示例会话',
          );
          return state;
        },
        delete: async () => onNotice('已执行示例删除；真实会话未受影响'),
        navigate: () => onNotice('已创建示例聊天分支'),
      },
      target: {
        id: 'preview-thread',
        recordId: 'preview-record',
        projectId: 'preview-project',
        title,
        status: running ? 'busy' : 'idle',
      },
    },
  });
  return (
    <div
      data-chat-presentation={chat?.mode}
      className="flex min-h-0 w-full flex-col"
    >
      <div
        hidden={chat?.mode !== 'expanded'}
        aria-hidden={chat?.mode !== 'expanded'}
        inert={chat?.mode !== 'expanded'}
        data-testid="floating-preview-messages"
        data-slot="chatkit-chat-content"
        className="min-h-0 flex-1 overflow-auto p-[var(--density-padding)] text-sm leading-7"
      >
        <p className="mb-[var(--density-gap)] text-muted-foreground">
          示例会话 · 模拟消息
        </p>
        <MarkdownContent>{`请帮我整理项目初始化文档，说明本地启动和验收步骤。

---

已经梳理了项目结构，正在整理 **本地启动与验证流程**。

文档会按下面的顺序组织：

1. 检查当前分支和工作区状态，保留已有修改。
2. 安装依赖并启动开发服务。
3. 打开 Workbench，验证输入、消息和文件预览。

示例启动命令：

\`\`\`bash
corepack pnpm install --frozen-lockfile
corepack pnpm dev:ui
\`\`\`

接下来会补充常见问题与验收说明。`}</MarkdownContent>
      </div>
      <div data-slot="chatkit-chat-composer">
        <ChatComposerForm
          compact
          onSubmit={(event) => {
            event.preventDefault();
            if (input.current) input.current.textContent = '';
            if (!running)
              setRun({
                id: crypto.randomUUID(),
                startedAt: Date.now(),
                status: 'running',
              });
            onNotice('模拟处理中 · 点击停止结束');
          }}
          editor={{
            inputRef: input,
            placeholder,
            focus: () => input.current?.focus(),
            'aria-label': '消息',
          }}
          beforeEditor={
            attachment && (
              <div className="m-2 flex w-fit items-center gap-2 rounded-chat-item border bg-muted/30 p-3 text-sm">
                <FileImage className="size-6" />
                示例界面.png
                <ToolbarButton
                  type="button"
                  aria-label="移除附件"
                  onClick={() => setAttachment(false)}
                >
                  <X />
                </ToolbarButton>
              </div>
            )
          }
          leadingActions={
            <ToolbarButton
              type="button"
              className="pointer-events-auto"
              aria-label="添加示例附件"
              onClick={() => setAttachment(true)}
            >
              <Plus />
            </ToolbarButton>
          }
          send={{
            isLoading: running,
            onStop: () =>
              setRun((current) => current && { ...current, status: 'stopped' }),
            stopLabel: '停止',
            sendLabel: '发送',
          }}
        />
      </div>
    </div>
  );
}
