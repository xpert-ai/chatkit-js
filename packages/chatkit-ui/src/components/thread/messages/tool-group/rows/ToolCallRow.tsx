import type {
  ChatFileChange,
  TMessageContentComponent,
} from '@xpert-ai/chatkit-types';
import { ChevronRight } from '@xpert-ai/chatkit-primitives/components/ui/icons';
import * as React from 'react';
import { useChatkitTranslation } from '../../../../../i18n/useChatkitTranslation';
import { cn } from '../../../../../lib/utils';
import { getComponentMessageRenderer } from '../../component-message-renderers';
import {
  getSandboxShellActivityLabel,
  isSandboxShellStep,
} from '../../sandbox-shell-tool-call';
import { ToolImageMessages } from '../../tool-image-messages';
import { ToolCallDetails } from '../details/ToolCallDetails';
import { ToolImageDetails } from '../details/ToolImageDetails';
import { getToolActivityLabel } from '../grouping/categories';
import { ToolStepIcon } from '../icons/ToolStepIcon';
import {
  getEffectiveToolStepStatus,
  getToolStepData,
  isPausedToolStep,
} from '../status/step-status';
import { useToolDisclosure } from '../status/useToolDisclosure';
import { useToolStepDurationLabel } from '../status/useToolStepDuration';
import type { ToolStepRunState } from '../types';
import { AnimatedDisclosure } from '../../../../ui/animated-disclosure';
import { getToolFilePath } from './tool-file-activity';
import { ToolFileLink } from './ToolFileLink';
import { useToolFileLineStats } from './useToolFileLineStats';

const NO_FILE_CHANGES: ChatFileChange[] = [];

const TOOL_CALL_ROW_TEXT_CLASS =
  'text-xs leading-5 in-data-[density=compact]:text-[11px] in-data-[density=compact]:leading-4 in-data-[density=spacious]:text-[13px] in-data-[density=spacious]:leading-5';

type ToolCallRowProps = {
  content: TMessageContentComponent;
  isThreadRunning?: ToolStepRunState;
  isThreadPaused?: boolean;
  organizationId?: string;
  apiUrl?: string;
  onInteract?: () => void;
  isGroupExpanded?: boolean;
  fileChanges?: ChatFileChange[];
  showInlineImages?: boolean;
};

function areToolCallRowPropsEqual(
  previous: ToolCallRowProps,
  next: ToolCallRowProps,
) {
  return (
    previous.content.id === next.content.id &&
    previous.content.data === next.content.data &&
    previous.isThreadRunning === next.isThreadRunning &&
    previous.isThreadPaused === next.isThreadPaused &&
    previous.organizationId === next.organizationId &&
    previous.apiUrl === next.apiUrl &&
    previous.onInteract === next.onInteract &&
    previous.isGroupExpanded === next.isGroupExpanded &&
    previous.fileChanges === next.fileChanges &&
    previous.showInlineImages === next.showInlineImages
  );
}

