import type { TMessageContentComponent } from '@xpert-ai/chatkit-types';
import { toolCallIdentity } from './tool-group/grouping/activities';
import { getToolStepData } from './tool-group/status/step-status';
import { ToolOutputAttachments } from './tool-output-attachments';

export function hasToolImageMessage(item: TMessageContentComponent) {
  const data = getToolStepData(item);
  return (
    data.status === 'success' &&
    !data.error &&
    Boolean(data.presentation?.images?.length)
  );
}

/** Render the authorized result snapshot independently of tool disclosure. */
export function ToolImageMessages({
  items,
  timeline = false,
}: {
  items: TMessageContentComponent[];
  timeline?: boolean;
}) {
  return items.map((item) => {
    const data = getToolStepData(item);
    const images = data.presentation?.images;
    if (data.status !== 'success' || data.error || !images?.length) return null;
    return (
      <div
        key={toolCallIdentity(item)}
        data-tool-image-message
        className={
          timeline
            ? 'my-2 ml-3 min-w-0 border-l border-border/70 pl-4 in-data-[density=compact]:pl-3'
            : 'my-2 min-w-0'
        }
      >
        <ToolOutputAttachments
          presentation={{
            type: 'xpert.tool-output',
            version: 1,
            attachments: images,
          }}
          toolCallId={item.id}
          executionId={item.executionId}
        />
      </div>
    );
  });
}
