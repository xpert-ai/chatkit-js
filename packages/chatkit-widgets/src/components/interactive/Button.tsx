/*
 Copyright 2025 Google LLC

 Licensed under the Apache License, Version 2.0 (the "License");
 you may not use this file except in compliance with the License.
 You may obtain a copy of the License at

      https://www.apache.org/licenses/LICENSE-2.0

 Unless required by applicable law or agreed to in writing, software
 distributed under the License is distributed on an "AS IS" BASIS,
 WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 See the License for the specific language governing permissions and
 limitations under the License.
 */

import { Button as PrimitiveButton } from '@xpert-ai/chatkit-primitives';
import { LoaderCircle } from '@xpert-ai/chatkit-primitives/components/ui/icons';
import React, { useMemo, useCallback, useId, type ReactNode } from 'react';
import { Types } from '@a2ui/lit/0.8';
import { useTheme } from '../../context/ThemeContext.js';
import { useA2UIContext } from '../../context/A2UIContext.js';
import { cn, classMapToString } from '../../lib/utils.js';
import { componentStyle } from '../../lib/component-style.js';
import type { A2UIActionEvent, A2UIComponentProps } from '../../types/index.js';

interface Action {
  name?: string;
  context?: Array<{ key: string; value: unknown }>;
}

interface ButtonProps extends A2UIComponentProps {
  node: Types.AnyComponentNode & { type: 'Button' };
  children?: ReactNode;
}

export function Button({ node, surfaceId, children }: ButtonProps) {
  const theme = useTheme();
  const { sendAction, processor, buttonActions } = useA2UIContext();
  // Multiple buttons (including repeated rows) can submit the same action.
  const buttonId = useId();
  const loading = buttonActions?.pendingId === buttonId;

  const properties = node.properties as {
    action?: Action;
    primary?: boolean;
  };

  const action = properties.action;
  const isPrimary = properties.primary ?? true;

  const themeClasses = useMemo(() => {
    return classMapToString(theme.components.Button);
  }, [theme]);

  const handleClick = useCallback(() => {
    if (!action?.name) return;

    const resolvedContext: Record<string, unknown> = {};
    if (action.context && Array.isArray(action.context)) {
      for (const item of action.context) {
        const value = item.value;
        if (
          typeof value === 'object' &&
          value !== null &&
          'path' in value &&
          typeof value.path === 'string'
        ) {
          const resolvedValue = processor.getData(node, value.path, surfaceId);
          resolvedContext[item.key] = resolvedValue;
        } else if (
          typeof value === 'object' &&
          value !== null &&
          'literalString' in value
        ) {
          resolvedContext[item.key] = value.literalString;
        } else {
          resolvedContext[item.key] = value;
        }
      }
    }

    const event: A2UIActionEvent = {
      type: 'a2ui.action',
      actionId: action.name,
      context: resolvedContext,
    };
    if (buttonActions) buttonActions.dispatch(event, buttonId);
    else sendAction(event);
  }, [action, processor, node, surfaceId, sendAction, buttonActions, buttonId]);

  return (
    <PrimitiveButton
      type="button"
      onClick={handleClick}
      aria-busy={loading || undefined}
      variant={isPrimary ? 'default' : 'outline'}
      className={cn(
        '[&_.text-foreground]:text-inherit',
        themeClasses,
        loading && 'relative',
      )}
      style={componentStyle(node)}
    >
      {buttonActions ? (
        <span
          className={cn(
            'inline-flex min-w-0 items-center justify-center gap-[inherit]',
            loading && 'opacity-0',
          )}
        >
          {children}
        </span>
      ) : (
        children
      )}
      {loading && (
        <LoaderCircle
          aria-hidden="true"
          className="absolute size-[1em] motion-safe:animate-spin"
        />
      )}
    </PrimitiveButton>
  );
}
