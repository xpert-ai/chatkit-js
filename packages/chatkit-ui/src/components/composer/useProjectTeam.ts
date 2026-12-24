import { useEffect, useMemo, useState } from 'react';
import type {
  ProjectCreationTeam,
  XpertProjectTypeRef,
} from '@xpert-ai/xpert-sdk';

export type PreviewTeam = (xpertId: string) => Promise<ProjectCreationTeam>;

export function useProjectTeam(
  preview: PreviewTeam | undefined,
  assistantId: string | undefined,
  { applicationKey, projectTypeKey }: XpertProjectTypeRef,
) {
  const [attempt, setAttempt] = useState(0);
  const request = useMemo(
    () =>
      preview && assistantId
        ? {
            load: async () => {
              const team = await preview(assistantId);
              if (
                team.projectType.applicationKey !== applicationKey ||
                team.projectType.projectTypeKey !== projectTypeKey ||
                !team.assistants.some(({ id }) => id === assistantId)
              ) {
                throw new Error(
                  'Project team does not match the current selection',
                );
              }
              return team;
            },
            assistantId,
          }
        : undefined,
    [preview, assistantId, applicationKey, projectTypeKey],
  );
  const [result, setResult] = useState<{
    request: typeof request;
    data: ProjectCreationTeam | null;
    selected?: string[];
  }>();
  useEffect(() => {
    if (!request) return;
    let active = true;
    request.load().then(
      (data) => {
        if (active) setResult({ request, data });
      },
      () => {
        if (active) setResult({ request, data: null });
      },
    );
    return () => {
      active = false;
    };
  }, [request, attempt]);

  if (!request) return;
  if (result?.request !== request) return { state: 'loading' } as const;
  if (!result.data)
    return {
      state: 'error',
      retry: () => {
        setResult(undefined);
        setAttempt((n) => n + 1);
      },
    } as const;

  const { assistants, roles } = result.data;
  const candidates = new Map(assistants.map((item) => [item.id, item]));
  // Keep explicit selections separate from dependencies so removing the last
  // parent releases any dependency the user didn't explicitly select.
  const roots = new Set(result.selected ?? candidates.keys());
  const required = new Set([request.assistantId]);
  const included = new Set([...roots, ...required]);
  for (const id of included) {
    for (const dependency of candidates.get(id)?.requires ?? []) {
      if (dependency === id || !candidates.has(dependency)) continue;
      required.add(dependency);
      included.add(dependency);
    }
  }
  function change(ids: string[], checked: boolean) {
    const next = new Set(roots);
    for (const id of ids) {
      if (checked) next.add(id);
      else next.delete(id);
    }
    setResult((current) =>
      current && current.request === request
        ? { ...current, selected: [...next] }
        : current,
    );
  }
  return {
    state: 'ready',
    ids: assistants.filter(({ id }) => included.has(id)).map(({ id }) => id),
    assistants: assistants.map((item) => ({
      ...item,
      checked: included.has(item.id),
      locked: required.has(item.id),
    })),
    roles:
      roles?.map((role) => {
        const ids = role.xpertIds.filter((id) => candidates.has(id));
        const count = ids.filter((id) => included.has(id)).length;
        return {
          ...role,
          ids,
          checked: count > 0 && count === ids.length,
          mixed: count > 0 && count < ids.length,
          disabled: ids.every((id) => required.has(id)),
        };
      }) ?? [],
    change,
  } as const;
}