function ToolCallRowContent({
  content,
  isThreadRunning,
  isThreadPaused,
  organizationId,
  apiUrl,
  onInteract,
  isGroupExpanded = true,
  fileChanges = NO_FILE_CHANGES,
  showInlineImages = false,
}: ToolCallRowProps) {
  const { i18n, t } = useChatkitTranslation();
  const data = getToolStepData(content);
  const isPaused = isPausedToolStep(data, isThreadPaused);
  const status = getEffectiveToolStepStatus(
    data,
    isThreadRunning,
    isThreadPaused,
  );
  const hasError = status === 'fail' || Boolean(data.error);
  const isSandboxShell = isSandboxShellStep(data);
  const detailsId = React.useId();
  const renderer = getComponentMessageRenderer(content, data);
  const label =
    isSandboxShell && !data.presentation
      ? getSandboxShellActivityLabel(
          data,
          status === 'unknown' ? undefined : status,
          i18n.language,
          t,
        )
      : (renderer?.getTitle?.(content, data, i18n.language) ??
        getToolActivityLabel(content, i18n.language) ??
        t('message.toolGroup.callTitle'));

  const durationLabel = useToolStepDurationLabel(data, {
    status,
    isPaused,
  });
  const images =
    status === 'success' && !hasError ? data.presentation?.images : undefined;
  const hasInlineImages = Boolean(showInlineImages && images?.length);
  const [inlineImagesLoaded, setInlineImagesLoaded] = React.useState(
    () => hasInlineImages && isGroupExpanded,
  );
  React.useEffect(() => {
    if (!showInlineImages) {
      setInlineImagesLoaded(false);
    } else if (hasInlineImages && isGroupExpanded) {
      setInlineImagesLoaded(true);
    }
  }, [showInlineImages, hasInlineImages, isGroupExpanded]);
  const shouldRenderInlineImages =
    hasInlineImages && (isGroupExpanded || inlineImagesLoaded);
  const [isExpanded, toggleExpanded] = useToolDisclosure(hasError);
  const stateLabel = t(
    `message.toolGroup.callStatus.${isPaused ? 'paused' : hasError ? 'fail' : (status ?? 'running')}`,
  );
  const inputPreview = data.presentation?.target;
  const filePath = getToolFilePath(data, fileChanges);
  const fileStats = useToolFileLineStats(
    fileChanges,
    isGroupExpanded && status === 'success' && !hasError,
  );
  const displayLabel =
    filePath && label.endsWith(filePath)
      ? label.slice(0, -filePath.length).trimEnd()
      : label;
  // A file link and its disclosure are siblings, never nested interactive controls.
  const Row = filePath ? 'div' : 'button';
  const disclosureProps = {
    type: 'button' as const,
    'aria-expanded': isExpanded,
    'aria-controls': detailsId,
    onClick: () => {
      toggleExpanded();
      onInteract?.();
    },
  };

  return (
    <li className="ck-tool-call-row-enter min-w-0">
      <Row
        {...(filePath ? {} : disclosureProps)}
        data-slot="tool-call-row"
        className={cn(
          'group/tool-call relative flex min-h-6 w-full min-w-0 items-center gap-2 rounded-chat-item text-left text-muted-foreground hover:text-foreground focus-within:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          TOOL_CALL_ROW_TEXT_CLASS,
          hasError &&
            !isSandboxShell &&
            'text-destructive hover:text-destructive',
        )}
      >
        {filePath && (
          <button
            {...disclosureProps}
            className="absolute inset-0 w-full rounded-chat-item focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="sr-only">
              {[
                label,
                filePath?.split('/').pop() ?? inputPreview,
                stateLabel,
                durationLabel,
              ]
                .filter(Boolean)
                .join(' ')}
            </span>
          </button>
        )}
        <span className="pointer-events-none flex w-full min-w-0 items-center gap-2">
          {status ? (
            <ToolStepIcon
              data={data}
              animated={
                status === 'running' &&
                !isPaused &&
                !hasError &&
                isGroupExpanded
              }
              organizationId={organizationId}
              apiUrl={apiUrl}
              className={cn(
                'h-3.5 w-3.5 shrink-0',
                hasError ? 'text-destructive' : 'text-muted-foreground',
              )}
            />
          ) : (
            <span className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span className="flex min-w-0 flex-1 items-baseline gap-2">
            <span
              className={cn(
                'min-w-0 truncate',
                status === 'running' &&
                  !isPaused &&
                  'ck-tool-call-running-text',
              )}
              title={displayLabel}
            >
              {displayLabel}
            </span>
            {filePath ? (
              <ToolFileLink path={filePath} onInteract={onInteract} />
            ) : (
              inputPreview && (
                <code className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">
                  {inputPreview}
                </code>
              )
            )}
            {fileStats && (
              <span
                className="inline-flex shrink-0 gap-1 tabular-nums"
                aria-label={t('fileActivity.textLineChanges')}
              >
                <span data-lines-added={fileStats.added}>
                  +{fileStats.added}
                </span>
                <span data-lines-removed={fileStats.removed}>
                  −{fileStats.removed}
                </span>
              </span>
            )}
          </span>
          <span
            data-slot="tool-call-metadata"
            className="ml-auto inline-flex shrink-0 items-center gap-2 opacity-0 transition-opacity group-hover/tool-call:opacity-100 group-focus-within/tool-call:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100"
          >
            <span
              className={cn(
                'ml-auto shrink-0 text-[11px]',
                hasError ? 'text-destructive' : 'text-muted-foreground',
              )}
            >
              {stateLabel}
            </span>
            {durationLabel ? (
              <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground/80">
                {durationLabel}
              </span>
            ) : null}
            <ChevronRight
              aria-hidden="true"
              className={cn(
                'h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none',
                isExpanded && 'rotate-90',
              )}
            />
          </span>
        </span>
      </Row>
      {shouldRenderInlineImages ? (
        <ToolImageMessages
          items={[content]}
          variant="inline"
          onInteract={onInteract}
        />
      ) : null}
      <AnimatedDisclosure
        open={isExpanded}
        id={detailsId}
        role="region"
        aria-label={t('message.toolGroup.detailsTitle')}
        tabIndex={0}
      >
        {!showInlineImages && images?.length ? (
          isGroupExpanded && (
            <ToolImageDetails
              content={content}
              isThreadPaused={isThreadPaused}
              status={status}
            />
          )
        ) : (
          <ToolCallDetails
            content={content}
            isThreadPaused={isThreadPaused}
            status={status}
          />
        )}
      </AnimatedDisclosure>
    </li>
  );
}

export const ToolCallRow = React.memo(
  ToolCallRowContent,
  areToolCallRowPropsEqual,
);

ToolCallRow.displayName = 'ToolCallRow';
