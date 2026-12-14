import * as React from 'react';
import { createRoot } from 'react-dom/client';
import type { RequestUserInputQuestions } from '@xpert-ai/chatkit-types';
import { ThemeProvider } from '../../src/providers/Theme';
import { RequestUserInputPanel } from '../../src/components/composer/request-user-input-panel';
import { useStreamUserInput } from '../../src/providers/stream/interrupts/useStreamUserInput';
import { Button } from '../../src/components/ui/button';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '../../src/components/ui/select';
import { initI18n } from '../../src/i18n';
import '../../src/index.css';

initI18n().changeLanguage('zh-CN');
// Synthetic tool request through the production pending-input and response flow.
const params: RequestUserInputQuestions = {
  schemaVersion: 1,
  mode: 'blocking',
  purpose: 'clarification',
  questions: [
    {
      id: 'report_scope',
      header: '问题',
      question:
        '**这次报告要使用哪个数据范围？**\n\n我已经读取了当前项目的配置。建议先使用 `current_month`，也可以选择完整历史数据，或在下面自行说明日期与筛选条件。\n\n- **本月数据**：报告更聚焦，适合日常检查。\n- **全部历史数据**：便于分析长期趋势。\n\n可参考 [Markdown 格式说明](https://www.markdownguide.org/basic-syntax/)，或输入自己的要求。',
      options: [
        { label: '使用本月数据', description: '从本月第一天到今天。' },
        {
          label: '使用全部历史数据',
          description: '包含当前项目全部可访问的数据。',
        },
      ],
    },
  ],
};

function Preview() {
  const {
    pendingRequestUserInput,
    waitForRequestUserInput,
    clearPendingRequestUserInput,
    submitRequestUserInput,
  } = useStreamUserInput();
  const [dark, setDark] = React.useState(
    new URLSearchParams(location.search).has('dark'),
  );
  const [density, setDensity] = React.useState<
    'compact' | 'normal' | 'spacious'
  >(dark ? 'compact' : 'spacious');
  const [radius, setRadius] = React.useState<
    'sharp' | 'soft' | 'round' | 'pill'
  >(() => {
    const value = new URLSearchParams(location.search).get('radius');
    return value === 'sharp' ||
      value === 'soft' ||
      value === 'round' ||
      value === 'pill'
      ? value
      : dark
        ? 'sharp'
        : 'round';
  });
  const [receipt, setReceipt] = React.useState('');
  const sequence = React.useRef(0);
  const ask = React.useCallback(() => {
    setReceipt('');
    const id = `preview-question-${++sequence.current}`;
    void waitForRequestUserInput(
      { id, name: 'request_user_input', args: params },
      params,
    )
      .then((message) => setReceipt(JSON.stringify(message.content, null, 2)))
      .catch(() => {});
  }, [waitForRequestUserInput]);
  React.useEffect(() => {
    ask();
    return () => clearPendingRequestUserInput();
  }, [ask, clearPendingRequestUserInput]);

  return (
    <ThemeProvider
      theme={{
        colorScheme: dark ? 'dark' : 'light',
        radius,
        density,
      }}
    >
      <main className="min-h-screen bg-background px-4 py-8 text-foreground">
        <div className="mx-auto max-w-4xl space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              普通对话问题卡片 · 本地示例
            </p>
            <div className="flex flex-wrap gap-3">
              <Select
                value={density}
                onValueChange={(value) => {
                  if (
                    value === 'compact' ||
                    value === 'normal' ||
                    value === 'spacious'
                  )
                    setDensity(value);
                }}
              >
                <SelectTrigger aria-label="密度">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="compact">紧凑</SelectItem>
                  <SelectItem value="normal">标准</SelectItem>
                  <SelectItem value="spacious">宽松</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={radius}
                onValueChange={(value) => {
                  if (
                    value === 'sharp' ||
                    value === 'soft' ||
                    value === 'round' ||
                    value === 'pill'
                  )
                    setRadius(value);
                }}
              >
                <SelectTrigger aria-label="圆角">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sharp">直角</SelectItem>
                  <SelectItem value="soft">柔和</SelectItem>
                  <SelectItem value="round">圆角</SelectItem>
                  <SelectItem value="pill">胶囊</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline" onClick={() => setDark(!dark)}>
                切换主题
              </Button>
              <Button variant="outline" onClick={ask}>
                重新提问
              </Button>
            </div>
          </header>
          <p>请帮我整理一份项目数据报告。</p>
          <RequestUserInputPanel
            request={pendingRequestUserInput}
            onSubmit={submitRequestUserInput}
            onDismiss={() => submitRequestUserInput([], 'cancelled')}
            attachToComposer={false}
          />
          {receipt && (
            <section aria-label="提交结果" className="space-y-3">
              <p>本次回答已提交。点击“重新提问”可继续体验。</p>
              <pre
                className="overflow-auto rounded-chat-panel bg-muted p-4 text-xs"
                data-testid="receipt"
              >
                {receipt}
              </pre>
            </section>
          )}
        </div>
      </main>
    </ThemeProvider>
  );
}
const root = document.getElementById('root');
if (root) createRoot(root).render(<Preview />);
