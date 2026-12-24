import type { ProjectCreationHost } from './useHostProjectCreation';
import { ProjectTeamFields } from './ProjectTeamFields';
import { useProjectTeam } from './useProjectTeam';
import { useProjectSetup } from './useProjectSetup';
import { ProjectSetupFields } from './ProjectSetupFields';
import type {
  Client,
  ProjectSetupPreview,
  ProjectSetupChoice,
} from '@xpert-ai/xpert-sdk';
import { useId, type FormEvent } from 'react';
import type {
  XpertProjectTypeRef,
  XpertProjectTypeSummary,
} from '@xpert-ai/xpert-sdk';
import { resolveLocalizedText } from '../../i18n/localized-text';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';

const typeKey = (type: XpertProjectTypeRef) =>
  JSON.stringify([type.applicationKey, type.projectTypeKey]);

const controlClassName =
  'h-[max(1.75rem,calc(2rem*var(--chat-density-scale,1)))] px-[calc(0.75rem*var(--chat-density-scale,1))] py-[calc(0.25rem*var(--chat-density-scale,1))]';

export function ProjectCreateForm({
  types,
  previewTeam,
  projectType,
  onTypeChange,
  name,
  onNameChange,
  creating: ordinaryCreating,
  setupClient,
  entryXpertId,
  onConfigured,
  error,
  canCreate,
  onCancel,
  onSubmit,
}: {
  types: XpertProjectTypeSummary[];
  previewTeam?: ProjectCreationHost['previewTeam'];
  projectType: XpertProjectTypeRef;
  onTypeChange: (type: XpertProjectTypeRef) => void;
  name: string;
  onNameChange: (name: string) => void;
  creating: boolean;
  setupClient?: Client | null;
  entryXpertId?: string;
  onConfigured?: (
    id: string,
    preview?: ProjectSetupPreview,
    choice?: ProjectSetupChoice,
  ) => void;
  error: boolean | 'unknown';
  canCreate: boolean;
  onCancel: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>, xpertIds?: string[]) => void;
}) {
  const { t, i18n } = useChatkitTranslation();
  const setup = useProjectSetup(
    setupClient ?? null,
    entryXpertId,
    projectType,
    name,
    canCreate && !!onConfigured,
    (id, preview, choice) => onConfigured?.(id, preview, choice),
  );
  const team = useProjectTeam(previewTeam, entryXpertId, projectType);
  const teamReady = !previewTeam || team?.state === 'ready';
  const creating = ordinaryCreating || setup.sending;
  const frozen = creating || error === 'unknown';
  const typeId = useId();
  const selectedType = types.find(
    (type) => typeKey(type) === typeKey(projectType),
  );
  return (
    <form
      data-slot="composer-project-create-form"
      className="grid min-h-0 overflow-y-auto gap-[calc(0.75rem*var(--chat-density-scale,1))] p-[calc(0.25rem*var(--chat-density-scale,1))]"
      onSubmit={(event) => {
        event.preventDefault();
        if (!teamReady || error === 'unknown') return;
        if (setup.skip) return onSubmit(event, team?.ids);
        if (!creating && canCreate && name.trim()) void setup.submit();
      }}
    >
      {types.some((type) => type.available && type !== selectedType) && (
        <div className="grid min-w-0 gap-[calc(0.25rem*var(--chat-density-scale,1))] text-sm">
          <label htmlFor={typeId}>{t('composer.projects.type')}</label>
          <Select
            value={selectedType ? typeKey(selectedType) : ''}
            disabled={frozen || !!setup.recovery}
            onValueChange={(value) => {
              const type = types.find((item) => typeKey(item) === value);
              if (type)
                onTypeChange({
                  applicationKey: type.applicationKey,
                  projectTypeKey: type.projectTypeKey,
                });
            }}
          >
            <SelectTrigger
              id={typeId}
              aria-label={t('composer.projects.type')}
              className={`w-full min-w-0 bg-background ${controlClassName}`}
            >
              <SelectValue placeholder={t('composer.projects.type')} />
            </SelectTrigger>
            <SelectContent
              position="popper"
              align="start"
              className="max-w-[calc(100vw-1rem)]"
            >
              {types.map((type) => (
                <SelectItem
                  key={typeKey(type)}
                  value={typeKey(type)}
                  disabled={!type.available}
                >
                  <span className="truncate">
                    {resolveLocalizedText(type.applicationTitle, i18n.language)}{' '}
                    / {resolveLocalizedText(type.title, i18n.language)}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <Input
        autoFocus
        disabled={frozen || !!setup.recovery}
        value={name}
        maxLength={120}
        onChange={(event) => onNameChange(event.target.value)}
        placeholder={t('composer.projects.namePlaceholder')}
        aria-label={t('composer.projects.namePlaceholder')}
        className={controlClassName}
      />
      <ProjectTeamFields team={team} disabled={frozen} />
      <ProjectSetupFields setup={setup} disabled={creating} />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {t(
            error === 'unknown'
              ? 'composer.projects.createUnknown'
              : 'composer.projects.createError',
          )}
        </p>
      )}
      <div className="flex justify-end gap-[calc(0.5rem*var(--chat-density-scale,1))]">
        <Button
          type="button"
          variant="ghost"
          disabled={creating}
          onClick={onCancel}
          className={`${controlClassName} font-normal text-muted-foreground hover:bg-accent hover:text-accent-foreground`}
        >
          {t('composer.projects.cancel')}
        </Button>
        {!setup.recovery && (
          <Button
            type="submit"
            disabled={
              frozen ||
              !name.trim() ||
              !canCreate ||
              !teamReady ||
              (!setup.skip && !setup.ready)
            }
            className={`${controlClassName} font-normal disabled:cursor-not-allowed`}
          >
            {t(
              creating
                ? 'composer.projects.creating'
                : setup.skip
                  ? 'composer.projects.create'
                  : 'composer.projects.createSetup',
            )}
          </Button>
        )}
      </div>
    </form>
  );
}
