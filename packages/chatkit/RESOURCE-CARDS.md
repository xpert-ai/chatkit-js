# Resource Card message contract

`ConversationResourceCard` is an immutable-at-emission presentation snapshot of a business object. It is distinct from a file Artifact; `resource.artifactId` may reference one.

Use `parseResourceCard` at JSON boundaries and `createResourceCardContent` to construct `type: 'resource_card'`. A canonical ID is derived from namespace, resource type and resource ID. `upsertResourceCardContent` applies only to the current reply. The server binds `messageId` and `executionId`; callers must not use those fields to select another reply.

Only `workbench.view` and `assistant.project` with `viewKey` are supported. Selection and scalar parameters carry structured state, never a host URL or script. Cards are rendered below the reply after it stops streaming, alongside file review receipts. Incoming cards are retained in message state while their UI stays unmounted during output; completed and interrupted replies retain saved cards. Cards are excluded from transcript/process grouping and model text, and opened only through explicit user interaction. Targets must pass host availability/access checks even when their cards came from persisted history.

The platform plugin-sdk exports `emitResourceCard(card, runnableConfig)` for tool and middleware use. Project type providers can return pending `resourceCards` transactionally rather than emitting before commit. See the platform plugin-sdk RESOURCE-CARDS.md for examples and rollout ordering.

## Grouping related cards

Cards are independent by default. Set `group: { key: 'voucher', title: 'Vouchers' }` on each card that should share a disclosure control. The title is optional. Use stable, case-sensitive keys and public labels. Each string must contain 1–160 UTF-16 code units, with no outer whitespace, control characters, bidirectional controls or line/paragraph separators. Invalid group metadata is ignored without discarding the card.

Within one reply and source message, the group identity is the pair `resource.namespace` and `group.key`. Grouping works across resource types if they explicitly share this pair. Use distinct keys to keep categories separate. The first member determines the group's position and the first supplied title labels it. The remaining members keep their relative order. A singleton has no group control.

Resource identity, deduplication and authorization are unchanged. Only send group metadata appropriate for the recipient. A provider can add it when resolving an authorized snapshot and omit it on a private placeholder. Older parsers can drop this field, so update the shared parser on both the producer and host before relying on grouped presentation.

## Styling one card

Set `css` on the card itself. Use a static string owned by the producer. A provider that rebuilds a card after an authorized read should put its styles on the returned card. Refresh replaces the styles along with the content. Omitting `css` restores the host defaults.

```ts
const card: ConversationResourceCard = {
  resource: { namespace: 'example', type: 'balance', id: 'november' },
  title: 'November balance',
  open: { target: 'workbench.view', viewKey: 'example.balance' },
  content: [
    { kind: 'fields', fields: [{ label: 'Closing', value: '100.00' }] },
  ],
  css: `
    .card { border-inline-start: 3px solid var(--accent-foreground); }
    .title { font-weight: 600; }
    .body { row-gap: 0.25rem; }
    .label { color: var(--muted-foreground); }
    .value { text-align: end; font-variant-numeric: tabular-nums; }
  `,
};
```

ChatKit accepts up to 2,048 characters of flat rules with one named slot per rule. The parser converts valid declarations to local properties. A malformed or unsupported rule discards all styling for that card while leaving valid data, controls and permissions intact. Older readers may drop the field. Upgrade the protocol package in both the host and the renderer before relying on it.

| Slots                                        | Supported declarations                                                                                                                                                                     |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `.card`, `.header`, `.body`, `.row`          | `background-color`, `border-color`, `border`, `border-inline-start`, `border-inline-end`, `border-top`, `border-bottom`, `padding`, `padding-block`, `padding-inline`                      |
| `.header`, `.body`, `.row`                   | `gap`, `row-gap`, `column-gap`                                                                                                                                                             |
| `.title`, `.description`, `.label`, `.value` | `color`, `font-weight` (400, 500, 600, 700, normal or bold), `font-size` (0.75–1.25rem), `font-variant-numeric` (normal or tabular-nums), `text-align` (start, end, left, right or center) |

The body and row slots target a fields block and each field pair. On read-only A2UI surfaces they target the root Column or List and Row nodes. Caption and body text map to label and value. Actions, alerts and the surrounding conversation have no selectable slots.

- Use `var(--foreground)`, `var(--card-foreground)`, `var(--muted-foreground)`, `var(--primary)`, `var(--accent-foreground)` or `var(--destructive)` for text. Background tokens are `--card`, `--background`, `--muted` and `--accent`.
- Use `--border`, `--primary`, `--accent-foreground`, `--muted-foreground` or `--destructive` for edges. Border shorthand takes a width of 1–3px, a solid, dashed or dotted line and a theme color.
- Spacing accepts one value per declaration. Use zero, 1–16 whole pixels, a positive fraction up to 1rem, `var(--density-gap)` or `var(--density-padding)`. ChatKit scales numeric spacing with density.
- Do not interpolate model output, user content or resource values into CSS. The grammar excludes arbitrary selectors, at-rules, comments, custom properties, external resources and positioning.

### Themed gradient frames

The `.card` slot also accepts a two-layer `background`. Pair it with a 1–3px solid transparent border to expose the outer gradient while preserving the host radius.

```css
.card {
  border: 2px solid transparent;
  background:
    linear-gradient(
        125deg,
        color-mix(in srgb, var(--card) 80%, #00bba1),
        var(--card)
      )
      padding-box,
    linear-gradient(118deg, #45f8c7, #2674cf, #9959fa) border-box;
}
.label {
  color: color-mix(in srgb, var(--card-foreground) 72%, var(--card));
}
```

Each layer accepts an integer angle from 0 to 360 degrees and two to eight stops with optional whole percentages. The fill accepts `var(--card)` or the illustrated sRGB mix with 80–99% theme color. The border accepts six-digit hex colors. Secondary text may mix 70–99% of `--card-foreground` with `--card`. Additional layers, URLs and other functions invalidate the style.
