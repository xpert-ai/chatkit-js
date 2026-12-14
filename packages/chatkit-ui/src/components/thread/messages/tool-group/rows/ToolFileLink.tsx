import * as React from 'react';
import { useOpenTaskSummaryResource } from '../../../../../hooks/useOpenTaskSummaryResource';
import StreamContext from '../../../../../providers/Stream';
import {
  fileName,
  validRelativePath,
} from '../../../../../workbench/native/files/workspace-file-utils';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '../../../../ui/tooltip';

export function ToolFileLink({
  path,
  onInteract,
}: {
  path: string;
  onInteract?: () => void;
}) {
  const stream = React.useContext(StreamContext);
  const open = useOpenTaskSummaryResource(
    [],
    stream?.conversationId ?? undefined,
  );
  // A closing Radix portal still listens for tooltip opens. Control the state
  // so a quick refocus can't dismiss its own tooltip during the exit animation.
  const [tooltipOpen, setTooltipOpen] = React.useState(false);
  const name = fileName(path.replace(/\\/g, '/'));
  return (
    <Tooltip open={tooltipOpen} onOpenChange={setTooltipOpen}>
      <TooltipTrigger asChild>
        <button
          type="button"
          role="link"
          className="pointer-events-auto relative min-w-0 truncate rounded-chat-item text-left underline decoration-dotted decoration-muted-foreground/50 underline-offset-2 hover:text-foreground hover:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
          disabled={!validRelativePath(path)}
          onClick={() => {
            onInteract?.();
            open(
              { type: 'workspace_file', workspacePath: path },
              undefined,
              name,
            );
          }}
        >
          {name}
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-[min(32rem,90vw)] break-all">
        {path}
      </TooltipContent>
    </Tooltip>
  );
}
