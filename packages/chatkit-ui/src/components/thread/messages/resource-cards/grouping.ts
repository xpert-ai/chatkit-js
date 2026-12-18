import type { TMessageContentResourceCard } from '@xpert-ai/chatkit-types';

type Section<T> = { id: string; title?: string; items: T[] };

// Input has already passed the message's visibility and resource identity checks.
// A section occupies its first member's position, even if more members arrive later.
export function groupResourceItems<T extends { id: string }>(
  messageId: string,
  items: readonly T[],
  cardOf: (item: T) => TMessageContentResourceCard | undefined,
): Section<T>[] {
  const sections = new Map<string, Section<T>>();
  for (const item of items) {
    const card = cardOf(item);
    const group = card?.data.group;
    if (!card || !group) {
      const id = JSON.stringify([messageId, 'single', item.id]);
      sections.set(id, { id, items: [item] });
      continue;
    }
    const id = JSON.stringify([
      messageId,
      'group',
      card.messageId ?? messageId,
      card.data.resource.namespace,
      group.key,
    ]);
    const section = sections.get(id);
    if (section) {
      section.items.push(item);
      section.title ??= group.title;
    } else {
      sections.set(id, { id, title: group.title, items: [item] });
    }
  }
  return [...sections.values()];
}
