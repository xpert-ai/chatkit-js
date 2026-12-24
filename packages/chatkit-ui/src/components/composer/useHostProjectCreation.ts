import { useContext, useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import type {
  HostProjectCreation,
  ProjectCreationCatalog,
  ProjectCreationRequest,
  ProjectCreationView,
  HostProjectRequest,
  ProjectTeamRequest,
} from '@xpert-ai/chatkit-types';
import { isAbortError } from '../../providers/stream/transport/errors';
import { ParentMessengerContext } from '../../providers/ParentMessenger';

const ref = z.object({
  applicationKey: z.string().min(1),
  projectTypeKey: z.string().min(1),
});
const label = z.union([
  z.string(),
  z.record(z.string(), z.string().optional()),
]);
const catalog = z.object({
  defaultProjectType: ref.optional(),
  items: z.array(
    ref.extend({
      applicationTitle: label,
      title: label,
      available: z.boolean(),
      binding: z.discriminatedUnion('kind', [
        z.object({ kind: z.literal('project') }),
        z.object({ kind: z.literal('entity'), providerKey: z.string() }),
      ]),
      creation: z.literal('application').optional(),
    }),
  ),
});
const identifier = z.string().min(1);
const team = z.object({
  projectType: ref,
  assistants: z.array(
    z.object({
      id: identifier,
      name: z.string(),
      requires: z.array(identifier).optional(),
    }),
  ),
  roles: z
    .array(
      z.object({
        key: identifier,
        title: z.string(),
        xpertIds: z.array(identifier),
      }),
    )
    .optional(),
});
const created = z.object({ id: z.string().trim().min(1) });

export type CreationType = ProjectCreationCatalog['items'][number];
const failure = z.object({
  success: z.literal(false),
  code: z.enum([
    'forbidden',
    'busy',
    'context_changed',
    'unavailable',
    'unknown',
  ]),
  message: z.string().optional(),
});

/** Only the catalog knows whether a type belongs to an installed App. */
export function hostCreationKind(
  type: CreationType | undefined,
): ProjectCreationRequest['kind'] | undefined {
  if (type?.binding.kind !== 'project') return;
  if (type.creation === 'application') return 'application';
  if (type.applicationKey === 'platform') return 'general';
}

export function useHostProjectCreation(host?: HostProjectCreation) {
  const send = useContext(ParentMessengerContext)?.sendCommand;
  return useMemo(() => {
    if (!host) return;
    const call = (request: HostProjectRequest) =>
      typeof host === 'function'
        ? host(request)
        : send?.('onProjectCreation', request);
    return {
      async listTypes(assistantId: string) {
        return catalog.parse(await call({ action: 'types', assistantId }));
      },
      async previewTeam(request: ProjectTeamRequest) {
        const data = team.parse(await call({ action: 'preview', ...request }));
        if (
          data.projectType.applicationKey !==
            request.projectType.applicationKey ||
          data.projectType.projectTypeKey !==
            request.projectType.projectTypeKey ||
          !data.assistants.some(({ id }) => id === request.assistantId)
        )
          throw new Error('Project team does not match the current selection');
        return data;
      },
      async prepareView(assistantId: string, view: ProjectCreationView) {
        const result = await call({ action: 'prepareView', assistantId, view });
        const denied = failure.safeParse(result);
        if (denied.success) return denied.data;
        const data = team.parse(result);
        if (!data.assistants.some(({ id }) => id === assistantId))
          throw new Error('Missing entry assistant');
        return data;
      },
      async create(
        request: ProjectCreationRequest,
        view?: ProjectCreationView,
      ) {
        try {
          const result = await call({
            action: 'create',
            ...request,
            ...(view && { view }),
          });
          const rejected = failure.safeParse(result);
          if (rejected.success) return rejected.data;
          return created.parse(result);
        } catch (error) {
          if (isAbortError(error)) return;
          // A lost reply does not establish that the write failed.
          return { success: false, code: 'unknown' } as const;
        }
      },
      async open(assistantId: string, view: ProjectCreationView, id: string) {
        return z
          .object({ opened: z.boolean() })
          .parse(await call({ action: 'open', assistantId, view, id })).opened;
      },
    };
  }, [host, send]);
}

export type ProjectCreationHost = NonNullable<
  ReturnType<typeof useHostProjectCreation>
>;

/** Read the signed-in catalog only while the manual selector is open. */
export function useHostCreationCatalog(
  host: ReturnType<typeof useHostProjectCreation>,
  assistantId?: string,
) {
  const [result, setResult] = useState<
    (z.output<typeof catalog> & { generalOnly: boolean }) | null
  >();
  useEffect(() => {
    setResult(undefined);
    if (!host || !assistantId) return;
    let current = true;
    host.listTypes(assistantId).then(
      (value) => {
        if (current)
          setResult({
            ...value,
            // A successful empty catalog without a declared default is the ordinary unclassified flow.
            generalOnly: !value.items.length && !value.defaultProjectType,
            items: value.items.filter((item) => hostCreationKind(item)),
          });
      },
      () => {
        if (current) setResult(null);
      },
    );
    return () => {
      current = false;
    };
  }, [host, assistantId]);
  return result;
}
