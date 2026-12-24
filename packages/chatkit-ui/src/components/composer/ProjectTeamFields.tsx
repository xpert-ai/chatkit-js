import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import { Button } from '../ui/button';
import { Checkbox } from '../ui/checkbox';
import type { useProjectTeam } from './useProjectTeam';

const group =
  'grid min-w-0 gap-[calc(0.25rem*var(--chat-density-scale,1))] text-sm';
const row =
  'flex min-w-0 items-center gap-[calc(0.5rem*var(--chat-density-scale,1))] rounded-chat-item px-[calc(0.375rem*var(--chat-density-scale,1))] py-[calc(0.25rem*var(--chat-density-scale,1))] [overflow-wrap:anywhere] has-enabled:cursor-pointer has-enabled:hover:bg-accent has-enabled:hover:text-accent-foreground';

export function ProjectTeamFields({
  team,
  disabled,
}: {
  team: ReturnType<typeof useProjectTeam>;
  disabled: boolean;
}) {
  const { t } = useChatkitTranslation();
  if (!team) return null;
  if (team.state === 'loading')
    return (
      <p className="text-sm text-muted-foreground" role="status">
        {t('composer.projects.loadingTeam')}
      </p>
    );
  if (team.state === 'error')
    return (
      <div className="flex items-center justify-between gap-2 text-sm">
        <span role="alert" className="text-destructive">
          {t('composer.projects.teamError')}
        </span>
        <Button variant="ghost" type="button" onClick={team.retry}>
          {t('composer.projects.retry')}
        </Button>
      </div>
    );
  const all = team.ids.length === team.assistants.length;
  return (
    <>
      {team.roles.length > 0 && (
        <div
          className={group}
          role="group"
          aria-label={t('composer.projects.selectByRole')}
        >
          <span className="font-medium">
            {t('composer.projects.selectByRole')}
          </span>
          {team.roles.map((role) => (
            <label key={role.key} className={row}>
              <Checkbox
                checked={role.mixed ? 'indeterminate' : role.checked}
                disabled={disabled || role.disabled}
                onCheckedChange={(checked) =>
                  team.change(role.ids, checked === true)
                }
              />
              {role.title}
              {!role.ids.length && (
                <span className="text-xs text-muted-foreground">
                  {t('composer.projects.noExperts')}
                </span>
              )}
            </label>
          ))}
        </div>
      )}
      <div
        className={group}
        role="group"
        aria-label={t('composer.projects.teamCount', {
          count: team.ids.length,
        })}
      >
        <div className="flex items-center justify-between gap-2 border-t border-border pt-[calc(0.5rem*var(--chat-density-scale,1))]">
          <span className="font-medium">
            {t('composer.projects.teamCount', { count: team.ids.length })}
          </span>
          {team.assistants.some(({ locked }) => !locked) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled}
              onClick={() =>
                team.change(
                  team.assistants.map(({ id }) => id),
                  !all,
                )
              }
            >
              {t(
                all
                  ? 'composer.projects.clearOptional'
                  : 'composer.projects.selectAllExperts',
              )}
            </Button>
          )}
        </div>
        {team.assistants.map(({ id, name, checked, locked }) => (
          <label key={id} className={row}>
            <Checkbox
              checked={checked}
              disabled={disabled || locked}
              onCheckedChange={(value) => team.change([id], value === true)}
            />
            {name}
            {locked && (
              <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                {t('composer.projects.requiredExpert')}
              </span>
            )}
          </label>
        ))}
      </div>
    </>
  );
}
