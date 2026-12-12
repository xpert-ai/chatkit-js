import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { Client } from '@xpert-ai/xpert-sdk';
import type {
  TMessageContentComponent,
  TMessageContentFileActivity,
} from '@xpert-ai/chatkit-types';
import { ThemeProvider } from '../../src/providers/Theme';
import StreamContext from '../../src/providers/Stream';
import {
  WorkbenchContext,
  disabledWorkbenchContext,
} from '../../src/workbench/context';
import { ToolComponentGroup } from '../../src/components/thread/messages/tool-component-group';
import { initI18n } from '../../src/i18n';
import '../../src/index.css';

// Synthetic history and SDK responses; no account or platform requests are used.
initI18n().changeLanguage('zh-CN');
const paths = [
  'pipelineTemplates/feature-pr.yaml',
  'pipeline.json',
  'form.json',
  'stages/requirements.md',
  'stages/implementation.md',
  'stages/verification.md',
  'stages/compatibility.md',
].map((path) => `sops/feature-pr-manual-20261211/${path}`);
const calls: TMessageContentComponent[] = paths.map((path, i) => ({
  id: `call-${i}`,
  type: 'component',
  data: {
    title: '创建文件',
    tool: 'sandbox_write_file',
    status: 'success',
    input: { file_path: path },
    created_date: '2026-12-11T00:00:00Z',
    end_date: '2026-12-11T00:00:00.499Z',
    presentation: {
      version: 1,
      activity: { kind: 'file', action: 'write' },
      target: path,
    },
  },
}));
const receipts: TMessageContentFileActivity[] = paths.map((path, i) => ({
  id: `receipt-${i}`,
  type: 'file_activity',
  data: {
    version: 1,
    receiptId: `receipt-${i}`,
    toolCallId: `call-${i}`,
    kind: 'changes',
    coverage: 'bounded',
    updatedAt: '2026-12-11T00:00:01Z',
    fileChanges: [
      {
        id: `change-${i}`,
        workspacePath: path,
        title: path,
        operation: 'modified',
        coverage: 'observed',
        before: { sha256: 'a'.repeat(64), size: 4 },
        after: { sha256: 'b'.repeat(64), size: 8 },
        resource: {
          type: 'file_change',
          first: { artifactId: String(i), artifactVersionId: 'v1' },
          last: { artifactId: String(i), artifactVersionId: 'v1' },
        },
      },
    ],
  },
}));
const client = new Client({ apiUrl: 'https://preview.invalid' });
client.workbench.downloadArtifact = async (_conversation, ref) =>
  new Blob([
    JSON.stringify({
      schema: 'xpert.file-change.v1',
      workspacePath: paths[Number(ref.artifactId)],
      before: { sha256: 'a'.repeat(64), size: 4, text: 'old\n' },
      after: { sha256: 'b'.repeat(64), size: 8, text: 'new\nextra\n' },
    }),
  ]);
const stream = {
  conversationId: 'preview-conversation',
  client,
} as React.ContextType<typeof StreamContext>;

function Preview() {
  const [dark, setDark] = React.useState(
    new URLSearchParams(location.search).has('dark'),
  );
  const [opened, setOpened] = React.useState('');
  return (
    <ThemeProvider
      theme={{
        colorScheme: dark ? 'dark' : 'light',
        radius: dark ? 'sharp' : 'round',
        density: dark ? 'compact' : 'spacious',
      }}
    >
      <main className="min-h-screen bg-background px-4 py-8 text-foreground">
        <section className="mx-auto max-w-4xl space-y-6">
          <button
            className="rounded-chat-item border border-border px-3 py-1"
            onClick={() => setDark(!dark)}
          >
            切换主题
          </button>
          <p>工具调用展示 · 本地示例数据</p>
          <StreamContext.Provider value={stream}>
            <WorkbenchContext.Provider
              value={{
                ...disabledWorkbenchContext,
                enabled: true,
                openSummaryResource: (resource) => {
                  if (resource.type !== 'workspace_file') return false;
                  setOpened(resource.workspacePath);
                  return true;
                },
              }}
            >
              <ToolComponentGroup
                items={calls}
                fileActivity={receipts}
                hasFollowingItem={false}
              />
            </WorkbenchContext.Provider>
          </StreamContext.Provider>
          {opened && (
            <aside
              aria-label="Workbench navigation"
              className="rounded-chat-panel border border-border p-4 break-all"
            >
              {opened}
            </aside>
          )}
        </section>
      </main>
    </ThemeProvider>
  );
}
const root = document.getElementById('root');
if (root) createRoot(root).render(<Preview />);
