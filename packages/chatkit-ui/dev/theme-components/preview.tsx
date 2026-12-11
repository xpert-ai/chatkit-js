import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { useTranslation } from 'react-i18next';
import { NativeSelect } from '@xpert-ai/chatkit-primitives';
import { ThemeProvider } from '../../src/providers/Theme';
import { Samples } from './samples';
import {
  baselineCss,
  densities,
  initialSettings,
  isSettings,
  radii,
  schemes,
  sections,
  type Settings,
} from './settings';
import './copy';
import '../../src/index.css';

function TokenValues({ settings }: { settings: Settings }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [values, setValues] = React.useState('');
  React.useLayoutEffect(() => {
    const probes = ref.current?.querySelectorAll<HTMLElement>('[data-probe]');
    if (!probes) return;
    setValues(
      Array.from(probes)
        .map((element) => {
          const computed = getComputedStyle(element);
          return `${element.dataset.probe}: ${element.dataset.probe === 'panel' || element.dataset.probe === 'item' ? computed.borderTopLeftRadius : computed.width}`;
        })
        .join(' · '),
    );
  }, [settings]);
  return (
    <div
      ref={ref}
      className="mb-4 border-b border-border pb-3 text-xs text-muted-foreground"
    >
      <span data-testid="token-values">{values}</span>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute invisible"
      >
        <div data-probe="panel" className="rounded-chat-panel" />
        <div data-probe="item" className="rounded-chat-item" />
        <div data-probe="padding" style={{ width: 'var(--density-padding)' }} />
        <div data-probe="gap" style={{ width: 'var(--density-gap)' }} />
      </div>
    </div>
  );
}

function Surface({ baseline }: { baseline: boolean }) {
  const [settings, setSettings] = React.useState(initialSettings);
  React.useEffect(() => {
    const receive = (event: MessageEvent<unknown>) => {
      if (
        event.origin !== location.origin ||
        event.source !== parent ||
        !isSettings(event.data)
      )
        return;
      setSettings(event.data);
    };
    window.addEventListener('message', receive);
    parent.postMessage('theme-preview-ready', location.origin);
    return () => window.removeEventListener('message', receive);
  }, []);
  return (
    <ThemeProvider theme={settings}>
      {baseline && <style>{baselineCss(settings)}</style>}
      <main className="min-h-screen bg-background p-4 text-foreground sm:p-6">
        <TokenValues settings={settings} />
        <Samples section={settings.section} />
      </main>
    </ThemeProvider>
  );
}

function Comparison() {
  const { t } = useTranslation('themePreview');
  const [settings, setSettings] = React.useState(initialSettings);
  const baselineRef = React.useRef<HTMLIFrameElement>(null);
  const currentRef = React.useRef<HTMLIFrameElement>(null);
  const send = React.useCallback(() => {
    for (const frame of [baselineRef.current, currentRef.current])
      frame?.contentWindow?.postMessage(settings, location.origin);
  }, [settings]);
  React.useEffect(() => {
    send();
    history.replaceState(null, '', `?${new URLSearchParams(settings)}`);
  }, [settings, send]);
  React.useEffect(() => {
    const receive = (event: MessageEvent<unknown>) => {
      if (
        event.origin === location.origin &&
        event.data === 'theme-preview-ready' &&
        (event.source === baselineRef.current?.contentWindow ||
          event.source === currentRef.current?.contentWindow)
      )
        send();
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [send]);
  const controls = [
    { key: 'radius', values: radii },
    { key: 'density', values: densities },
    { key: 'colorScheme', values: schemes },
    { key: 'section', values: sections },
  ] as const;
  return (
    <ThemeProvider theme={settings}>
      <main className="min-h-screen bg-background p-4 text-foreground sm:p-6">
        <div className="mx-auto max-w-[1680px]">
          <header className="mb-5 space-y-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                {t('title')}
              </h1>
              <p className="mt-2 max-w-4xl text-sm leading-relaxed text-muted-foreground">
                {t('intro')} {t('snapshot')}
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-4">
              {controls.map(({ key, values }) => (
                <label
                  key={key}
                  className="min-w-32 space-y-1.5 text-xs text-muted-foreground"
                >
                  <span>{t(key)}</span>
                  <NativeSelect
                    aria-label={t(key)}
                    value={settings[key]}
                    onChange={(event) => {
                      const next = { ...settings, [key]: event.target.value };
                      if (isSettings(next)) setSettings(next);
                    }}
                  >
                    {values.map((value) => (
                      <option key={value} value={value}>
                        {t(value)}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
              ))}
            </div>
          </header>
          <div className="grid gap-5 lg:grid-cols-2">
            {(['baseline', 'current'] as const).map((version) => (
              <section key={version} className="min-w-0">
                <h2 className="mb-2 text-sm font-semibold">{t(version)}</h2>
                <iframe
                  ref={version === 'baseline' ? baselineRef : currentRef}
                  data-testid={version}
                  title={t(version)}
                  src={`./?surface=${version}`}
                  onLoad={send}
                  className="h-[calc(100dvh-15rem)] min-h-[480px] w-full border border-border bg-background"
                />
              </section>
            ))}
          </div>
        </div>
      </main>
    </ThemeProvider>
  );
}

const surface = new URLSearchParams(location.search).get('surface');
if (surface === 'baseline')
  document.documentElement.setAttribute('data-theme-preview-baseline', '');
const root = document.getElementById('root');
if (root)
  createRoot(root).render(
    surface ? <Surface baseline={surface === 'baseline'} /> : <Comparison />,
  );
