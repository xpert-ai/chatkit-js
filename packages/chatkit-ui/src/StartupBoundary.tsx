import { Component, type ReactNode } from 'react';
import { Button } from './components/ui/button';
import { useChatkitTranslation } from './i18n/useChatkitTranslation';
import { ThemeProvider, type ThemeProviderProps } from './providers/Theme';

class StartupImportError extends Error {}

/** Tag only the two entry imports. Ordinary render failures keep their existing path. */
export function failStartupImport(cause: unknown): never {
  throw new StartupImportError('ChatKit startup import failed', { cause });
}

function StartupFailure() {
  const { t } = useChatkitTranslation();
  return (
    <main
      role="alert"
      className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background p-4 text-center text-sm text-foreground"
    >
      <p>{t('startup.loadFailed')}</p>
      <Button onClick={() => window.location.reload()}>
        {t('startup.reload')}
      </Button>
    </main>
  );
}

/** Unmount the failed runtime so its pending host commands are rejected. */
export class StartupBoundary extends Component<
  { children: ReactNode; theme?: ThemeProviderProps['theme'] },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError(error: unknown) {
    if (!(error instanceof StartupImportError)) throw error;
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <ThemeProvider theme={this.props.theme}>
        <StartupFailure />
      </ThemeProvider>
    );
  }
}
