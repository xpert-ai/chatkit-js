import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
} from 'react';
import type {
  ProjectCreationRequest,
  ProjectCreationView,
  ProjectTeamPreview,
} from '@xpert-ai/chatkit-types';
import type { Client } from '@xpert-ai/xpert-sdk';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import { getSurfaceThemeStyle } from '../../lib/theme-surfaces';
import { useTheme } from '../../providers/Theme';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { ProjectCreateForm } from './ProjectCreateForm';
import type { ProjectCreationHost } from './useHostProjectCreation';

type Fields = ComponentProps<typeof ProjectCreateForm>;
type Props = Pick<
  Fields,
  'types' | 'projectType' | 'onTypeChange' | 'onCancel' | 'canCreate'
> & {
  assistantId: string;
  kind?: ProjectCreationRequest['kind'];
  host?: ProjectCreationHost;
  source?: { view: ProjectCreationView; team: ProjectTeamPreview };
  client: Client;
  setup?: boolean;
  onManualCreate?: (name: string) => void;
  onCreated: NonNullable<Fields['onConfigured']>;
};

export function ProjectCreation({
  assistantId,
  kind,
  host,
  source,
  client,
  setup,
  onManualCreate,
  onCreated,
  ...fields
}: Props) {
  const { theme } = useTheme();
  const { t } = useChatkitTranslation();
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<Fields['error']>(false);
  const [created, setCreated] = useState<string>();
  const request = useRef<AbortController | null>(null);
  const preview = useCallback(async () => {
    if (!source) throw new Error('Missing project view');
    return source.team;
  }, [source]);
  useEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
    },
    [client, assistantId, host, source],
  );

  async function submit(xpertIds?: string[]) {
    const trimmed = name.trim();
    if (!trimmed || request.current || !fields.canCreate || error === 'unknown')
      return;
    if (onManualCreate) return onManualCreate(trimmed);
    const controller = new AbortController();
    request.current = controller;
    setCreating(true);
    setError(false);
    try {
      let id = created;
      if (!id) {
        const result =
          host && kind
            ? await host.create(
                {
                  assistantId,
                  kind,
                  name: trimmed,
                  projectType: fields.projectType,
                  ...(xpertIds && { xpertIds }),
                },
                source?.view,
              )
            : await client.projects.create(
                {
                  name: trimmed,
                  xpertIds: [assistantId],
                  projectType: fields.projectType,
                },
                { signal: controller.signal },
              );
        if (controller.signal.aborted || !result) return;
        if ('code' in result) {
          setError(result.code === 'unknown' ? 'unknown' : true);
          return;
        }
        id = result.id;
      }
      if (source && host) {
        // Once committed, a failed navigation may only repeat the open operation.
        setCreated(id);
        if (
          !(await host.open(assistantId, source.view, id)) ||
          controller.signal.aborted
        )
          return;
      }
      onCreated(id);
    } catch {
      if (!controller.signal.aborted) setError(true);
    } finally {
      if (request.current === controller) {
        request.current = null;
        setCreating(false);
      }
    }
  }

  const form = (
    <ProjectCreateForm
      {...fields}
      setupClient={setup && !onManualCreate && !(host && kind) ? client : null}
      entryXpertId={assistantId}
      onConfigured={onCreated}
      previewTeam={
        source
          ? preview
          : kind === 'application'
            ? host?.previewTeam
            : undefined
      }
      name={name}
      onNameChange={setName}
      creating={creating}
      error={error}
      onSubmit={(_, ids) => void submit(ids)}
    />
  );
  if (!host) return form;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !creating) fields.onCancel();
      }}
    >
      <DialogContent
        style={getSurfaceThemeStyle(theme)}
        aria-describedby={undefined}
        className="w-[25rem] max-w-[calc(100vw-1rem)]"
      >
        <DialogHeader>
          <DialogTitle>{t('composer.projects.new')}</DialogTitle>
        </DialogHeader>
        {created ? (
          <>
            {!creating && (
              <p role="alert">{t('composer.projects.createdNotOpened')}</p>
            )}
            <Button disabled={creating} onClick={() => void submit()}>
              {t('composer.projects.reopen')}
            </Button>
          </>
        ) : (
          form
        )}
      </DialogContent>
    </Dialog>
  );
}
