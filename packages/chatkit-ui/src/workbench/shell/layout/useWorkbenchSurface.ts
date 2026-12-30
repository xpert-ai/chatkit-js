import * as React from 'react';
import type { XpertViewRuntimeScopeInput } from '@xpert-ai/xpert-sdk';
import type {
  WorkbenchRuntime,
  ReadOnlyWorkbenchRuntime,
} from '../../WorkbenchRuntime';
import { workbenchLayoutKey } from '../../layout-storage';
import { useWorkbenchLayout } from '../../useWorkbenchLayout';
import { useWorkbenchPanelHost } from '../../useWorkbenchPanelHost';
import { useWorkbenchWidth } from '../useWorkbenchWidth';
import { WORKBENCH_NARROW_BREAKPOINT } from './WorkbenchFrame';

export function useWorkbenchSurface(
  stream: WorkbenchRuntime | ReadOnlyWorkbenchRuntime,
) {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const chatHost = useWorkbenchPanelHost();
  const containerWidth = useWorkbenchWidth(rootRef);
  const isNarrow =
    containerWidth > 0 && containerWidth < WORKBENCH_NARROW_BREAKPOINT;
  const layoutKey = stream.readOnly
    ? null
    : workbenchLayoutKey(
        stream.apiUrl,
        stream.organizationId,
        stream.assistantId,
      );
  const layout = useWorkbenchLayout(layoutKey, containerWidth, isNarrow);
  const projectId = stream.projectId ?? null;
  const conversationId = stream.readOnly
    ? null
    : (stream.conversationId ?? null);
  const runtimeScope = React.useMemo<XpertViewRuntimeScopeInput>(
    () => ({ projectId, conversationId }),
    [projectId, conversationId],
  );
  const viewScopeKey = stream.readOnly
    ? JSON.stringify([
        stream.apiUrl,
        stream.organizationId,
        stream.assistantId,
        projectId,
      ])
    : JSON.stringify([layoutKey, projectId, conversationId, stream.group?.id]);
  return {
    rootRef,
    chatHost,
    containerWidth,
    isNarrow,
    layout,
    layoutKey,
    runtimeScope,
    viewScopeKey,
  };
}
