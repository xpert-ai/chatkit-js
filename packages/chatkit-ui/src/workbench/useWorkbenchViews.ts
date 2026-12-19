import { reservedPreview } from './office-preview/manifest';
import { viewAccessStatus } from './remote-view/recovery';
import { useEffect, useMemo, useState } from 'react';
import type {
  Client,
  XpertExtensionViewManifest,
  XpertViewRuntimeScopeInput,
} from '@xpert-ai/xpert-sdk';
import { useChatkitTranslation } from '../i18n/useChatkitTranslation';

type ViewState = {
  // A failed request settles its own scope without authorizing retained views there.
  settledScope: string | null;
  viewsScope: string | null;
  retentionKey: string | null;
  views: XpertExtensionViewManifest[];
  loading: boolean;
  settledRevision: number | null;
  error: string | null;
  projectAccessDenied?: boolean;
};
const emptyState: ViewState = {
  settledScope: null,
  viewsScope: null,
  retentionKey: null,
  views: [],
  loading: false,
  settledRevision: null,
  error: null,
};

/** Keep Assistant views mounted while revalidating their new runtime context. */
export function useWorkbenchViews({
  client,
  hostId,
  scopeKey,
  retentionKey = scopeKey,
  runtimeScope,
  enabled,
  ready,
  locale,
  revision,
}: {
  client: Pick<Client['viewHosts'], 'listSlotViews'>;
  hostId: string;
  scopeKey: string;
  retentionKey?: string;
  runtimeScope: XpertViewRuntimeScopeInput;
  enabled: boolean;
  ready: boolean;
  locale: string;
  revision: number;
}) {
  const [state, setState] = useState(emptyState);
  const { t } = useChatkitTranslation();
  const failureMessage = t('workbench.loadFailed');
  useEffect(() => {
    if (!enabled) {
      setState(emptyState);
      return;
    }
    if (!ready) return;
    const controller = new AbortController();
    setState((previous) => ({
      ...(previous.retentionKey === retentionKey ? previous : emptyState),
      retentionKey,
      loading: true,
      projectAccessDenied: false,
      error: null,
    }));
    void client
      .listSlotViews('agent', hostId, 'agent.workbench', {
        signal: controller.signal,
        runtimeScope,
      })
      .then((manifests) => {
        if (controller.signal.aborted) return;
        const views = manifests
          .filter(
            (view) =>
              view.visible !== false &&
              view.workbench?.fixed !== false &&
              view.view.type === 'remote_component' &&
              view.view.component.isolation === 'iframe',
          )
          .sort(
            (left, right) =>
              (left.workbench?.menu?.order ?? left.order ?? 0) -
                (right.workbench?.menu?.order ?? right.order ?? 0) ||
              left.key.localeCompare(right.key),
          );
        setState({
          settledScope: scopeKey,
          viewsScope: scopeKey,
          retentionKey,
          views,
          loading: false,
          settledRevision: revision,
          error: null,
        });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const message =
          error instanceof Error && error.message.trim()
            ? error.message
            : failureMessage;
        const status = viewAccessStatus(error);
        const unavailable = status !== undefined;
        const projectAccessDenied =
          Boolean(runtimeScope.projectId) && (status === 403 || status === 404);
        setState((previous) => ({
          ...(unavailable ? { ...emptyState, retentionKey } : previous),
          settledScope: scopeKey,
          loading: false,
          settledRevision: revision,
          projectAccessDenied,
          error: message,
        }));
      });
    return () => controller.abort();
  }, [
    client,
    hostId,
    scopeKey,
    retentionKey,
    runtimeScope,
    enabled,
    ready,
    locale,
    revision,
    failureMessage,
  ]);

  const current =
    enabled && state.retentionKey === retentionKey ? state : emptyState;
  const settled = current.settledScope === scopeKey;
  const error = settled ? current.error : null;
  const loading = enabled && (!ready || !settled || current.loading);
  // Preview frames may only be opened by a bound file source, never as
  // ordinary navigable tabs (including deep links and restored tabs).
  const views = useMemo(
    () => current.views.filter((view) => !reservedPreview(view)),
    [current.views],
  );
  const officeViews = useMemo(
    () =>
      ready && !error && current.viewsScope === scopeKey
        ? current.views.filter(reservedPreview)
        : [],
    [ready, error, current.viewsScope, current.views, scopeKey],
  );
  const menuViews = useMemo(
    () => views.filter((view) => view.workbench?.menu?.enabled !== false),
    [views],
  );
  return {
    views,
    officeViews,
    projectAccessDenied: current.projectAccessDenied,
    menuViews,
    viewsScope: current.viewsScope,
    loading,
    // Keep authorization pending without making retained discovery content jump.
    // Initial discovery and an explicit reload still provide loading feedback.
    showLoading:
      loading &&
      !error &&
      (current.viewsScope === null || current.settledRevision !== revision),
    error,
  };
}
