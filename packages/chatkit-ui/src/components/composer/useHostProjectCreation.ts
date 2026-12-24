import { useContext, useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import type {
  HostProjectCreation,
  ProjectCreationRequest,
} from '@xpert-ai/chatkit-types';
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
const created = z.object({ id: z.string().trim().min(1) });

export type CreationType = Awaited<
  ReturnType<HostProjectCreation['listTypes']>
>['items'][number];

/** Only the catalog knows whether a type belongs to an installed App. */
export function hostCreationKind(
  type: CreationType | undefined,
  direct: boolean,
): ProjectCreationRequest['kind'] | undefined {
  if (type?.binding.kind !== 'project') return;
  if (type.creation === 'application') return 'application';
  if (!direct && type.applicationKey === 'platform') return 'general';
}

export function useHostProjectCreation(host?: HostProjectCreation) {
  const send = useContext(ParentMessengerContext)?.sendCommand;
  const listTypes = host?.listTypes;
  const create = host?.create;
  return useMemo(() => {
    if (!listTypes || !create) return;
    // The iframe receives method placeholders. Embedded React may call the host directly.
    return {
      async listTypes(assistantId: string) {
        const request = { assistantId };
        const result =
          typeof listTypes === 'function'
            ? await listTypes(request)
            : await send?.('onProjectCreationTypes', request);
        return catalog.parse(result);
      },
      async create(request: ProjectCreationRequest) {
        const result =
          typeof create === 'function'
            ? await create(request)
            : await send?.('onCreateProject', request);
        return created.parse(result);
      },
    };
  }, [listTypes, create, send]);
}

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
            items: value.items.filter((item) => hostCreationKind(item, false)),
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
