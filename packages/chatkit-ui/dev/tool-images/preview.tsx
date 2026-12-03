import * as React from 'react';
import { createRoot } from 'react-dom/client';
import type {
  TMessageContentComponent,
  TMessageComponentStep,
} from '@xpert-ai/chatkit-types';
import { ThemeProvider } from '../../src/providers/Theme';
import { ParentMessengerContext } from '../../src/providers/ParentMessenger';
import { ToolComponentGroup } from '../../src/components/thread/messages/tool-component-group';
import { initI18n } from '../../src/i18n';
import '../../src/index.css';

// Local, synthetic tool history. No platform API, account or conversation is used.
initI18n().changeLanguage('zh-CN');
const query = new URLSearchParams(location.search);
const dark = query.has('dark');
const previewUrl = new URL(
  '../../../../docs/images/chatkit-architecture_en.png',
  import.meta.url,
).href;
type Host = NonNullable<
  React.ComponentProps<typeof ParentMessengerContext.Provider>['value']
>;
const unregister = () => () => undefined;
const host: Host = {
  isParentAvailable: true,
  sendCommand: async () => ({ previewUrl }),
  sendEvent: () => undefined,
  updateComposer: async () => undefined,
  focusComposer: async () => undefined,
  registerOnSetOptions: unregister,
  registerOnSetPetEnabled: unregister,
  registerOnSetComposerValue: unregister,
  registerOnSetRuntimeCapabilities: unregister,
  registerOnFocusComposer: unregister,
};
const call: TMessageContentComponent<Partial<TMessageComponentStep>> = {
  id: 'image-call',
  type: 'component',
  executionId: 'example-run',
  data: {
    category: 'Tool',
    title: '查看图像',
    status: 'success',
    tool: 'view_image',
    presentation: {
      version: 1,
      activity: { kind: 'image', action: 'view' },
      images: [
        {
          type: 'image',
          artifactId: 'fixture',
          artifactVersionId: 'one',
          sha256: 'a'.repeat(64),
          mimeType: 'image/png',
          source: 'sandbox',
          modelDetail: 'high',
          title: 'ChatKit 架构图',
          width: 2816,
          height: 1536,
        },
      ],
    },
  },
};

function Preview() {
  return (
    <ThemeProvider
      theme={{
        colorScheme: dark ? 'dark' : 'light',
        radius: dark ? 'sharp' : 'round',
        density: dark ? 'compact' : 'spacious',
      }}
    >
      <main className="min-h-screen bg-background p-8 text-foreground">
        <section className="mx-auto max-w-3xl space-y-8 pt-12">
          <p className="text-lg">我已查看图片，以下是工具返回的图像。</p>
          <ParentMessengerContext.Provider value={host}>
            <div>
              <ToolComponentGroup items={[call]} hasFollowingItem />
            </div>
          </ParentMessengerContext.Provider>
          <p className="text-sm text-muted-foreground">点击缩略图查看大图。</p>
        </section>
      </main>
    </ThemeProvider>
  );
}
const root = document.getElementById('root');
if (root) createRoot(root).render(<Preview />);
