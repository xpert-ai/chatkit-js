# ChatKit UI

This package contains the UI application rendered inside the ChatKit iframe, providing the chat experience and its in-iframe UI shell.

## Role in the ChatKit project

- Hosts the web UI that runs inside the embedded ChatKit iframe.
- Implements the chat view, message rendering, and interactive widgets for end users.
- Serves as the iframe-facing surface that communicates with the host app via ChatKit APIs.

## Workbench files

The file browser comes from Xpert's `platform.workspace-files__files` View.
Enable Workbench View discovery and deploy a host that provides this View to
expose the project Files or Assistant Resource library entry. ChatKit keeps
direct file links, recent items and saved version previews available independently.

## File previews and review

Delivered DOCX, PPTX and XLSX versions require the dedicated preview Views in
`@xpert-ai/plugin-docx-editor`, `@xpert-ai/plugin-pptx-editor` and
`@xpert-ai/plugin-office-editor` respectively. Enable the plugins and authorize
their hidden Views on `agent.workbench`. ChatKit reads the requested version
in the conversation and passes its bytes to a read-only iframe. Editing opens
the current workspace file separately. If the preview View is unavailable,
ChatKit explains that the file cannot be previewed.

Markdown supports GitHub-flavored tables and lists. Images show their alternative
text without loading external URLs. Writable Markdown files open in the source
editor with a preview toggle. CSV and TSV use the text preview.

The hosted app bundles the Diff grammars listed in
`src/workbench/file-review/review-languages.ts`. Files outside that list still
show line and word changes without syntax coloring.

## Icons

General chat, composer, history, Workbench, editor toolbar and shared-control
icons use the [shared Hugeicons Free / Stroke Rounded entry](../chatkit-primitives/README.md#general-ui-icons).
A2UI keeps its protocol icon names and unknown-name fallback while rendering
through the same provider. Icons inherit the active foreground, preserve their
density-driven sizes, and default to a 1.5 stroke. Caller-provided icon
definitions and overrides are unchanged.

The colored file-type illustrations and the complete terminal icon/execution
animation are intentionally retained. Brand marks, avatars, progress/count
indicators and document/chart geometry are also outside this migration.

## Header identity

The inline avatar, title, and status block is hidden by default. Enable it with:

```ts
const options = {
  header: { identity: { enabled: true } },
};
```

This applies to Assistant and group chats. New conversation and header actions
remain visible independently. The centered character uses the separate
`header.character` setting; when it is displayed, the inline identity stays
hidden to avoid a duplicate.

## Composer while reading history

While the scroll-to-bottom action is visible, the composer fades into a single
row and hides the project, file, and resource toolbar. Returning to the bottom
restores the full composer. Drafts, multiline text, selections, and input focus
are preserved; reduced-motion preferences disable the transition.

## Assistant Workbench layout

The chat / Workbench split remembers its chat width, open state and maximized
state on this device, scoped by API service, organization and Assistant. Switching
conversations keeps the same layout; reopening an Assistant or reloading the frame
restores it once compatible Workbench views are available. No server settings or
conversation data are written for this preference.

Chat width is stored in CSS pixels and clamped to fit the current window. Temporary
window constraints do not overwrite the preferred width. Narrow screens use a
temporary drawer layout without changing the saved desktop layout. Corrupt or
unavailable browser storage falls back to the default layout.

## Browser regression tests

Run `corepack pnpm --filter @xpert-ai/chatkit-ui exec playwright install chromium`
once, then `corepack pnpm --filter @xpert-ai/chatkit-ui test:browser` from the
repository root. The command builds the Web Component and iframe application
before testing, so a clean checkout needs no pre-existing `dist` files. Tests
cover initialization on HTTP and HTTPS origins, plus hosted Workbench navigation
through the Web Component and sandboxed Remote View. No backend or credentials
are required, and Web Crypto is not mocked.

CI uses Ubuntu 26.04, Node.js 24 and the pinned Playwright version in this package.
When updating Playwright or the runner OS, verify that Playwright supports that OS
and rerun browser installation with `--with-deps` before the regression suite.

UUID generation supports HTTP through `crypto.getRandomValues`. HTTPS is still
recommended: other browser features, including the clipboard, can require a
secure context independently of UUID generation.

## External pet assets (migration)

The UI npm package no longer includes `dist/app/pets`. Deployments that copied
that directory must provision the optional `@xpert-ai/chatkit-assets` package and
copy its `pets` directory to `/pets`, or host it on a CDN. `dist/app`, the JS/CSS
assets, and font handling are unchanged.

Set `ChatKitPetOptions.assetsBaseUrl` to a versioned URL or root-relative resource path.
Set it inside `pet: { assetsBaseUrl: ... }`. It is scoped per instance and applies to built-in settings choices, Assistant
appearance sprites, and host overlays. The default is `/pets`; custom sprite URLs
remain unchanged. The resource address is still available to Assistant appearance
sprites when `pet.enabled` is false. Saved built-in selections keep their IDs when the base changes.
See [the offline resource package](../chatkit-assets/README.md) for deployment and
cache instructions. Local `vite` development serves that package at `/pets`
without copying images into the production build. `vite preview` needs separately
hosted assets, just like a production deployment.
