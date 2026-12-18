import { useContext, type ReactNode } from 'react';
import { ResourceStyles } from './styles';
import type { ResourceNode } from '@xpert-ai/chatkit-types';

// Deliberately stateless. Never mounts the interactive Widget action bridge or Markdown renderer.
export function ResourceSurface({
  node,
  action,
  root = true,
}: {
  node: ResourceNode;
  action?: (id: string) => ReactNode;
  root?: boolean;
}) {
  const styles = useContext(ResourceStyles);
  switch (node.kind) {
    case 'Button':
      return action?.(node.actionId) ?? null;
    case 'Divider':
      return <hr className="my-1 border-border" />;
    case 'Icon':
      return (
        <span aria-hidden="true">
          {
            {
              check: '✓',
              info: 'ⓘ',
              warning: '⚠',
              account_balance: '▤',
              receipt: '▧',
              calendar_today: '▦',
            }[node.name]
          }
        </span>
      );
    case 'Text':
      return (
        <span
          style={
            node.hint === 'caption'
              ? styles.label
              : node.hint === 'body'
                ? styles.value
                : undefined
          }
          className={
            'block min-w-0 whitespace-pre-wrap break-words [overflow-wrap:anywhere] tabular-nums ' +
            (node.hint === 'caption'
              ? 'text-xs text-muted-foreground'
              : node.hint === 'body'
                ? 'text-sm'
                : 'text-lg font-semibold')
          }
        >
          {node.text}
        </span>
      );
    default:
      return (
        <div
          style={
            node.kind === 'Row' ? styles.row : root ? styles.body : undefined
          }
          className={
            node.kind === 'Row'
              ? 'flex min-w-0 flex-wrap items-baseline justify-between gap-2'
              : 'flex min-w-0 flex-col gap-1.5'
          }
        >
          {node.children.map((child, index) => (
            <ResourceSurface
              key={index}
              node={child}
              action={action}
              root={false}
            />
          ))}
        </div>
      );
  }
}
