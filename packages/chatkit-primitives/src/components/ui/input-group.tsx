import * as React from 'react';
import { cn } from '../../lib/utils';
import { Textarea } from './textarea';

export function InputGroup({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="input-group"
      role="group"
      className={cn(
        'ck-input-group flex w-full min-w-0 items-start rounded-chat-item border border-input bg-background transition-colors has-[:focus-visible]:border-ring has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring/50 has-[:disabled]:opacity-50',
        className,
      )}
      {...props}
    />
  );
}

export function InputGroupAddon({
  className,
  onClick,
  ...props
}: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="input-group-addon"
      className={cn(
        'flex shrink-0 items-center py-[calc(0.375rem*var(--chat-density-scale,1))] pl-[calc(0.625rem*var(--chat-density-scale,1))] text-muted-foreground [&>svg]:size-4',
        className,
      )}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) {
          event.currentTarget.parentElement
            ?.querySelector<
              HTMLInputElement | HTMLTextAreaElement
            >('input, textarea')
            ?.focus();
        }
      }}
      {...props}
    />
  );
}

export function InputGroupTextarea({
  className,
  ...props
}: React.ComponentProps<typeof Textarea>) {
  return (
    <Textarea
      className={cn(
        'min-h-0 min-w-0 flex-1 resize-none rounded-none border-0 bg-transparent py-[calc(0.375rem*var(--chat-density-scale,1))] shadow-none focus-visible:ring-0',
        className,
      )}
      {...props}
    />
  );
}
