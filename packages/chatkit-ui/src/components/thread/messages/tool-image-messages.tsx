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

type ToolImageMessagesVariant = 'default' | 'timeline' | 'inline';

const TOOL_IMAGE_VARIANT_CLASSES: Record<ToolImageMessagesVariant, string> = {
  default: 'my-2 min-w-0',
  timeline:
    'my-2 ml-3 min-w-0 border-l border-border/70 pl-4 in-data-[density=compact]:pl-3',
  inline:
    'ml-5 min-w-0 pb-[calc(0.125rem*var(--chat-density-scale,1))] pt-[calc(0.375rem*var(--chat-density-scale,1))]',
};

/** Render authorized result snapshots below a compact group, inline in a row, or in bubble output. */
export function ToolImageMessages({
  items,
  variant = 'default',
  onInteract,
}: {
  items: TMessageContentComponent[];
  variant?: ToolImageMessagesVariant;
  onInteract?: () => void;
}) {
  return items.map((item) => {
    const data = getToolStepData(item);
    const images = data.presentation?.images;
    if (data.status !== 'success' || data.error || !images?.length) return null;
    return (
      <div
        key={toolCallIdentity(item)}
        data-tool-image-message
        className={TOOL_IMAGE_VARIANT_CLASSES[variant]}
      >
        <ToolOutputAttachments
          presentation={{
            type: 'xpert.tool-output',
            version: 1,
            attachments: images,
          }}
          toolCallId={item.id}
          executionId={item.executionId}
          onInteract={onInteract}
        />
      </div>
    );
  });
}
