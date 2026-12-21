import { ChevronDown } from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import { resolveLocalizedText } from '../../i18n/localized-text';
import { Button } from '../ui/button';
import { Checkbox } from '../ui/checkbox';
import { Input } from '../ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import type {
  ProjectPipelineConfigurationForm,
  ProjectSetupField,
  ProjectSetupInitialSettings,
} from '@xpert-ai/xpert-sdk';
import type { useProjectSetup } from './useProjectSetup';

type Setup = ReturnType<typeof useProjectSetup>;
const space = 'grid min-w-0 gap-[calc(0.5rem*var(--chat-density-scale,1))]';
const row = 'flex items-center gap-[calc(0.5rem*var(--chat-density-scale,1))]';
function Choice({
  label,
  value,
  items,
  selectedText,
  select,
  disabled,
}: {
  label: string;
  value: string;
  items: { key: string; text: string }[];
  selectedText?: string;
  select: (key: string) => void;
  disabled: boolean;
}) {
  return (
    <Select value={value} onValueChange={select} disabled={disabled}>
      <SelectTrigger aria-label={label} className="w-full min-w-0">
        <SelectValue placeholder={label}>{selectedText}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.key} value={item.key}>
            {item.text}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
type ParameterValue = ProjectSetupInitialSettings['parameters'][string];

function useSettingLabels(field: ProjectSetupField) {
  const { t, i18n } = useChatkitTranslation();
  const label =
    resolveLocalizedText(field.label, i18n.language)?.trim() ||
    t('composer.projects.unnamedSetting');
  const unavailable = t('composer.projects.unavailableOption');
  const options =
    'options' in field
      ? field.options.map((option) => ({
          key: option.value,
          text:
            resolveLocalizedText(option.label, i18n.language)?.trim() ||
            unavailable,
        }))
      : [];
  const optionText = (key: string) =>
    options.find((option) => option.key === key)?.text ?? unavailable;
  const summary = (value: ParameterValue | undefined) => {
    if (value == null || value === '')
      return t('composer.projects.parameterUnset');
    if (field.type === 'choice') return optionText(String(value));
    if (field.type === 'multi_choice') {
      if (!Array.isArray(value) || !value.length)
        return t('composer.projects.noneSelected');
      return value
        .map(optionText)
        .join(t('composer.projects.parameterSeparator'));
    }
    if (field.type === 'boolean')
      return t(
        value
          ? 'composer.projects.parameterOn'
          : 'composer.projects.parameterOff',
      );
    if (field.type === 'number' && typeof value === 'number')
      return new Intl.NumberFormat(i18n.language).format(value);
    return t(
      Array.isArray(value) && !value.length
        ? 'composer.projects.parameterUnset'
        : 'composer.projects.parameterSet',
    );
  };
  return { label, options, summary };
}

function SettingRow({
  field,
  value,
}: {
  field: ProjectSetupField;
  value: ParameterValue;
}) {
  const { label, summary } = useSettingLabels(field);
  return (
    <span className="grid min-w-0 grid-cols-[fit-content(38%)_minmax(0,1fr)] gap-[calc(0.5rem*var(--chat-density-scale,1))] text-xs leading-relaxed [overflow-wrap:anywhere]">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-balance text-right text-foreground">
        {summary(value)}
      </span>
    </span>
  );
}

function Parameter({
  hint,
  field,
  value,
  change,
  disabled,
}: {
  field: ProjectSetupField;
  value: ParameterValue;
  hint?: string;
  change: (value: ParameterValue) => void;
  disabled: boolean;
}) {
  const { label, options, summary } = useSettingLabels(field);
  if (field.type === 'boolean')
    return (
      <label className={row}>
        <Checkbox
          disabled={disabled}
          checked={!!value}
          onCheckedChange={(next) => change(next === true)}
        />
        {label}
      </label>
    );
  if (field.type === 'choice')
    return (
      <div className={space}>
        <span>{label}</span>
        <Choice
          label={label}
          disabled={disabled}
          items={options}
          selectedText={summary(value)}
          value={String(value ?? '')}
          select={change}
        />
      </div>
    );
  if (field.type === 'multi_choice') {
    const selected = Array.isArray(value) ? value : [];
    return (
      <fieldset className="min-w-0">
        <legend>{label}</legend>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        <div
          className={
            row + ' flex-wrap pt-[calc(0.375rem*var(--chat-density-scale,1))]'
          }
        >
          {options.map((option) => (
            <label className={row + ' min-w-0'} key={option.key}>
              <Checkbox
                checked={selected.includes(option.key)}
                disabled={disabled}
                onCheckedChange={(v) =>
                  change(
                    v
                      ? [...selected, option.key]
                      : selected.filter((id) => id !== option.key),
                  )
                }
              />
              {option.text}
            </label>
          ))}
        </div>
      </fieldset>
    );
  }
  return (
    <label className={space}>
      {label}
      <Input
        type={field.type === 'number' ? 'number' : 'text'}
        disabled={disabled}
        value={Array.isArray(value) ? value.join(', ') : String(value ?? '')}
        onChange={(e) =>
          change(
            field.type === 'number'
              ? Number(e.target.value)
              : field.type === 'string_list'
                ? e.target.value.split(',').map((item) => item.trim())
                : e.target.value,
          )
        }
      />
    </label>
  );
}

export function ProjectSetupAdvanced({
  form,
  value,
  disabled,
  edit,
}: {
  form: Pick<
    ProjectPipelineConfigurationForm,
    'parameters' | 'nativeModelBudget'
  >;
  value: ProjectSetupInitialSettings;
  disabled: boolean;
  edit: (value: ProjectSetupInitialSettings) => void;
}) {
  const { t, i18n } = useChatkitTranslation();
  const budget = value.nativeModelBudget;
  if (!form.parameters.length && !budget) return null;
  return (
    <details className="group/settings min-w-0 border-t border-border pt-[calc(0.5rem*var(--chat-density-scale,1))]">
      <summary className="cursor-pointer list-none rounded-chat-item focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <span className={row + ' justify-between font-medium text-foreground'}>
          {t('composer.projects.advanced')}
          <ChevronDown
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground group-open/settings:rotate-180"
          />
        </span>
        {form.parameters.length > 0 && (
          <span className="grid min-w-0 gap-[calc(0.25rem*var(--chat-density-scale,1))] pt-[calc(0.375rem*var(--chat-density-scale,1))] group-open/settings:hidden">
            {form.parameters.map((field) => (
              <SettingRow
                key={field.key}
                field={field}
                value={value.parameters[field.key]}
              />
            ))}
          </span>
        )}
      </summary>
      <div className="grid min-w-0 gap-[calc(0.875rem*var(--chat-density-scale,1))] pt-[calc(0.75rem*var(--chat-density-scale,1))] [overflow-wrap:anywhere]">
        {form.parameters.map((field) => {
          const hint =
            field.description &&
            resolveLocalizedText(field.description, i18n.language);
          return (
            <div className={space} key={field.key}>
              <Parameter
                hint={hint ?? undefined}
                field={field}
                value={value.parameters[field.key]}
                disabled={disabled}
                change={(v) =>
                  edit({
                    ...value,
                    parameters: {
                      ...value.parameters,
                      [field.key]: v,
                    },
                  })
                }
              />
              {hint && field.type !== 'multi_choice' && (
                <p className="text-xs text-muted-foreground">{hint}</p>
              )}
            </div>
          );
        })}
        {budget && (
          <div className={space}>
            <span className="font-medium">
              {t('composer.projects.modelBudget')}
            </span>
            {(['maxCalls', 'maxTokens', 'reservationTokens'] as const).map(
              (key) => (
                <label key={key} className={space}>
                  {t('composer.projects.' + key)}
                  <Input
                    type="number"
                    min={1}
                    max={form.nativeModelBudget?.[key]}
                    disabled={disabled}
                    value={budget[key]}
                    onChange={(e) =>
                      edit({
                        ...value,
                        nativeModelBudget: {
                          ...budget,
                          [key]: Number(e.target.value),
                        },
                      })
                    }
                  />
                </label>
              ),
            )}
          </div>
        )}
      </div>
    </details>
  );
}

export function ProjectSetupFields({
  setup,
  disabled,
}: {
  setup: Setup;
  disabled: boolean;
}) {
  const { t, i18n } = useChatkitTranslation();
  const { recovery, preview, choice, choose, settings, edit, failure } = setup;
  if (!setup.active) return null;
  if (recovery)
    return (
      <div className={space} role="status">
        <p>
          {t(
            recovery.status === 'unknown'
              ? 'composer.projects.unconfirmed'
              : recovery.status === 'not_attempted'
                ? 'composer.projects.pending'
                : 'composer.projects.rejected',
          )}
        </p>
        <Button
          type="button"
          variant="outline"
          disabled={setup.sending}
          onClick={() => void setup.check()}
        >
          {t('composer.projects.recheck')}
        </Button>
        {recovery.found && (
          <Button type="button" disabled={setup.sending} onClick={setup.open}>
            {t('composer.projects.openCreated')}
          </Button>
        )}
      </div>
    );
  if (failure)
    return (
      <div className={space} role="alert">
        <p>
          {t(
            failure === 'stale'
              ? 'composer.projects.stale'
              : 'composer.projects.previewFailed',
          )}
        </p>
        <Button type="button" variant="outline" onClick={setup.retry}>
          {t('composer.projects.reload')}
        </Button>
        <Button type="button" variant="ghost" onClick={() => choose(null)}>
          {t('composer.projects.noSetup')}
        </Button>
      </div>
    );
  if (choice === null)
    return (
      <Button
        type="button"
        variant="ghost"
        onClick={() => choose(undefined)}
        disabled={disabled}
      >
        {t('composer.projects.restoreSetup')}
      </Button>
    );
  if (!preview)
    return (
      <p className="text-sm text-muted-foreground" role="status">
        {t('composer.projects.discovering')}
      </p>
    );
  if (setup.skip) return null;
  const choices = preview.scenarios.flatMap((s) =>
    s.targets.map((target) => ({
      choice: { sopKey: s.sopKey, ...target },
      text:
        (resolveLocalizedText(s.title, i18n.language) || s.sopKey) +
        ' · ' +
        (s.targets.length > 1 || preview.scenarios.length > 1
          ? target.contributionKey + ' / ' + target.templateRef
          : target.templateRef.split('@').pop()),
    })),
  );
  const initial = preview.initialPipeline;
  const value = settings ?? initial?.settings;
  const index = choices.findIndex(
    (row) =>
      choice &&
      choice.sopKey === row.choice.sopKey &&
      choice.templateRef === row.choice.templateRef &&
      choice.contributionKey === row.choice.contributionKey,
  );
  return (
    <section
      className={
        space +
        ' rounded-chat-panel border border-border bg-muted/30 p-[calc(0.75rem*var(--chat-density-scale,1))] text-sm'
      }
    >
      <div className="font-medium">{t('composer.projects.initialSop')}</div>
      <Choice
        label={t('composer.projects.initialSop')}
        disabled={disabled}
        value={index < 0 ? '' : String(index)}
        select={(key) =>
          choose(key === 'none' ? null : choices[Number(key)].choice)
        }
        items={[
          ...choices.map((item, i) => ({ key: String(i), text: item.text })),
          { key: 'none', text: t('composer.projects.noSetup') },
        ]}
      />
      {preview.scenarios
        .filter((s) => !s.targets.length)
        .map((s) => (
          <p key={s.sopKey} className="text-muted-foreground">
            {resolveLocalizedText(s.title, i18n.language) || s.sopKey} ·{' '}
            {t('composer.projects.checkSource')}
          </p>
        ))}
      {preview.issues.map((issue, i) => (
        <div className="text-destructive" role="alert" key={i}>
          {issue.slot}{' '}
          {t(
            issue.code === 'APPOINTMENT_REQUIRED'
              ? 'composer.projects.chooseRole'
              : issue.code === 'ROLE_UNAVAILABLE'
                ? 'composer.projects.missingRole'
                : issue.code === 'SELECTION_INVALID'
                  ? 'composer.projects.checkSettings'
                  : 'composer.projects.checkSource',
          )}
        </div>
      ))}
      {choice && (
        <>
          <details
            open={
              preview.slots.some((slot) => slot.candidates.length > 1) ||
              undefined
            }
          >
            <summary className="cursor-pointer text-primary">
              {t('composer.projects.roster', {
                count: preview.additions.length,
                roles: preview.slots.length,
              })}
            </summary>
            <div className={space + ' mt-2'}>
              {preview.additions
                .filter(
                  (x) =>
                    !preview.slots.some((s) =>
                      s.candidates.some(
                        (c) =>
                          c.xpertId === x.xpertId &&
                          c.appointmentId === preview.appointmentIds[s.slot],
                      ),
                    ),
                )
                .map((x) => (
                  <div key={x.xpertId}>{x.title}</div>
                ))}
              {preview.slots.map((slot) => (
                <div
                  className="flex flex-wrap items-center justify-between gap-1"
                  key={slot.slot}
                >
                  <span className="text-muted-foreground">
                    {resolveLocalizedText(slot.label, i18n.language)}
                  </span>
                  {slot.candidates.length === 1 ? (
                    slot.candidates[0].title
                  ) : (
                    <Choice
                      disabled={disabled}
                      label={t('composer.projects.chooseRole')}
                      value={preview.appointmentIds[slot.slot] ?? ''}
                      items={slot.candidates.map((c) => ({
                        key: c.appointmentId,
                        text: c.title,
                      }))}
                      select={(id) =>
                        setup.assign({
                          ...preview.appointmentIds,
                          [slot.slot]: id,
                        })
                      }
                    />
                  )}
                </div>
              ))}
            </div>
          </details>
          {initial && value && (
            <ProjectSetupAdvanced
              form={initial.form}
              value={value}
              disabled={disabled}
              edit={edit}
            />
          )}
          <p className="text-xs text-muted-foreground">
            {t('composer.projects.setupNote')}
          </p>
        </>
      )}
    </section>
  );
}
