# Workbench selections and record cards

A visible remote view can suggest a small reference for a user's next question. This feature reuses the declared `assistant.context.set` client command and the existing composer quote protocol. It does not send a message, grant access, or write chat defaults. Other context keys retain their existing behavior.

## Publishing a selection

Register the command in the view manifest. Use the normal remote-component client command bridge with the current instance and scope revision. Pass a payload like this one when the visible record, period or version changes.

```json
{
  "key": "workbench.selection",
  "context": {
    "title": "Example journal · November · v8",
    "reference": { "type": "quote", "text": "example record=4bc3 period=2026-11 revision=8" }
  }
}
```

- Use a short local title. Only the selector text goes into a composed quote. Use an opaque business reference resolvable under the recipient's existing access. Keep names, amounts, credentials, personal identifiers and arbitrary instructions out of it.
- Selectors use a lowercase namespace followed by one to eight unique space-separated `key=value` pairs. Values use ASCII letters, digits, dot, underscore or hyphen. Each value allows up to 96 characters and the entire selector allows 384. Environment overrides are rejected.
- Clear on deselection with `{"key":"workbench.selection","clear":true}`. Hidden frames cannot contribute to the active composer. A different conversation, project, frame instance or scope revision invalidates the old selection. Publish again after reinitialization.
- Use a matching ChatKit build before enabling the view. Older builds can interpret this command as ordinary private context or decline it in a group. Preserve an explicit quote action as a fallback.

## What reaches the Assistant

The user can preview the selector or toggle it off before sending. Dismissal persists across record changes for the same frame revision. An explicit quote takes precedence. A private main-composer message uses the existing composed quote format. The suggestion is excluded from side chats and programmatic input. Resubmissions must retain the original message's scope.

Group messages expose the quote to **everyone in the group**. The composer appends the selector as a visible quoted line after the editable text, preserving mention offsets. It does so only when the addressed recipients are all active Assistants. It never injects a private environment into group messages.

The receiving tool should use only the current addressed question, authorize every lookup and fail closed on conflicting or stale references. Neither a pasted quote nor a view's display title proves access. Use existing structured error results to let the Assistant explain or ask for clarification.

## Keeping answers readable

Let the Assistant decide which observations merit a card. Querying and publishing can be separate operations in the same tool. Bind any display handle to the authorized turn, recheck the resource revision and prevent duplicate sends.

For a record, send a short title and front-load the most useful fact in its description. When a card contains only field blocks and more than three fields, ChatKit collapses the body and keeps the open action available. The details control expands the existing body, including a validated A2UI presentation. Stateful actions remain mounted.

Cards stay individually visible unless the producer sets [an explicit group](../chatkit/RESOURCE-CARDS.md#grouping-related-cards). Within one reply and source message, two or more cards sharing a resource namespace and group key show their first member and a button for the others. Each group expands independently, including when unrelated cards appear between members. An optional group title labels the button. Personal and group chats use the same rule after permission checks. Neutral placeholders without a group stay separate.

Focused tests live under `src/workbench/selection.test.tsx`, `src/components/chat/composer/chat.selection.test.tsx`, `src/components/group/useGroupQuotes.test.tsx` and `src/components/thread/messages/resource-cards/{disclosure,grouping}.test.tsx`.
