import { useEffect, useMemo, useRef, useState } from 'react';
import {
  HTTPError,
  type Client,
  type ProjectSetupChoice,
  type ProjectSetupInitialSettings,
  type ProjectSetupPreview,
  type ProjectSetupNewPreviewInput,
  type XpertProjectTypeRef,
} from '@xpert-ai/xpert-sdk';

type State = {
  input: ProjectSetupNewPreviewInput;
  preview: ProjectSetupPreview;
};
type Recovery = {
  state: State;
  status: 'not_attempted' | 'unknown' | 'rejected';
  found: boolean;
};

function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object')
    return (
      '{' +
      Object.entries(value)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([key, v]) => JSON.stringify(key) + ':' + canonical(v))
        .join(',') +
      '}'
    );
  return JSON.stringify(value);
}
async function digest(value: unknown) {
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(canonical(value)),
  );
  return Array.from(new Uint8Array(bytes), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('');
}

export function useProjectSetup(
  client: Client | null,
  entryXpertId: string | undefined,
  projectType: XpertProjectTypeRef,
  name: string,
  enabled: boolean,
  onReady: (
    id: string,
    preview?: ProjectSetupPreview,
    choice?: ProjectSetupChoice,
  ) => void,
) {
  const { applicationKey, projectTypeKey } = projectType;
  const active =
    enabled && !!client && !!entryXpertId && applicationKey !== 'platform';
  const [choice, pick] = useState<ProjectSetupChoice | null>();
  const [roles, assign] = useState<Record<string, string>>({});
  const [settings, edit] = useState<ProjectSetupInitialSettings>();
  const [state, setState] = useState<State>();
  const [failure, setFailure] = useState<'preview' | 'stale'>();
  const [recovery, setRecovery] = useState<Recovery>();
  const [refresh, setRefresh] = useState(0);
  const [sending, setSending] = useState(false);
  const request = useRef<AbortController | null>(null);
  const scope = useMemo(
    () => (active ? crypto.randomUUID() : ''),
    [client, active, entryXpertId, applicationKey, projectTypeKey],
  );
  const [current, track] = useState(scope);
  useEffect(() => {
    track(scope);
    pick(undefined);
    assign({});
    edit(undefined);
    setState(undefined);
    setFailure(undefined);
    setRecovery(undefined);
    setSending(false);
    return () => {
      request.current?.abort();
      request.current = null;
    };
  }, [scope]);
  const input = useMemo(
    () => ({
      requestId: scope,
      projectType: { applicationKey, projectTypeKey },
      entryXpertId: entryXpertId ?? '',
      name: name.trim() || undefined,
      choice: choice ?? undefined,
      appointmentIds: roles,
      initialSettings: settings,
    }),
    [
      scope,
      applicationKey,
      projectTypeKey,
      entryXpertId,
      name,
      choice,
      roles,
      settings,
    ],
  );
  useEffect(() => {
    if (!client || !active || current !== scope || choice === null || recovery)
      return;
    const signal = new AbortController();
    const timer = setTimeout(() => {
      void Promise.resolve()
        .then(() =>
          client.projects.previewSetup(input, { signal: signal.signal }),
        )
        .then((preview) => {
          if (signal.signal.aborted) return;
          setFailure(undefined);
          const [scenario] = preview.scenarios;
          if (
            !input.choice &&
            preview.scenarios.length === 1 &&
            scenario.targets.length === 1
          ) {
            pick({ sopKey: scenario.sopKey, ...scenario.targets[0] });
          } else setState({ input, preview });
        })
        .catch(() => {
          if (!signal.signal.aborted) setFailure('preview');
        });
    }, 180);
    return () => {
      clearTimeout(timer);
      signal.abort();
    };
  }, [client, input, active, current, scope, refresh, recovery]);
  const fresh = state?.input === input ? state.preview : undefined;
  const preview = state?.preview;
  const skip =
    !active ||
    choice === null ||
    !!(fresh && !fresh.scenarios.length && !fresh.issues.length && !choice);
  const ready = !!(
    !recovery &&
    fresh?.previewDigest &&
    !fresh.issues.length &&
    fresh.initialPipeline?.expectedConfigurationDigest &&
    choice &&
    !failure
  );
  const retry = () => {
    setFailure(undefined);
    setState(undefined);
    setRefresh((n) => n + 1);
  };
  const choose = (next: ProjectSetupChoice | null | undefined) => {
    pick(next);
    assign({});
    edit(undefined);
    setFailure(undefined);
    if (next === undefined) retry();
  };
  const submit = async () => {
    if (
      !client ||
      request.current ||
      !choice ||
      !state ||
      !fresh?.initialPipeline ||
      !fresh.previewDigest ||
      !ready
    )
      return;
    const controller = new AbortController();
    request.current = controller;
    setSending(true);
    try {
      const result = await client.projects.createWithSetup(
        {
          projectType: input.projectType,
          entryXpertId: input.entryXpertId,
          requestId: scope,
          name: name.trim(),
          choice,
          appointmentIds: fresh.appointmentIds,
          previewDigest: fresh.previewDigest,
          initialSettings: fresh.initialPipeline.settings,
        },
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      const status = result.pipeline.status;
      if (
        result.projectId === fresh.projectId &&
        status === 'configured' &&
        result.pipeline.bindingId === fresh.initialPipeline.expectedBindingId
      )
        onReady(result.projectId, fresh, choice);
      else
        setRecovery({
          state,
          status: status === 'configured' ? 'unknown' : status,
          found: result.projectId === fresh.projectId,
        });
    } catch (error) {
      if (controller.signal.aborted) return;
      if (
        error instanceof HTTPError &&
        [400, 409].includes(error.status) &&
        error.text.includes('PREVIEW_STALE')
      )
        setFailure('stale');
      else setRecovery({ state, status: 'unknown', found: false });
    } finally {
      if (request.current === controller) {
        request.current = null;
        setSending(false);
      }
    }
  };
  const check = async () => {
    if (!client || !recovery || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setSending(true);
    const { projectId, initialPipeline } = recovery.state.preview;
    try {
      const project = await client.projects.get(projectId, {
        signal: controller.signal,
      });
      if (project.id !== projectId || controller.signal.aborted) return;
      setRecovery({ ...recovery, found: true });
      if (!initialPipeline) return;
      const saved = await client.projects.getSetupBinding(
        projectId,
        initialPipeline.expectedBindingId,
        { signal: controller.signal },
      );
      const { template, binding } = saved.configuration;
      if (
        saved.id === initialPipeline.expectedBindingId &&
        (await digest({ template, binding })) ===
          initialPipeline.expectedConfigurationDigest &&
        !controller.signal.aborted
      )
        onReady(projectId, recovery.state.preview, recovery.state.input.choice);
    } catch {
      /* An inaccessible project or binding is not evidence of a failed write. */
    } finally {
      if (request.current === controller) {
        request.current = null;
        setSending(false);
      }
    }
  };
  return {
    active,
    skip,
    ready,
    preview,
    choice,
    choose,
    assign,
    settings,
    edit,
    failure,
    retry,
    sending,
    submit,
    recovery,
    check,
    open: () => recovery && onReady(recovery.state.preview.projectId),
  };
}
