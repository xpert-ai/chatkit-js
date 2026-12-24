import type * as React from 'react';
import type { Client, XpertProjectTypeRef } from '@xpert-ai/xpert-sdk';
import type { ProjectSelection } from '@xpert-ai/chatkit-types';
import type { PopoverContent } from '../ui/popover';

export type ProjectSelectorProps = {
  /** Contain focus and scrolling when the selector is inside a modal dialog. */
  modal?: boolean;
  client: Client | null;
  xpertId?: string;
  activeProjectId?: string | null;
  selection?: ProjectSelection;
  autoNewEnabled?: boolean;
  autoNewMode?: 'on-send' | 'after-confirmation';
  allowNone?: boolean;
  disabled?: boolean;
  ready?: boolean;
  locked?: boolean;
  label?: string;
  onAvailabilityChange?: (available: boolean) => void;
  onProjectChange?: (
    projectId: string | null,
    selection?: ProjectSelection,
  ) => void;
  createEnabled?: boolean;
  hostCreation?: import('@xpert-ai/chatkit-types').HostProjectCreation;
  onProjectCreate?: (name: string, projectType?: XpertProjectTypeRef) => void;
  onProjectTypeCreate?: (projectType: XpertProjectTypeRef) => void;
  /** Limit creation to types supported by the caller's setup flow; discovery is unchanged. */
  createProjectTypes?: readonly XpertProjectTypeRef[];
  /** Fixed discovery and creation scope for a View that requires a particular Project type. */
  projectType?: XpertProjectTypeRef;
  groupProjectUsage?: 'independent' | 'reuse';
  discoveryAction?: { label: string; onSelect: () => void };
  management?: { label: string; onSelect: () => void; lockedReason?: string };
  triggerRef?: React.Ref<HTMLButtonElement>;
  onCloseAutoFocus?: React.ComponentProps<
    typeof PopoverContent
  >['onCloseAutoFocus'];
};
