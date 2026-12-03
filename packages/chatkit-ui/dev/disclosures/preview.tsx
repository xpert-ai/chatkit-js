import * as React from 'react';
import { createRoot } from 'react-dom/client';
import type { TMessageContentComponent } from '@xpert-ai/chatkit-types';
import { ThemeProvider } from '../../src/providers/Theme';
import { ToolComponentGroup } from '../../src/components/thread/messages/tool-component-group';
import { ReasoningBlock } from '../../src/components/thread/messages/assistant-blocks';
import { AssistantContent } from '../../src/components/thread/messages/assistant-content';
import { HumanMessageText } from '../../src/components/thread/HumanMessageText';
import { PendingActivityPanel } from '../../src/components/composer/pending-activity-panel';
import { AnimatedDisclosure } from '../../src/components/ui/animated-disclosure';
import { MessageFileActivity } from '../../src/components/task-summary/FileActivity';
import { initI18n } from '../../src/i18n';
import '../../src/index.css';

// Synthetic, local UI only: no accounts, conversations or platform requests.
void initI18n().changeLanguage('en-US');
const dark = new URLSearchParams(location.search).has('dark');
const call: TMessageContentComponent = {
  id: 'read-example',
  type: 'component',
  data: {
    category: 'Tool',
    tool: 'read_file',
    title: 'Read example file',
    status: 'success',
    input: { path: 'example.txt' },
    output: { lines: ['First line', 'Second line'] },
  },
};

function Preview() {
  const [open, setOpen] = React.useState(true);
  const [count, setCount] = React.useState(4);
  return (
    <ThemeProvider
      theme={{
        colorScheme: dark ? 'dark' : 'light',
        radius: dark ? 'sharp' : 'round',
        density: dark ? 'compact' : 'spacious',
      }}
    >
      <main className="min-h-screen bg-background p-8 text-foreground">
        <div className="mx-auto max-w-2xl space-y-8">
          <section aria-label="Tools">
            <ToolComponentGroup items={[call]} hasFollowingItem />
          </section>
          <section aria-label="Reasoning">
            <ReasoningBlock
              reasoning={[
                {
                  type: 'reasoning',
                  text: 'Inspect the existing interface.\nCompare the result.\nReport the findings.',
                },
              ]}
            />
          </section>
          <section aria-label="Assistant process">
            <AssistantContent
              message={{
                id: 'example-answer',
                type: 'assistant',
                status: 'success',
                content: [
                  call,
                  { type: 'text', text: 'The final answer stays visible.' },
                ],
              }}
              lookupMessages={[]}
              options={{ collapseProcess: true }}
            />
          </section>
          <section aria-label="Activities">
            <PendingActivityPanel
              icon={<span aria-hidden="true">•</span>}
              summary="Activity list"
              listId="activity-list"
              isCollapsed={!open}
              onToggle={() => setOpen((value) => !value)}
              attachToComposer={false}
            >
              <ul id="activity-list" className="space-y-2 p-3">
                {Array.from({ length: count }, (_, i) => (
                  <li key={i}>Activity {i + 1}</li>
                ))}
              </ul>
            </PendingActivityPanel>
            <button onClick={() => setCount((value) => value + 1)}>
              Append activity
            </button>
          </section>
          <section aria-label="Preserved state">
            <AnimatedDisclosure open={open} keepMounted>
              <label>
                Preserved input
                <input defaultValue="Keep this value" />
              </label>
            </AnimatedDisclosure>
          </section>
          <section aria-label="Long message">
            <HumanMessageText>
              {Array.from({ length: 24 }, (_, i) => (
                <div key={i}>Message line {i + 1}</div>
              ))}
            </HumanMessageText>
          </section>
          <section aria-label="Delivered files">
            <MessageFileActivity
              message={{
                id: 'delivered-files',
                content: '',
                taskSummary: {
                  version: 1,
                  outputs: Array.from({ length: 9 }, (_, index) => ({
                    id: `delivery-${index}`,
                    title: 'attachment.pdf',
                    kind: 'document',
                    mimeType: 'application/pdf',
                    size: (index + 1) * 1024,
                    origin: 'tool',
                    resource: {
                      type: 'artifact',
                      artifactId: `file-${index}`,
                      artifactVersionId: `version-${index}`,
                    },
                  })),
                },
              }}
            />
          </section>
        </div>
      </main>
    </ThemeProvider>
  );
}

const root = document.getElementById('root');
if (root)
  createRoot(root).render(
    <React.StrictMode>
      <Preview />
    </React.StrictMode>,
  );
