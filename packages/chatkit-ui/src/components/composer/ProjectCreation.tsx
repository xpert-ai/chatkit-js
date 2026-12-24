import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
} from 'react';
import type { Client, ProjectCreationTeam } from '@xpert-ai/xpert-sdk';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import { getSurfaceThemeStyle } from '../../lib/theme-surfaces';
import { useTheme } from '../../providers/Theme';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { ProjectCreateForm } from './ProjectCreateForm';

type Fields = ComponentProps<typeof ProjectCreateForm>;
type Props = Pick<
  Fields,
  'types' | 'projectType' | 'onTypeChange' | 'onCancel' | 'canCreate'
> & {
  assistantId: string;
  selectTeam?: boolean;
  manual?: boolean;
  source?: {
    viewKey: string;
    team: ProjectCreationTeam;
    open: (id: string) => Promise<boolean>;
  };
  client: Client;
  setup?: boolean;
  onManualCreate?: (name: string) => void;
  onCreated: NonNullable<Fields['onConfigured']>;
};

export function ProjectCreation({
  assistantId,
  selectTeam,
  manual,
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
  const preview = useCallback(
    (xpertId: string) =>
      source
        ? Promise.resolve(source.team)
        : client.projects.assistants({ xpertId }),
    [source, client],
  );
  useEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
    },
    [client, assistantId, manual, source],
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
        if (selectTeam && !xpertIds?.length) {
          setError(true);
          return;
        }
        const result = await client.projects.create(
          {
            name: trimmed,
            projectType: fields.projectType,
            xpertIds: xpertIds ?? [assistantId],
          },
          {
            signal: controller.signal,
            ...(manual && { entryXpertId: assistantId }),
            ...(source && { viewKey: source.viewKey }),
          },
        );
        if (controller.signal.aborted) return;
        if (!result?.id?.trim()) {
          setError('unknown');
          return;
        }
        id = result.id;
      }
      if (source) {
        // Once committed, a failed navigation may only repeat the open operation.
        setCreated(id);
        if (!(await source.open(id)) || controller.signal.aborted) return;
      }
      onCreated(id);
    } catch (cause) {
      if (controller.signal.aborted) return;
      const status =
        typeof cause === 'object' && cause !== null && 'status' in cause
          ? cause.status
          : undefined;
      const rejected =
        typeof status === 'number' &&
        status >= 400 &&
        status < 500 &&
        status !== 408 &&
        status !== 409;
      setError(manual && !rejected ? 'unknown' : true);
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
      setupClient={setup && !onManualCreate && !manual ? client : null}
      entryXpertId={assistantId}
      onConfigured={onCreated}
      previewTeam={selectTeam ? preview : undefined}
      name={name}
      onNameChange={setName}
      creating={creating}
      error={error}
      onSubmit={(_, ids) => void submit(ids)}
    />
  );
  if (!manual) return form;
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
