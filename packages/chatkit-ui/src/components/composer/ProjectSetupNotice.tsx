import { useState } from 'react';
import type {
  Client,
  ProjectSetupPreview,
  ProjectPipelineScenario,
} from '@xpert-ai/xpert-sdk';
import { X } from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { useWorkbench } from '../../workbench/context';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import { resolveLocalizedText } from '../../i18n/localized-text';
import { Button } from '../ui/button';

export type SetupNotice = {
  client: Client;
  entry: string;
  projectId: string;
  title: ProjectPipelineScenario['title'];
  assistant: NonNullable<ProjectSetupPreview['launchAssistant']>;
};

export function ProjectSetupNotice({
  notice,
  dismiss,
}: {
  notice: SetupNotice;
  dismiss: () => void;
}) {
  const { openProjectAssistant } = useWorkbench();
  const { t, i18n } = useChatkitTranslation();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const { assistant, projectId } = notice;
  const open = async () => {
    if (!openProjectAssistant || pending) return;
    setPending(true);
    try {
      const result = await openProjectAssistant(projectId, assistant.xpertId);
      if (
        result &&
        typeof result === 'object' &&
        'success' in result &&
        result.success === true &&
        'xpertId' in result &&
        result.xpertId === assistant.xpertId
      )
        dismiss();
      else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  };
  const label = t('composer.projects.configuredSop', {
    sop: resolveLocalizedText(notice.title, i18n.language),
  });
  const manual = t('composer.projects.openLaunchManually', {
    assistant: assistant.title,
  });
  return (
    <div
      role="status"
      className="flex min-w-0 items-center gap-[calc(0.25rem*var(--chat-density-scale,1))] text-xs text-muted-foreground"
    >
      <span className="truncate" title={label}>
        {label}
      </span>
      {openProjectAssistant && !failed ? (
        <Button
          className="shrink-0"
          variant="link"
          size="sm"
          type="button"
          onClick={() => void open()}
          disabled={pending}
        >
          {t('composer.projects.openLaunchAssistant', {
            assistant: assistant.title,
          })}
        </Button>
      ) : (
        <span title={manual} className="truncate">
          {manual}
        </span>
      )}
      <Button
        variant="ghost"
        type="button"
        size="sm"
        aria-label={t('composer.projects.dismissSetup')}
        onClick={dismiss}
      >
        <X className="size-3.5" />
      </Button>
    </div>
  );
}
