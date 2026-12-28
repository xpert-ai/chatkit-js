# @xpert-ai/chatkit-ui

## 0.35.2

### Patch Changes

- 49e4f25: Use Xpert SDK 0.39.1 for manual project creation and remove the temporary SDK patch.

## 0.35.1

### Patch Changes

- 3c7d4f8: Refine the assistant start screen with responsive centered layout, compact
  two-column starters and mobile spacing while preserving avatar, title and
  description rendering.
- 5ddca22: Show the assistant avatar in the centered start screen before the first
  conversation, then hand it off to the character presentation with a shared
  layout transition instead of rendering two avatars at once.
- f217c99: Add safe, widget-scoped `widget.css` support for MessageWidget components, including hover and focus-within rendering.
- Updated dependencies [f217c99]
  - @xpert-ai/chatkit-types@0.35.1

## 0.35.0

### Minor Changes

- 596a0f8: Support starters that open a permitted Workbench view by `viewKey`, with manifest-based availability checks and dedicated view affordances. Keep branch reads from racing the initial thread loading state.

### Patch Changes

- 0c11f44: Keep the stop control available while an active run is waiting for its control view, and add regression coverage for that fallback.
- aea5c40: Show the backend error message in ChatKit after removing the transport wrapper.
- 58ad646: Share the manual project dialog between the composer and installed application views. Use the Xpert SDK for project types, team selection and creation. Only ask the host to navigate after creation.
- b7c4b06: Allow project views to explain access-denied and expired-session states with localized recovery guidance.
- Updated dependencies [596a0f8]
  - @xpert-ai/chatkit-types@0.35.0
  - @xpert-ai/chatkit-web-shared@0.35.0

## 0.34.0

### Minor Changes

- ebdeb00: Support URL starters that open the Workbench browser. Keep subagent transcripts,
  avatars and tab selection current while a conversation is running.
- c231c38: Allow an active Workbench view to open the current conversation’s terminal through `workbench.navigation.open` when it declares the `workbench.tool.terminal` permission. Keep existing terminal restrictions in effect and reject requests from resource cards.

### Patch Changes

- Updated dependencies [ebdeb00]
  - @xpert-ai/chatkit-types@0.34.0
  - @xpert-ai/chatkit-web-shared@0.34.0

## 0.33.1

### Patch Changes

- a0cc3af: Return the pending tool call ID with plan decisions so the server can match each reply to its request. ChatKit now accepts versioned clarification questions and forms for user input and no longer infers plan approval from legacy questions.
- 758afee: Keep Workbench recovery available when access to a selected project's views is denied.
- d0c2424: Refresh the affected widget and its bound resource after a revision conflict, keeping the active answer and draft in place.
- Updated dependencies [a0cc3af]
  - @xpert-ai/chatkit-types@0.33.1

## 0.33.0

### Minor Changes

- 41cfa01: Add `agent_call` to the ChatKit message types. Show sub-agent and external expert calls at their original position in the parent timeline. Use `@xpert-ai/xpert-sdk` 0.36.0 to display each transcript in Workbench and refresh the activity list as runs progress.
- 42f2c71: Open independent background tasks in a read-only Workbench tab, switch between attempts and return to the originating message without replacing the active chat. Show the executing agent's avatar in the original message, task list and transcript header.

  Limit rendering to the visible portion of long execution lists and preserve scroll position when returning from a transcript.

- c409ea3: Distinguish delegated runs by their public task titles. Navigate between nested runs, siblings and the original call in chat, and restore the reading position when returning to a transcript or the run list.
- ed5eac4: Support optional resource card groups in personal and group chats. Cards with a shared namespace and group key in one message can collapse together. Cards without a valid group stay independently visible.
- 3b1ff86: Support optional scoped CSS for resource card shells, field lists and read-only A2UI content. Invalid styles fall back to the host theme without changing card actions.

### Patch Changes

- 9185bd2: Upgrade the Xpert SDK to 0.39.0. The model picker can return to the assistant's default after an explicit override. When creating a project, preview the initial pipeline and choose its assistants before confirming. Project setup requires the matching Xpert AI project APIs.
- 94ad1d8: Move DOCX, PPTX and spreadsheet version previews to read-only Workbench plugin Views. Enable the new preview Views in the DOCX, PPTX and Office editor plugins before updating ChatKit. The embedded Office renderers have been removed. Markdown retains source editing and preview. File reviews load syntax highlighting for common languages and show other changes as plain text.

  Workbench uses Xpert's `platform.workspace-files__files` View for file management. Shortcuts use View IDs. Direct file links continue to open the resolved editor.

- 3794862: Keep Chat selected when auto tabs appear or a maximized view disappears, and clear the routed view when returning to Chat so a reload stays in the conversation.
- 3b1ff86: Let a visible Workbench view suggest a removable selection in the main composer. Keep long record cards compact with accessible details and group related records within each reply.
- 1acbc25: Keep the parent timeline and Workbench in sync through thread activity. Fetch incremental content for the open transcript when its revision changes and retain fallback reads for older servers. Link asynchronous follow-up messages to the originating sub-agent transcript.
- Updated dependencies [41cfa01]
- Updated dependencies [ed5eac4]
- Updated dependencies [3b1ff86]
  - @xpert-ai/chatkit-types@0.33.0
  - @xpert-ai/chatkit-web-shared@0.33.0

## 0.32.1

### Patch Changes

- 4450108: Keep active and background Workbench views loaded when resizing between the desktop layout and the narrow drawer. Preserve the selected tab, maximized state, unsaved input, and live connections.

## 0.32.0

### Minor Changes

- 60b451e: Expose validated, localized resource card actions and revisions. Use the dedicated server gateway for refresh, quote, review and confirmation. Keep workbench navigation separate and reject arbitrary A2UI actions, injected inputs and mismatched receipts.

### Patch Changes

- 5da86c3: Preserve unsent composer drafts when Workbench commands create a conversation, including recovered drafts in compact composer layouts.
- 4ac8506: Let users recover a conversation or force a run to stop when the server offers that option. ChatKit now uses Xpert SDK 0.33.0 and asks for confirmation before acting on the affected run.

  Remove a closed Workbench view from the host URL when the Chat tab stays open so the view stays closed after a refresh.

- 2108b2b: Keep the floating Workbench composer compact with expandable drafts and grouped attachments. Search commands and examples in one menu, with single-line labels and full text on hover. Ask before replacing an existing draft with an example.
- e042e90: Return to the Workbench view that opened a resource tab when the tab closes. If that view is no longer available, select an adjacent tab. Keep the resource open if saving fails.
- 4494d2f: Keep the selected Workbench tab, resource, and version when retrying a failed load. Offer a retry for temporary errors and clear inaccessible content when access is revoked. Prevent project recovery from opening a different resource.
- c61fb4b: Stop the Workbench Views spinner when the list of views fails to load. Keep previously loaded views tied to the context where they were authorized.
- Updated dependencies [60b451e]
  - @xpert-ai/chatkit-types@0.32.0
  - @xpert-ai/chatkit-web-shared@0.32.0

## 0.31.3

### Patch Changes

- 3a20aec: Open sub-agent executions in Workbench from the main transcript. Follow live tool steps, switch between related runs, and return to the original message. Copied history and hosts that disable the execution view keep inline groups.
- f7ed101: Show a loading indicator on the button that submitted a widget action. Keep the form disabled until the action and any requested thread refresh finish.
- Updated dependencies [f7ed101]
  - @xpert-ai/a2ui-react@0.18.3

## 0.31.2

### Patch Changes

- Prevent duplicate user messages when a server acknowledgement arrives after a conversation refresh. Keep separately submitted messages with identical text and preserve local composer metadata.
- 10e1f52: Keep narrow-screen Workbench drawers open when users select views or customize tools in portaled menus, including menus in the floating conversation. Preserve outside-click dismissal and Escape handling so Escape closes the active menu before the drawer.

## 0.31.1

### Patch Changes

- 21d4daa: Use server-granted runtime actions for sandbox service discovery and stopping services. Deploy the capabilities response with allowedActions before updating ChatKit. Missing grants disable sandbox controls without blocking chat.

## 0.31.0

### Minor Changes

- 7c40292: Add a compact floating conversation in fullscreen Workbench, with a header revealed on hover and messages expanded on editor focus. Animate presentation changes, minimize to the launcher, and restore directly to the expanded conversation while preserving drafts and saved window positions.

  Show the current turn's elapsed time in the composer placeholder while running, and a dismissible completion notification with the conversation title and reply summary after a successful turn.

  Respect theme density, radius, and colors throughout the floating surfaces, enlarge the launcher icon, and honor reduced-motion preferences.

- b063d93: Support versioned ordinary clarification questions with suggested options and multiline free answers. Render question bodies as Markdown, submit suggested options directly on activation, keep free answers explicitly submitted, and preserve Plan Mode and structured forms.

  Use shared input groups, buttons and keycap badges with theme-driven density and radius in ordinary question cards.

  Balance spacious density padding and gaps with text line height, and increase the shared pill preset radius for controls and panels.

### Patch Changes

- 430ee1d: Preserve Chinese IME composition when entering the first character in an empty composer by cancelling stale focus requests and leaving native input selections untouched. Respect native composition events and IME confirmation keys to prevent premature submission.

  Focus the composer directly through the frame bridge without first focusing the iframe, which interrupts active IME composition when the host's initialization focus command arrives after typing has begun.

- 269a383: Show tool file targets as basename links with full-path tooltips and Workbench navigation. Reveal status, duration and disclosure icons on row hover or keyboard focus, and show per-call line changes from immutable file activity reports.
- 5fa1e9e: Disable docked task summary panels in floating chat presentations and ignore zero-width layout anchors so hidden chat headers no longer trigger docked task summary overlays.
- 1d75d0f: Keep the full file path visible when keyboard focus returns to a tool file link while its tooltip is closing.
- 0469c9b: Unify general ChatKit, shared-control, Workbench and A2UI icons on Hugeicons Free Stroke Rounded with inherited color and a default 1.5 stroke. Preserve SVG refs and props, icon state feedback, protocol names and caller overrides. Keep colored file illustrations, terminal execution artwork, brands, custom icons and specialized geometry unchanged.
- Updated dependencies [b063d93]
- Updated dependencies [0469c9b]
  - @xpert-ai/chatkit-types@0.31.0
  - @xpert-ai/chatkit-primitives@0.31.0
  - @xpert-ai/a2ui-react@0.18.2
  - @xpert-ai/chatkit-web-shared@0.31.0

## 0.30.4

### Patch Changes

- 8ee567c: Render images for non-compact tool call groups inline beneath the producing step so screenshots stay attached to their originating call, collapse together with the group, defer preview fetches until first expansion (remaining mounted across subsequent toggles), and retain group expansion when interacting with inline image previews.
- cba8d1b: Read streaming `write_todos` snapshots from canonical `taskSummary.todos` contributions (with `_meta['xpertai/taskSummary']` and legacy `input.todos` fallback) so preview-truncated tool inputs still update the live todo list, and retain explicit empty `todos.items` arrays to clear earlier todo snapshots.

## 0.30.3

### Patch Changes

- 17fa374: Keep Workbench client-command requests active while users complete host dialogs, so saving after the normal request deadline still returns a result. Continue cancelling pending commands when the view context changes or the view unmounts.
- 8ca5745: Restore legacy conversation skill selections through the authorized catalog's explicit source and Workspace identity. Preserve exact IDs and empty selections; do not infer ambiguous or inaccessible skills.

## 0.30.2

### Patch Changes

- 4c57988: Persist bounded remote View presentation preferences per authenticated user and runtime scope, and reject stale or foreign state messages.
- Updated dependencies [5e724cd]
  - @xpert-ai/chatkit-primitives@0.30.2

## 0.30.1

### Patch Changes

- 1234390: Show the first three delivered files in each assistant message, with a Show more
  link for the remaining files and an animated collapse action. Preserve the full
  task summary, file order, and saved-version opening behavior.
  The disclosure link follows theme density and retains the shared minimum touch target.
- 7cdb7b1: Limit long user message text to a twelve-line preview with accessible Show more and Show less controls. Recheck overflow when text or layout changes, preserving the complete message content and theme styling.
- 76aeb74: Display tool images as compact thumbnails without caption cards. Open them in a full-screen lightbox with zoom, pan, download, Escape/close and focus restoration. Keep ordinary file previews unchanged and retain host-authorized image resolution.
- 76aeb74: Keep unfinished tools neutral while their execution is interrupted for human input. Do not infer failure or completion time from suspension. Preserve real tool receipts on resume and distinguish confirmed cancellation from failure.
- cefb394: Animate tool groups, tool details, message processes, reasoning, long messages,
  JSON trees, activity lists, and history groups when expanding or collapsing.
  Preserve disclosure state and keyboard access, support rapid reversal, and
  respect reduced-motion preferences.
- d393a4e: Use the active theme's tooltip foreground color for context window model names and token usage instead of inheriting the surface body color. Preserve live theme updates and explicit caller color overrides.
- Updated dependencies [d393a4e]
  - @xpert-ai/chatkit-primitives@0.30.1

## 0.30.0

### Minor Changes

- 5528297: Add explicitly declared image-viewing activities and immutable participant-visible image previews to tool timelines. Load thumbnails on expansion, keep parameters secondary, and use themed image dialogs with distinct call and image counts.
- bf26cfc: Add validated activity declarations, bounded input/output previews and immutable tool-detail references. Render deterministic activity groups, descriptive call summaries and lazy, themed full-content dialogs through the Xpert SDK while preserving legacy calls and result cards.

  Release with the SDK tool-detail API and matching Xpert server support. Undeclared historical calls retain a generic activity label.

- aa597db: Add task/output and more-action menus to side chats, along with shared Workbench tab context menus for closing the current, other, right-hand or all tabs while respecting editor close guards. Use a distinct side-chat icon and stable numbered default titles based on the main conversation.

  Support archiving, restoring and permanently deleting side chats from their menus. Archived chats remain accessible in the task summary, and deletion requires confirmation with retryable errors. These operations require matching platform support for side-chat archive metadata and deletion of editing branches.

  Show only the side chat's own messages while retaining inherited conversation context for the assistant. Remove the empty side-chat placeholder and correct rename-dialog spacing, alignment and focus-ring clipping across themes and viewport sizes.

### Patch Changes

- 7cd155f: Unify command group and row icons with a static terminal shape and a state-driven
  code-thinking sprite animation. Respect disclosure, reduced motion, page
  visibility, and terminal states, with a static fallback if the sprite fails to load.
- 45aae74: Hide validated legacy skill-only metadata cards while retaining skill provenance and normal read activity. Leave existing component categories and native result rendering unchanged.
- ec9cf64: Keep the Assistant avatar and open Workbench view in place when a hosted chat renews its session credentials.
- bf26cfc: Improve the tool timeline with nested inline details, explicit execution states, compact input previews, and accessible disclosure controls. Preserve manual expansion choices during streaming and distinguish pending, empty, and unrecorded output.
- 42554d9: Refine the Workbench new-tab page with a narrower centered content column, density-aware search and shortcut sizing, softer search borders and diffuse shadows shared across idle and focus states. Show recent websites and search queries directly when focusing an empty search, without a separate page-options menu or duplicate website list. Typing searches all available tools, files and tabs. Compact the launcher menu with proportional icons, shared hover colors and stacked customization controls, while preserving tool pinning and ordering. Hide empty recent-file sections.
- bf26cfc: Allow isolated SVG tool icons explicitly declaring currentColor to inherit the row's theme and status colors while preserving multicolor icons.
- bf26cfc: Update the Xpert SDK dependency to 0.31.0, including scoped, paginated tool-detail reads.
- Updated dependencies [aa597db]
- Updated dependencies [45aae74]
- Updated dependencies [5528297]
- Updated dependencies [bf26cfc]
  - @xpert-ai/chatkit-primitives@0.30.0
  - @xpert-ai/chatkit-types@0.30.0
  - @xpert-ai/chatkit-web-shared@0.30.0
  - @xpert-ai/a2ui-react@0.18.1

## 0.29.0

### Minor Changes

- 8ac3393: Open writable XLSX, XLS, CSV and TSV workspace files in the installed spreadsheet plugin for Project and standalone Assistant scopes. Remove the built-in writable spreadsheet editor and Univer dependencies while retaining read-only previews. Require @xpert-ai/xpert-sdk ^0.30.0 for standalone Assistant ContentClient.resolveFile and the corresponding host/plugin release.

### Patch Changes

- 665be10: Prevent duplicate execution of steer follow-ups after stream disconnects or lost acknowledgements. Reconcile persisted receipts across reconnects and paginated history, preserve explicit server queue fallbacks, and ignore stale responses after switching conversations or threads.

## 0.28.0

### Minor Changes

- 014c1fc: Support multiple independent side chats per conversation, with a persistent chat list, restoration, renaming and quote routing. Upgrade the Workbench start page with customizable pinned actions and unified keyboard-accessible search across actions, chats, open tabs and recent history. Add optional per-user preference scope and explicit web-search URL configuration.

  Thread renaming requires the matching platform title-only thread update endpoint.

### Patch Changes

- fc9f338: Connect shared and floating conversation menus to SDK-backed pin/archive preferences. Add pinned ordering and recoverable archived history with project filtering, pagination, and compatibility with older hosts.
- fc9f338: Upgrade the Workbench floating conversation with a persistent title bar, an upward-opening conversation action menu, right-aligned status and minimize controls, and full composer tools and attachments in compact mode. Preserve drafts, focus, and conversation action scope across presentation changes.
- ab7e47b: Use the assistant's default model when a member cannot access the model picker.
- e1c1ff6: Allow the server to name new side chats without treating their temporary labels as manual renames. Refresh titles when a side reply completes and share the result between summary rows and Workbench tabs. Keep temporary labels while awaiting a title and preserve compatibility with older servers.
- aaca869: Unify the Workbench side-chat list, creation, status and rename controls in the task summary panel and remove the separate header button. Opening or creating a chat closes the summary popover and activates its Workbench tab; docked summaries remain available. Keep the New View entry and default to the unified summary for side-chat-enabled hosts unless explicitly disabled.

  Use compact summary rows with a persistent chat icon, trailing status indicator and collapse/reopen action. Highlight the whole row, keep rename in the context menu and F2 shortcut, and use the same adjacent-tab selection when collapsing from the summary or the tab strip. Collapsing retains the thread and draft; it does not archive the conversation.

- e26f89e: Open workspace files and URLs from task summary outputs through the Workbench's existing file editor and browser navigation. Preserve versioned artifact handling and host fallback when the Workbench cannot handle a resource; report invalid paths and URLs instead of silently ignoring clicks.
- 775238b: Preserve the client message ID when submitting messages from Workbench views so optimistic review requests reconcile with persisted messages instead of appearing twice.
- Updated dependencies [014c1fc]
- Updated dependencies [aaca869]
  - @xpert-ai/chatkit-types@0.28.0
  - @xpert-ai/chatkit-web-shared@0.28.0

## 0.27.2

### Patch Changes

- 2eee514: Improve attachment upload errors, restore chat controls during stream recovery, stop elapsed timers for completed tool steps, and allow longer Workbench actions and downloads.

## 0.27.1

### Patch Changes

- 3d9a081: Honor runtime-only presentation for background chat events and agent executions in the conversation transcript.
- Updated dependencies [3d9a081]
  - @xpert-ai/chatkit-types@0.24.1

## 0.27.0

### Minor Changes

- da47ce6: Support direct server actions on message Widgets while preserving host callbacks for other actions.
- e7b5d2b: Extract ChatKit's shadcn/Radix controls into a shared primitives package and reuse them in A2UI. Unify density, radius, semantic colors and themed portals; preserve Widget data bindings, actions and class-map overrides. Existing ChatKit UI exports remain compatible. Standalone A2UI consumers must use Tailwind 4 and import the shared stylesheet once.
- e7b5d2b: Submit declared A2UI actions to the originating Agent conversation while preserving server actions and host callbacks. Restore submitted field values and read-only state from conversation history, and display readable submission receipts in messages and navigation.

### Patch Changes

- 91db121: Render single-choice A2UI widgets with a themed, keyboard-accessible dropdown.
- Updated dependencies [da47ce6]
- Updated dependencies [e7b5d2b]
- Updated dependencies [91db121]
- Updated dependencies [e7b5d2b]
  - @xpert-ai/chatkit-types@0.24.0
  - @xpert-ai/chatkit-primitives@0.2.0
  - @xpert-ai/a2ui-react@0.18.0
  - @xpert-ai/chatkit-web-shared@0.18.6

## 0.26.1

### Patch Changes

- df6ab52: Automatically protect Assistant composer drafts with local browser storage and
  restore exact multiline text and portable references after reloads. Keep pending
  submissions recoverable until server acknowledgement, preserve newer input, and
  isolate drafts by the existing service, organization, Assistant, and conversation
  branch context without requiring additional host configuration.
- 5721ef9: Keep terminal tool durations unknown when no persisted end time exists, so reopening a conversation cannot extend elapsed time. Preserve live timing for running steps and stable durations from authoritative receipts.
- Updated dependencies [b2cbce1]
  - @xpert-ai/chatkit-types@0.23.1

## 0.26.0

### Minor Changes

- b0d05ef: Open Project Word and PDF files through the registered document plugins, and prevent writable Word files from falling back to the embedded editor. Preserve authorized file resolution and stale-context handling, and provide a shared plugin-required message.

  Let resource cards contain their complete square thumbnails and use density-aware padding so document icons and covers stay inside the card.

- 941768b: Show tool names and icons in child assistant runs and let users expand a call to inspect its published inputs, outputs and errors. Preserve explicit null values during streaming, provide a fallback tool icon, and remove the shadow from child assistant cards.

### Patch Changes

- f2e8545: Keep single-file resource deliveries in a compact horizontal row: a square cover extending below the card on the left, one title and file details in the middle, and open/download actions on the right. Reuse the same thumbnail surface for all file types and declared file icons when no cover is supplied, while preserving the existing row height. Lazy-load previews, release image URLs and retain file actions on preview failure. Preserve distinct file labels, access errors, download retry and existing multi-block cards.

  Reuse ChatKit's shared Office file icons when a cover is missing or fails. Resolve MIME metadata through scoped SDK file grants without downloading document bytes, including for historical cards and direct file targets.

- f2e8545: Prevent completed Workbench entry navigation from reopening the previous document after a plugin creates a presentation or the layout changes. New navigation requests and scope changes continue to apply normally.
- Updated dependencies [941768b]
  - @xpert-ai/chatkit-types@0.23.0
  - @xpert-ai/chatkit-web-shared@0.18.5

## 0.25.0

### Minor Changes

- 1e8c1e0: Open Project PPTX files through the registered file editor and retire the embedded writable PPTX editor. Keep ordinary native file routing and ignore editor-resolution results from a previous Project context.

  Requires the matching Xpert server and PPTX Editor plugin. Upgrade the browser SDK dependency to `^0.27.0`, which provides `ContentClient.resolveFile`. Non-Project PPTX editing now directs users to the Project plugin workflow.

### Patch Changes

- 75b8fbf: Show the default Assistant face on its avatar background or the Assistant accent color. Scale avatars in the chat header and details panel with theme density and use proportional avatar corners for each radius preset.

## 0.24.0

### Minor Changes

- 05200d7: Expose live MCP App tool declarations and route client-tool requests through authenticated view authorization and host approval. Add scoped browser draft recovery and separate owner consent for delegated analysis results, invalidating consent when the grant revision or credential/owner context changes.

### Patch Changes

- 05200d7: Upgrade @xpert-ai/xpert-sdk to ^0.26.0 and consume its published Workbench browser entry for local drafts. Keep storage budgets and offline-write policy in the trusted ChatKit host, and validate the installed runtime without a local SDK patch.
- 62e03cc: Keep long project names within the Composer by constraining the context toolbar width and allowing its grid column to shrink on narrow screens.
- Updated dependencies [05200d7]
  - @xpert-ai/chatkit-types@0.22.0
  - @xpert-ai/chatkit-web-shared@0.18.4

## 0.23.1

### Patch Changes

- 66998c7: Open the scheduled task form from the active conversation menu on Assistants with the Scheduler capability to select a chat destination and repeat interval.

## 0.23.0

### Minor Changes

- f6a53cd: Resolve generic conversation resource navigation through current host context. Open Project content in its native editor and accepted group references in their fixed-version presentation, with scope checks and stale-response protection.

  Route group message links and the shared-resource menu through the same Workbench resolver. Preserve requester-only automatic navigation, replay suppression, and cancellation when a caller or host scope changes.

  Require @xpert-ai/xpert-sdk ^0.23.0 for the published conversation resource contracts and legacy group-link normalization.

- 0b4a728: Render server-filtered group tool-result snapshots with the existing Widget, resource card and historical MCP result components. Isolate copied results from the active Assistant's actions, resource scope and App bridge; tolerate older SDK and server versions.

### Patch Changes

- a5121dd: Upgrade @xpert-ai/xpert-sdk to ^0.24.0 so group resource cards and navigation retain provider-declared icons and use the published message navigation contract.
- 1d547d0: Align composer menus with theme density, preview submenus on wide screens with a mouse, and place skills last in the slash palette with clearer descriptions and source labels.
- 4b90001: Locate public group messages from Workbench views, loading older history as needed without navigating into a private Assistant runtime.
- 903b547: Show group resource navigation as a single card with a title, resource context and an explicit Open action. Reuse the resource-card layout, remove the exact generated title fallback, and keep additional message text, history replay behavior and current-group authorization unchanged.

  Render provider-declared resource type icons through the shared icon renderer, with a generic fallback for older links.

- 0b4a728: Open group snapshot resource cards through accepted group Artifact references with fresh viewer authorization. Keep source navigation and actions isolated, clarify snapshot-only cards, and report missing or ambiguous grants inline.
- f6d337c: Prepare an editable draft when selecting a starter prompt or prompt workflow. Include the workflow's requested skills and plugins and send the edited text and attachments when the user submits.

  Show workflows with bound capabilities in the shortcuts above the composer.

- 0b4a728: Add optional passive Widget presentation metadata and render group results as aligned, themed cards with expandable details and viewer-local timestamps. Improve responsive A2UI metric typography while keeping source actions disabled in group snapshots.
- 1bb7fa3: Allow remote View OAuth popups to use their normal browser context without inheriting iframe sandbox restrictions. Keep the embedded View origin isolated and retain its existing scoped message bridge.
- Updated dependencies [0b4a728]
  - @xpert-ai/chatkit-types@0.21.0
  - @xpert-ai/chatkit-web-shared@0.18.3

## 0.22.0

### Minor Changes

- 722d242: Open authorized resources from Assistant requests in Workbench, with requester-only group navigation, clickable choices, replay suppression and scoped reference revalidation.
- 722d242: Add Shared resources to group conversations, including owner acceptance/removal and an isolated fixed-version viewer. Revalidate grant access, preserve group authentication and theme, and allow only declared read-only query operations.
- 722d242: Open authorized group resources in isolated Workbench presentation tabs. Keep group authorization in an SDK adapter, reuse one renderer per reference, and dispose scoped viewers on navigation or removal.
- 722d242: Display generic shared-resource analysis scope and require separate group-owner consent, while preserving view-only acceptance.
- 05b3dae: Support the `assistant.composer.insert` View command to append task prompts, workspace files, and available skills to the current draft without sending a message. Preserve existing draft content and reject invalid inputs or responses from a stale conversation scope.

  Restore the Chat tab when no on-demand View is open, while preserving explicitly selected or pending restored Views.

### Patch Changes

- 722d242: Use the SDK's common Artifact presentation protocol in Workbench sources and rendering, removing their dependency on group-specific types without changing authorization or runtime behavior.

  Upgrade to the published `@xpert-ai/xpert-sdk@0.22.0` for resource navigation, group artifact references, and governed analysis contracts.

- 545591f: Clip assistant avatar images to the active theme's corner radius in the chat header and assistant details panel, including when the theme changes while they are visible.
- 74d67aa: Upgrade `@xpert-ai/xpert-sdk` to `^0.21.0` and use its shared composer insertion command and payload type instead of temporary local definitions. Preserve input validation, file and skill scope checks, and draft-only insertion behavior.

  The composer insertion contract remains beta and may change incompatibly during beta.

- 72673af: Align runtime service and task panels with the composer using shared theme-aware corners, borders, controls, and density-based spacing. Remove separate panel shadows and tuck attached panels behind the rounded input without obscuring list items.
- ba1d984: Align Settings and Message history with the other More menu items using shared theme-aware spacing. Move End run into the More menu while preserving termination during reconnects and the composer fallback for side chats and embeds without a header.
- 722d242: Forward the registered View key to embedding hosts for document tab commands while preserving independent local tab identities. This fixes source authorization management from individual dashboard tabs.
- aac3952: Display externally submitted human messages alongside live and recovered assistant replies. Resolve input messages through their persisted parent identity, preserving quotes and files without duplicating local inputs or reloading paginated history.
- 3e450ce: Recover group sends that require a Project by preserving the draft, guiding project creation or selection using the primary Assistant's project capabilities, and resuming the original send after binding succeeds. Keep group projects independent by default, require explicit consent for reuse, and fix scrolling in the group member picker.

  Export the typed `GROUP_PROJECT_REQUIRED` error contract and update ChatKit UI to `@xpert-ai/xpert-sdk` 0.20.3 for published project type and reuse discovery support.

- a28dfa3: Use the shadcn Select in the project creation form and adapt its name input, buttons, and spacing to the active theme density. Preserve theme updates in the nested dropdown and keep the project name when switching types.
- 74d7e9f: Limit resource card titles to two lines and show an ellipsis when they overflow.
- Updated dependencies [3e450ce]
  - @xpert-ai/chatkit-types@0.20.3

## 0.21.3

### Patch Changes

- 7f3ce71: Keep the wide-screen task output panel below the chat toolbar so its buttons remain accessible.
- 44fa4e4: In pet display mode the launcher starts visible by default. Passing `pet.enabled: false` or `pet: false` now collapses it to Show pet. Hosts can remember the user's choice by handling the launcher visibility event and updating `pet.enabled`.
- 5487926: Show the complete slash command menu at every supported position in a message, including after text and newlines, while preserving skill-only dollar selectors.

  Preserve surrounding draft text and capability tokens when selecting mode commands from an inline slash menu.

- Updated dependencies [44fa4e4]
  - @xpert-ai/chatkit-types@0.20.2

## 0.21.2

### Patch Changes

- 42a63c1: Keep task and error panels attached to the input in compact and expanded composer layouts while preserving scroll stabilization.

## 0.21.1

### Patch Changes

- 292b406: Keep the composer menu button's hover and expanded background visible on dark input surfaces using theme foreground colors.
- 292b406: Present pending follow-ups as compact rows attached to the composer, with attachment previews, inline steering and queue actions, and contextual hints. Preserve theme-aware sizing and existing send, edit, and remove behavior.
- a9d0589: Update @xpert-ai/xpert-sdk to ^0.20.1 and refresh the locked package version.
- b7da5ea: Load exact selected resources before browsing, fetch candidate pages only when the resource menu opens, and refresh expired caches on focus. Keep catalog caches isolated when the runtime organization changes.
- 338edd8: Make the chat header transparent with standalone new-chat and share actions, and keep the background within the responsive action toolbar.

  Hide the inline avatar, title, and status block by default; opt in with `header.identity.enabled`.

  Use consistent icon sizes across chat and Workbench toolbars, tighten View menu spacing and alignment, and explain why sharing is unavailable for project conversations.

- 292b406: Keep message action icons readable at compact density and align copy, edit, retry, branch, and skill buttons with shared sizing. Apply the same bounded hit target to code block, tool output, and Shell copy buttons, reserving space so they do not cover the content.
- 3ebdba7: Unify conversation sharing and message history with the shared shadcn Base-style Dialog surface, theme-aware controls and default-size footer actions. Show only opening message excerpts in the share preview while preserving the full snapshot and consent checks.
- b5b77f9: Reuse authorized conversation metadata and the initial thread control snapshot across history, title, project and resource consumers. Reveal history before background run recovery completes, avoid rereading unchanged completed-run messages, and load auxiliary summaries and resource commands only when needed with scoped short-lived caches. Include lightweight conversation context in `thread.load.end`, with compatibility for older servers and hosts.
- 292b406: Compact the composer into a single row while the scroll-to-bottom action is visible. Fade between layouts, hide the context toolbar while reading history, and preserve the editor, draft, selection, and scroll footprint.

  Use a smaller theme-derived outer radius in the compact layout, coordinated with the inner buttons and padding, and animate radius changes with the layout transition.

- Updated dependencies [338edd8]
- Updated dependencies [b5b77f9]
  - @xpert-ai/chatkit-types@0.20.1

## 0.21.0

### Minor Changes

- f54d8f4: Add versioned mixed-field user input forms, typed answer validation, explicit cancellation and pending form recovery. Reserve non-blocking delivery contracts while rejecting that mode until the runtime supports human-message delivery.

### Patch Changes

- b7e31cf: Preserve an in-flight first Project message when initial host credentials supply the organization. Continue replacing the session on later organization changes or sign-out.

  Include the current scope revision on remote View host events so saved tool receipts can refresh the selected dashboard without weakening project isolation.

- fdd21d2: Reveal the chat before scrolling to and highlighting a message located from a maximized Workbench view. On narrow screens, close the covering Workbench panel. Keep the current layout when the target message is unavailable.
- Updated dependencies [f54d8f4]
  - @xpert-ai/chatkit-types@0.20.0
  - @xpert-ai/chatkit-web-shared@0.18.2

## 0.20.0

### Minor Changes

- 9e051df: Support the allowlisted workbench clipboard command so remote views can copy existing Artifact share URLs through the host. Allow an explicit external target for validated browser URLs, opening authenticated pages in a separate tab after user interaction while preserving preview iframe isolation.
- 9e051df: Add a conversation sharing dialog with exact text preview, organization/public audience selection, expiration, copy, and revocation. Reuse MessageList for read-only Markdown previews and shared pages, with a credential-free iframe renderer that synchronizes the host theme and disables private resource actions and remote images. Upgrade to Xpert SDK 0.20.0 and reuse its exported sharing contracts. Requires the Xpert sharing API.

  Link to personal shared-link management in Xpert settings without forwarding chat credentials or share tokens.

  Reopen sharing dialogs with the persisted owner-only URL and copy it without regenerating a share. Replacing an existing snapshot is a separate explicit action.

### Patch Changes

- 82b7cfb: Keep selected connector bindings consistent between outgoing human input and injected human state. Preserve host capability settings and apply explicit connector deselection to both representations, including recommended connectors that the server merges into the available selection.

## 0.19.2

### Patch Changes

- 149e56d: Display Workbench and Remote View notifications as themed, dismissible toasts so editor canvases keep their height. Scope notifications to their Workbench and avoid clearing newer feedback when an older toast expires.
- 9d0162d: Allow routed Workbench Views to request a maximized or split layout. Apply it only after the destination is authorized and pending editor saves succeed, and report manual layout changes through the existing navigation callback without remounting the View.
- 9854bcb: Keep new Workbench feedback visible when an earlier notification is dismissed on the next animation frame. Give each notification its own toast identity and scope cleanup to that notification.
- 149e56d: Keep a mounted content editor's unsaved draft when the embedding host echoes its
  current resource URL. Only replacement or explicit reload invokes the save gate;
  switching resource tabs does not require discarding or saving another tab.
- 2e225d6: Upgrade Xpert SDK to 0.19.0 so content navigation uses the published editor selection and provider-native selection ID contracts.
- 149e56d: Resolve stable Project catalog links on Workbench entry and use the provider's resolved selection ID. Keep multiple resources of the same editor in independent tabs, preserve per-instance unsaved state, and restore bounded Project-scoped tab selections after refresh with fresh authorization. Preserve editor choice and reject stale or unauthorized link targets.
- 66f09cc: Keep active-run controls stable while output streams reconnect, and preserve retry backoff when replay is temporarily unavailable. Restore the selected conversation after credential initialization without navigating the host to an empty chat.
- Updated dependencies [9d0162d]
  - @xpert-ai/chatkit-types@0.19.1

## 0.19.1

### Patch Changes

- fb81896: Limit visible image and remote View file reads to four concurrent operations, coalesce identical pending reads, cancel abandoned work, and keep session cleanup off the rendering path. Use single-request thumbnails and explicit original image reads when the host supplies the new Xpert SDK image-preview API; preserve authenticated legacy fallback for older SDKs or servers.

  The direct-preview path requires the companion SDK release from xpert-sdk-js (.changeset/authorized-image-previews.md) and the server image-preview endpoint. Update the SDK dependency and lockfile after that release; this change does not publish packages or deploy the server.

- e7a75b6: Show an End run action when the backend permits termination. Keep pause/resume separate and retain the stopping state until execution has actually settled.
- 191db55: Wait for historical project scope and branch status before reading capabilities, and share identical pending reads across concurrent consumers. Preserve validation after runs, scope isolation, stale-response protection, and compatibility with older servers without caching completed authorization results.
- e7a75b6: Check the installed SDK's public control-view and abortable read contract before building ChatKit. Reject older runtime packages even when local source tests or dependency patches appear to work. Pair the eventual SDK release and refresh release locks before publishing ChatKit.
- e7a75b6: Keep recovery reads retryable when an expired session cannot renew during a temporary network or service outage. Preserve HTTP status and Retry-After across the host frame boundary, share renewal attempts, and retain terminal handling for denied credentials.
- e7a75b6: Use the backend control view for concise stopping/settling hints and available actions. Retain accepted stop through refresh and unavailable reads, ignore stale responses, and preserve necessary input during pause. Requires the paired SDK control-view release and backend migration.
- e7a75b6: Upgrade Xpert SDK to 0.18.0 and use its published thread control and abortable read APIs without the legacy 0.15.0 patch.
- Updated dependencies [e7a75b6]
  - @xpert-ai/chatkit-web-shared@0.18.1

## 0.19.0

### Minor Changes

- fabff21: Move built-in pet images out of the UI distribution into the independently versioned optional @xpert-ai/chatkit-assets package. Add per-instance pet.assetsBaseUrl configuration for built-in pets, appearance sprites and host overlays. Deployments must copy the offline package's pets directory to /pets (the compatible default), or host it separately and configure pet.assetsBaseUrl. Existing custom sprite URLs remain unchanged.
- 663952a: Handle content editor discovery, document navigation, resource links, and content review inside ChatKit Workbench. Review supports proposals, comments, revision restoration, and external-file reconciliation through the Xpert SDK.

  Expose `prepareLeave()` through the web component and framework integrations so embedding applications can wait for pending editor saves before navigating or unmounting. Native and remote editors share leave protection, and remote editor tabs display the current document name and an unsaved-changes indicator.

  Remote views must declare their content commands. `workbench.content.*` and `assistant.content.review` are handled locally without falling through to embedder callbacks; use `workbench.content.resolve` followed by `workbench.navigation.open` instead of the removed `workbench.content.open` command. Configure `workbench.linkBaseUrl` for public resource links.

  Release prerequisite: publish and adopt an Xpert SDK version providing `Client.content` and required view-command declarations before releasing this change. The currently declared SDK 0.14.0 does not provide these APIs; local integration uses the unpublished SDK until the formal dependency is updated.

### Patch Changes

- 2da5c67: Save pending editor changes before host group or session replacements, and block replacement when saving fails. Adapt content review spacing to the active theme density.
- a2198c4: Upgrade Xpert SDK to 0.17.0 to support content APIs and run status polling.
- 2f29eff: Notify retained Workbench views of their visibility so hidden views can pause polling without losing local state. Pause external Assistant status polling in hidden browser tabs and refresh when visible again.

  Use the SDK's compact run-status endpoint when available, retain compatibility with older SDKs and servers, and preserve existing Assistant presentation and timing fields when merging partial status updates.

- Updated dependencies [fabff21]
- Updated dependencies [663952a]
  - @xpert-ai/chatkit-types@0.19.0
  - @xpert-ai/chatkit-web-shared@0.18.0

## 0.18.1

### Patch Changes

- 1386c33: Keep text editing active when a PPTX canvas receives input immediately after loading. Scope transient canvas state to each slide so switching slides resets editing and drag state without a delayed mount effect clearing the first edit.

## 0.18.0

### Minor Changes

- 39d89af: Add host-controlled Workbench View navigation and an onNavigationChange bridge. Routed embedders can restore the selected Project, View and query after refresh or browser history navigation while keeping same-scope Remote Views mounted. Disable iframe-owned history when the embedder controls navigation, and accept completed host Project navigation only within the original Assistant and organization.

  Forward unsupported legacy View navigation to the authorized host when the host owns navigation. Remote iframe Views use ChatKit by default without adding plugin presentation settings.

### Patch Changes

- Updated dependencies [39d89af]
  - @xpert-ai/chatkit-types@0.18.0
  - @xpert-ai/chatkit-web-shared@0.17.2

## 0.17.2

### Patch Changes

- 50fad74: Return remote View request failures to the requesting iframe without also showing a Workbench error banner. Views can recover from expected polling failures and explicitly notify users when needed.

## 0.17.1

### Patch Changes

- d081f10: Fix blank ChatKit Workbench panels on non-loopback HTTP origins by centralizing browser UUID generation with a cryptographically secure UUID v4 fallback. Reuse the helper for previews, group conversations, messaging and browser automation, and fail closed when no secure random source exists. Add browser regression coverage for HTTP, localhost, HTTPS and embedded panels.
- Updated dependencies [d081f10]
  - @xpert-ai/chatkit-web-shared@0.17.1

## 0.17.0

### Minor Changes

- 8521546: Open side chats from the latest sealed reply while the source is running across selection, start-page and floating-chat actions. Preserve request identities on retry, deduplicate overlapping actions, ignore stale navigation responses, and display server explanations without discarding the selected quote.

  Include a declaration-only patch for the SDK copy options until the upstream contract is released. Deploy a platform API supporting `latest-sealed-reply` before upgrading ChatKit and its hosts.

### Patch Changes

- 9266d16: Upgrade the Xpert SDK to 0.15.0 and remove the temporary type patch now that sealed-reply side-chat forks are supported by the published SDK.
  - @xpert-ai/chatkit-types@0.17.0
  - @xpert-ai/chatkit-web-shared@0.17.0
  - @xpert-ai/a2ui-react@0.17.0

## 0.16.2

### Patch Changes

- 386c37e: Preserve rejected send errors and restore drafts, refresh invalid model selections, and require an explicit available model before retrying. Clear disconnect errors only after verifying the acknowledged run succeeded; keep unconfirmed sends visible to avoid duplicate retries.
- Updated dependencies [386c37e]
  - @xpert-ai/chatkit-types@0.16.2
  - @xpert-ai/chatkit-web-shared@0.16.2
  - @xpert-ai/a2ui-react@0.16.2

## 0.16.1

### Patch Changes

- 144b33f: Revalidate remote Workbench View manifests before loading HTML so newly deployed views use current action and file-access permissions. Stop loading unavailable views and avoid restarting active or pending loads when discovery returns an identical manifest.
- 80df500: Add resource-based Workbench file commands with scoped SDK authorization and
  independent download grants. Reuse the shared file viewer for legacy inline file
  content and the resource-card file transport, preserving cancellation, grant
  expiry and browser navigation restrictions.
- Updated dependencies [80df500]
  - @xpert-ai/chatkit-types@0.16.1
  - @xpert-ai/chatkit-web-shared@0.16.1
  - @xpert-ai/a2ui-react@0.16.1

## 0.16.0

### Minor Changes

- 878fe17: Add a floating conversation to fullscreen Workbench views with minimized, compact, and expanded modes. Keep the conversation title synchronized with its full chat tab, preserve drafts and streaming state across layouts, and expand once for new requests that need user input.

  Support dragging the panel and minimized button, resizing the panel width, and opening the current conversation or a new side chat from the title menu. Reveal the compact header upward on focus without moving the input, and restore the compact position after minimizing an expanded panel. Adapt controls to narrow screens, themes, keyboard focus, and Escape navigation.

  Prevent stopping or resuming a run from accidentally submitting the composer again.

### Patch Changes

- 7367a34: Animate newly sent human messages from their composer position into the conversation, blending a subtle elastic shape change into arrival. Keep text and attachments steady while the bubble gently compresses, stretches, and settles without jumping vertically.

  Support regular and group chats, preserve draft recovery on failure, and respect reduced-motion preferences. Cancel animations when leaving a conversation and avoid replaying them for history, queued follow-ups, or hidden floating transcripts.

  Keep human message bubbles sized to their content when replies reveal message actions and timestamps, preventing extra space after short messages.

- 9fd1b4d: Show read acknowledgements for group messages consumed by an Assistant runtime, separately from its thinking or execution status. Clarify delivery and queued follow-up labels without treating non-waking messages or human recipients as read.
- 8f5b0f6: Display image references as thumbnail previews in the composer and sent messages. Open the existing image viewer from a thumbnail while preserving removal, reference metadata, and readable fallbacks for unavailable images.
- 0dc389a: Add relative path navigation to workspace file trees and breadcrumb folders, resizable file sidebars, density-aware search fields, and image preview zoom, rotation and reset controls. Support cursor-centered wheel zoom and drag-to-pan for inspecting image details.
  - @xpert-ai/chatkit-types@0.16.0
  - @xpert-ai/chatkit-web-shared@0.16.0
  - @xpert-ai/a2ui-react@0.16.0

## 0.15.0

### Minor Changes

- 933836b: Show selected plugin command/subcommand shortcuts with descriptive labels on the ChatKit start screen, and keep them available through the slash palette after a conversation starts. Insert normal skill chips with editable slash arguments, preserve pinned skill references in messages, and avoid treating skill arguments as global commands. Upgrade the Xpert SDK dependency to ^0.14.0 for getResourceCommands.

### Patch Changes

- f8ca3ec: Show only the input prompt in external assistant human messages while preserving custom parameters in execution data.
- f8ca3ec: Make message code blocks follow the active light or dark theme, including syntax highlighting, surfaces, and copy controls.
- Updated dependencies [933836b]
  - @xpert-ai/chatkit-types@0.15.0
  - @xpert-ai/chatkit-web-shared@0.15.0
  - @xpert-ai/a2ui-react@0.15.0

## 0.14.3

### Patch Changes

- db7ebda: Restore existing conversation resources through the selection-purpose catalog while keeping it separate from plugin candidate menus and search caches. Assistant-role packages remain removable in existing conversations without being offered as new additions.

  Requires an Xpert API that accepts purpose=selection on resource catalog requests.

- 116f15e: Show Assistant template components as sub-agents in plugin information and details, with one add/remove action for the whole package. Preserve existing connector authorization and resource selection behavior.

  Upgrade @xpert-ai/xpert-sdk to ^0.13.2 for assistant_template catalog components and their display metadata. Requires the matching Xpert API.

- 97c6324: Let the composer dock inherit the surrounding chat surface instead of drawing an opaque background, preserving the active theme behind the input area.
- 9d23d0c: Let group owners load additional invitation candidates and retry failed pages without losing previously loaded results. Reset pagination when the search, group, member type, or active membership changes, and ignore stale responses after cancellation.

  Use the matching Xpert SDK candidate-pagination support and backend filtering for latest Agent versions and existing group members. Preserve group-owner controls and localize the load-more and retry actions in English and Chinese.
  - @xpert-ai/chatkit-types@0.14.3
  - @xpert-ai/chatkit-web-shared@0.14.3
  - @xpert-ai/a2ui-react@0.14.3

## 0.14.2

### Patch Changes

- 5e8de3d: Preserve pending project confirmation when restoring conversations instead of sending a no-project selection. Refresh the scope after the first confirmed project binding.
  - @xpert-ai/chatkit-types@0.14.2
  - @xpert-ai/chatkit-web-shared@0.14.2
  - @xpert-ai/a2ui-react@0.14.2

## 0.14.1

### Patch Changes

- fbf518d: Scale the message history search field height, padding, and search icon with the active density, including live theme changes while the dialog is open.
- fec3dac: Keep reasoning collapsed by default during streaming and allow expansion or collapse only through user interaction. Show the existing tool-call shimmer on the active reasoning label and preserve the user's expanded state as streaming progresses or ends.
- 4dfc1fc: Show authorized saved results when MCP App sessions expire and support explicit interaction recovery. Isolate responses from replaced sessions and use the published SDK history APIs.
- 78e65fe: Use subtle theme-aware accent backgrounds for hover and selection states when a custom brand color is configured, including portaled menus.
- 246415c: Keep available-view menu items evenly inset whether or not the list overflows, and prevent hover from changing the reserved scrollbar width.
- 59b9b6d: Stop showing thinking indicators when an assistant message completes, even while the transport reconciles history. Remove delayed loading indicators that could briefly reappear after a reply ends, while preserving activity feedback for new and ongoing replies.
- 846fe53: Restore plugin view selections and tab parameters after reload and browser navigation. Scope saved navigation to the project and, for conversation-scoped views, the conversation; normalize optional history fields and clear automatic restoration when a view or panel is explicitly closed.
- 36654ee: Upgrade @xpert-ai/xpert-sdk to 0.12.0.
  - @xpert-ai/chatkit-types@0.14.1
  - @xpert-ai/chatkit-web-shared@0.14.1
  - @xpert-ai/a2ui-react@0.14.1

## 0.14.0

### Minor Changes

- 9b6a6d2: Manage group Projects through the existing Composer Project menu: create or select a Project, confirm participating Assistants, and add members through the same entry. Preserve retry identity, current permissions, theme settings, and focus when opening or closing confirmation.

  Upgrade `@xpert-ai/xpert-sdk` to `^0.11.0` for the published group Project APIs. Localize participation labels and hints in English and Chinese, and show persisted Assistant failures in group messages and execution records.

### Patch Changes

- @xpert-ai/chatkit-types@0.14.0
- @xpert-ai/chatkit-web-shared@0.14.0
- @xpert-ai/a2ui-react@0.14.0

## 0.13.1

### Patch Changes

- 172613b: Create ordinary Projects inside ChatKit through the scoped SDK, with pending and error states and cancellation when the Assistant context changes. The built-in flow no longer requires Desktop or Cloud to handle a project.create effect. Entity-backed project creation retains its governed application entry.

  Upgrade @xpert-ai/xpert-sdk to ^0.10.0 for the published ProjectsClient.create API.

- 3bf75d2: Open presented file artifacts in Workbench before falling back to the host. Preserve the delivered version for preview and download, and offer a separate authorized workspace editor with existing draft and conflict protection. Add read-only Office previews alongside Markdown, images, PDF, and text.

  Use Tiptap for Markdown editing and read-only display. Open writable Markdown deliveries directly in their workspace editor, require explicit server file capabilities, and recheck write permission before saving.

  Update `@xpert-ai/xpert-sdk` to `^0.9.2` and use its workspace file capabilities contract. Missing server capabilities continue to mean read-only access.

- ae06dbe: Keep Workbench panels and browser tabs mounted when creating or clearing a conversation. Finish initial layout restoration after the panel opens, preserve workspace view navigation, and revalidate conversation access without rebuilding the panel or flashing loading indicators in an existing new tab. Initial discovery and manual refresh retain loading feedback. Clear conversation-bound previews and queries when their scope changes.
  - @xpert-ai/chatkit-types@0.13.1
  - @xpert-ai/chatkit-web-shared@0.13.1
  - @xpert-ai/a2ui-react@0.13.1

## 0.13.0

### Minor Changes

- fe79435: Extend the existing Chat, Header, Composer, and Workbench for shared group conversations, member invitations, authored message groups, and Assistant execution records. Reuse ChatKit credentials and preserve the hosted iframe during navigation. Use the published Xpert SDK 0.9.0 for group APIs.

### Patch Changes

- 01aba84: Upgrade to the published @xpert-ai/xpert-sdk 0.8.2 release to read authorized Workbench file previews and downloads without third-party cookies. This fixes document previews in Desktop and cross-site embeddings while preserving Remote View isolation and file grant checks. Requires the platform's authenticated runtime file-content endpoint.
- 806699c: Define public options for shared group conversations and host session identity. Preserve existing surface colors without Hex conversion and align neutral surface variables and input derivation with the host. Hosts and ChatKit UI must use matching group-enabled versions.
- 9c5c919: Handle application project creation inside ChatKit's Workbench. Resolve the creation entry through the SDK and open it in a fresh conversation/project scope instead of delegating a project.create-entry effect to the embedding host. Show failures inline and discard stale or duplicate requests.

  Keep the current Assistant profile outside the project-specific chat lifecycle so creating or switching projects does not clear its name, avatar, or published presentation settings or refetch the profile merely because Chat remounts.

- Updated dependencies [806699c]
  - @xpert-ai/chatkit-types@0.13.0
  - @xpert-ai/chatkit-web-shared@0.13.0
  - @xpert-ai/a2ui-react@0.13.0

## 0.12.2

### Patch Changes

- 91035b1: Carry the shell's transient user activation snapshot through the Workbench host command bridge, independently of plugin payloads. Keep command policy and payload validation with host implementations, and discard forwarded results when the originating Workbench context has changed.
- 3ff3731: Restore an explicitly requested View query after conversation navigation with preserveView enabled, once the destination scope confirms that the View is available. Preserve existing queries when no query is supplied within the same scope, while retaining the normal query reset across scopes.
- 39f1ff6: Fix Workbench terminal crashes during rapid tab changes and React StrictMode
  cleanup by upgrading xterm and ignoring callbacks from disposed sessions. Keep
  terminal connections and output when switching languages, and avoid focusing
  hidden terminals.

  Show localized guidance when the server requires the Computer desktop terminal
  or reports an unsupported or disabled sandbox. Disable the terminal launcher for
  that Workbench context while preserving reconnect for transient failures. Isolate
  native view loading failures so other tabs remain usable, with a localized reload
  action and documented development recovery steps.

- Updated dependencies [91035b1]
  - @xpert-ai/chatkit-types@0.12.2
  - @xpert-ai/chatkit-web-shared@0.12.2
  - @xpert-ai/a2ui-react@0.12.2

## 0.12.1

### Patch Changes

- 7cce5b3: Keep resource image and file preview tabs selected when Workbench views refresh.
  - @xpert-ai/chatkit-types@0.12.1
  - @xpert-ai/chatkit-web-shared@0.12.1
  - @xpert-ai/a2ui-react@0.12.1

## 0.12.0

### Minor Changes

- 3d8d526: Add the public `focusMessage` control for authorized exact-thread message navigation. ChatKit loads missing history, scrolls and highlights the target, and acknowledges success or a specific failure. Workbench navigation accepts message anchors and preserves its source view without sending messages or cancelling runs. Parent message handlers cleanly reject stale, unavailable and failed targets; old navigation payloads remain supported.

### Patch Changes

- acf5e17: Wait for scope-bound credentials before loading Assistant projects, tool continuations, and conversation resources. Share host initialization with refresh, cancel obsolete requests without retry warnings, and keep embedded thread navigation in memory to avoid repeated long-URL updates.
- 868b473: Keep the character header within the available chat width when resizing the window. Constrain the shared grid column and allow its children to shrink so long hidden conversation titles do not clip the header actions.
- f1ea28d: Resume the most recently updated conversation when selecting a project, while preserving explicit new-chat actions and preventing stale navigation responses. Keep loaded message-history results visible when reopening the dialog and remove duplicate conversation-list loading.
- c27ab91: Display committed resource cards from all plugin namespaces during streaming, using a common Open action and a single card surface. Apply live card updates without project-task-specific rendering branches.

  Render file delivery and file change cards without an extra message bubble, while preserving their saved-version and review actions.

- Updated dependencies [3d8d526]
  - @xpert-ai/chatkit-types@0.12.0
  - @xpert-ai/chatkit-web-shared@0.12.0
  - @xpert-ai/a2ui-react@0.12.0

## 0.11.2

### Patch Changes

- 2f71ed6: Use the published `@xpert-ai/xpert-sdk` 0.8.0 release for authenticated workspace
  file reads and snapshot-free pause requests. Remove the temporary SDK patch and
  its dependency configuration. Keep file previews and downloads working in
  isolated Workbench views through the trusted host's SDK transport.
  - @xpert-ai/chatkit-types@0.11.2
  - @xpert-ai/chatkit-web-shared@0.11.2
  - @xpert-ai/a2ui-react@0.11.2

## 0.11.1

### Patch Changes

- 41eb96a: Keep observing the selected conversation after an answer ends. Automatically
  join background runs, reconcile quickly completed answers, and update task
  resource cards without refreshing. Resume each run with its own cursor and
  preserve pause and conversation-switch boundaries.
  Refresh task cards independently while an asynchronous answer is still streaming.

  Upgrade to the published `@xpert-ai/xpert-sdk` 0.7.0 release for the thread activity
  API and remove the temporary SDK 0.6.0 patch.
  - @xpert-ai/chatkit-types@0.11.1
  - @xpert-ai/chatkit-web-shared@0.11.1
  - @xpert-ai/a2ui-react@0.11.1

## 0.11.0

### Minor Changes

- 6c68e83: Add an optional realtime voice host bridge, dialing in the assistant appearance
  dialog, persistent call controls above the dialog, and durable Call ended timeline
  receipts with duration. Float the panels inside the chat viewport and retain mute
  and hangup controls when the appearance dialog closes.
- af571d3: Use Pierre Diffs for the Workbench change review with syntax and word highlighting,
  virtualized split/unified layouts, expandable context, and full-file display. Add a
  compact toolbar, searchable file tree and keyboard file picker, per-file actions,
  read-only snapshot tabs, rendered HTML/Markdown previews, and git apply export.

### Patch Changes

- Updated dependencies [6c68e83]
  - @xpert-ai/chatkit-types@0.11.0
  - @xpert-ai/chatkit-web-shared@0.11.0
  - @xpert-ai/a2ui-react@0.11.0

## 0.10.0

### Minor Changes

- 2875454: Add configurable Assistant appearance types, character rendering, and support for
  extensible pet catalogs and v2 sprite atlases. Show the Assistant's published
  avatar and live activity above bubble conversations, with animated transitions to
  a non-modal details dialog that includes customization and computer shortcuts.
  Honor reduced motion and scale dialog spacing with the theme's font size and
  density.
- 2875454: Handle HTML artifact previews and file-change review inside ChatKit Workbench.
  Add isolated HTML previews with annotations, downloads, source inspection, and
  developer panels, plus file-change navigation and diffs. Route supported task
  summary resources to these native views through the Xpert SDK without requiring
  the host application to implement the preview or review flow.
- 2875454: Upgrade to the published `@xpert-ai/xpert-sdk` 0.6.0 release for Workbench files,
  terminals, artifact downloads, and remote-view context events. Remove the local
  SDK patch and supplementary dependency configuration. Make shell-command text
  follow the base font size, limit its inline preview to two lines with the full
  command available on hover or keyboard focus, and use a one-pixel Workbench
  divider.
- 2875454: Use bounded, theme-aware corners for Todo and pending follow-up panels. Keep tool
  image previews stable during streamed text updates and size thumbnails to fit
  their content. Stop automatically displaying ordinary tool image artifacts in
  transcripts and bubbles, while retaining the underlying artifacts and explicitly
  supported user-facing result renderers.

### Patch Changes

- cdfe147: Preserve mounted Assistant Workbench views when switching conversations or projects, revalidate access in the target context, and notify retained views through `view.context.changed`. Cancel obsolete requests and file-access sessions, and prevent late navigation results from affecting the new context. Reset chat state and the composer on project changes without recreating the Workbench views.
- 880deca: Preserve history callbacks and mounted views when client credentials first become
  available or rotate, while still resetting the session when credentials are
  cleared or the organization changes. Avoid redundant remote-view initialization
  after context validation, without suppressing theme or navigation updates. Run
  SDK routing tests with matching native Fetch and Blob implementations on Node 24.
- Updated dependencies [2875454]
  - @xpert-ai/chatkit-types@0.10.0
  - @xpert-ai/chatkit-web-shared@0.10.0
  - @xpert-ai/a2ui-react@0.10.0

## 0.9.0

### Minor Changes

- 8c4adb8: Add opt-in `messagePresentation.mode: 'bubbles'` across chat and Workbench transcripts. Render content blocks and interactive results as themed bubbles while hiding ordinary process output. Preserve source message actions, approval controls, interactive component state, and scroll position when changing presentation. The default transcript presentation is unchanged.

### Patch Changes

- 6b230fb: Add validated persisted Resource Card message parts and a reply-bottom card renderer with explicit Workbench navigation. Repeated resources update within one reply, remain independent across replies, and do not enter transcript/model text. Explicit task-card navigation supports selection restoration, history and refresh. The host command request carries the persisted card identity for authorization.

  Resource Cards appear together with file review receipts only after their Assistant reply stops streaming. Incoming cards remain in message state for completion, interruption and history recovery without mounting the card UI during output.

- 28dda2b: Show compact summaries instead of embedded image data URLs in legacy tool results,
  including JSON tree, raw, and copy views. Continue resolving immutable tool-output
  image attachments through the trusted host for thumbnails and full previews.
- 4051e5f: Add the generic `tool` image source to the shared immutable attachment contract,
  attachment parser, and localized source labels.
- Updated dependencies [6b230fb]
- Updated dependencies [8c4adb8]
- Updated dependencies [4051e5f]
  - @xpert-ai/chatkit-types@0.9.0
  - @xpert-ai/chatkit-web-shared@0.9.0
  - @xpert-ai/a2ui-react@0.9.0

## 0.8.0

### Minor Changes

- 2bea2b2: Support on-demand Workbench views opened through the view menu, navigation commands, or live Agent requests scoped to the active project and conversation. Allow closing and reopening these tabs while preserving automatic views and the existing Workbench slot. Upgrade xpert-sdk to 0.4.4 for the view-opening event contract and keep navigation events out of the transcript.

### Patch Changes

- dec1b39: Keep default available skills out of the composer unless explicitly selected or recommended by the active prompt. Preserve selected capabilities in submissions and remove redundant non-editable attributes from capability labels so the composer remains editable.
- ce2d858: Preserve separate assistant messages within the same execution, and route streamed text, components, and replayed updates to the correct message. Keep existing pause and resume behavior compatible.

  Hide empty agent errors and let an explicit null clear a previous error while preserving real failures.

- 119a60b: Open execution records requested by Workbench views inside the current ChatKit conversation before asking the host to navigate. Preserve the composer and active thread, load older records through SDK pagination, and allow closed execution panels to reopen. Return unavailable or stale-scope errors without a redundant host navigation, while retaining compatibility with existing conversation navigation commands.
- b9bcec6: Simplify MCP App headers by hiding the resource URI and MCP App badge. Set the embedded HTML root font size to 14px and provide standard MCP Apps theme variables.
- d7b8c7e: Preserve active MCP App forms and RPC sessions when message streaming recreates unchanged component data.
- b7a935a: Support tool-after interrupt continuation from MCP Apps and a Continue panel for tools without an App. Preserve image, audio, and file attachments during resume, and acknowledge continuation only after the server accepts the run. Server run acceptance requires a Content-Location response header exposed through CORS.
  - @xpert-ai/chatkit-types@0.8.0
  - @xpert-ai/chatkit-web-shared@0.8.0
  - @xpert-ai/a2ui-react@0.8.0

## 0.7.0

### Minor Changes

- 2fc0cd2: Add optional inline HITL approval cards anchored to the relevant Assistant tool
  call. Expose generic host decision and settings callbacks through ChatKit options
  and the Web Component bridge. Host-backed requests require acknowledgement before
  resuming, with expiry, duplicate-submission and stale-thread protections. Preserve
  the existing review panel for complex decisions and keep resource authorization
  and native execution in the host.
- 1159f04: Add opt-in `header.windowDrag` for Electron hosts. Chat and Workbench header whitespace supports native dragging and the OS title-bar double-click action. Interactive controls are excluded, and menus/dialogs suspend native hit regions.
- eb210a6: Align all ChatKit workspace packages on a shared release version. Start from the
  0.6.3 baseline and release 0.7.0 together, including framework adapters, widgets,
  host automation, browser tooling, and Office/WPS add-ins. Keep future releases
  synchronized through a fixed Changesets group; private packages remain private.

### Patch Changes

- 9523288: Show all conversations for the current Assistant by default, with explicit filters for the current project and conversations without a project. Ignore stale history search responses after changing scope. Emit thread load lifecycle events so the host can synchronize the URL and project after a successful history load, without reporting failed or superseded loads as complete.
- 02959f7: Distinguish automatic project creation, no project, and an existing project in composer options, project change events, and chat requests. Respect explicit selections across rerenders and keep the bound conversation project visible and locked. Restore the saved project for historical conversations and synchronize project names and file browsing after automatic creation without interrupting an active run or clearing the draft.
- 00d275d: Replace the Workbench view-tab scrollbar with overflow-aware left/right buttons supporting press-and-hold scrolling. Preserve trackpad scrolling, keyboard activation, and visibility of newly selected tabs.
- f7b00e6: Upgrade the Xpert SDK dependency to 0.4.3, including explicit project selection types and sandbox runtime requests through the AI API.
- Updated dependencies [02959f7]
- Updated dependencies [2fc0cd2]
- Updated dependencies [1159f04]
- Updated dependencies [eb210a6]
  - @xpert-ai/chatkit-types@0.7.0
  - @xpert-ai/chatkit-web-shared@0.7.0
  - @xpert-ai/a2ui-react@0.7.0

## 0.6.3

### Patch Changes

- 614b5c0: Separate delivered files from workspace file changes using typed file-activity receipts and versioned artifact references. Display delivery cards, file-type icons, and file-change summaries with review actions while keeping internal activity out of tool-call lists. Apply theme radius and density settings to the related surfaces, and use the published Xpert SDK 0.4.2 for file-change statistics.
- Updated dependencies [614b5c0]
  - @xpert-ai/chatkit-types@0.6.3

## 0.6.2

### Patch Changes

- 0cffd76: Add typed conversation references and inline @ title search. Persist thread locators for an Xpert built-in read_thread middleware, with atomic composer chips and submission recovery. Upgrade the Xpert SDK dependency to ^0.4.1 for cancellation on conversations.search. Requires the companion Xpert backend.
- fdc0a44: Persist skill load observations and display the skills used by each assistant
  message in an accessible footer popover, including skill origins.
- Updated dependencies [0cffd76]
- Updated dependencies [fdc0a44]
  - @xpert-ai/chatkit-types@0.6.2

## 0.6.1

### Patch Changes

- 8ee52f7: Add a direct Branch in new chat action and tooltips for message action buttons to completed assistant messages that advertise a sealed server checkpoint. Requires Xpert SDK 0.4.0 and the conversation branching backend migration. Preserve source drafts on failure, deduplicate retries, and ignore responses after navigation. Historical app results are displayed without reconnecting to source executions.
- 56407c3: Add opt-in `messagePresentation.collapseProcess` to group assistant progress and tool history above the final reply, preserving interactive content and original message identities.
- 191610f: Place tool-group disclosure arrows next to their summaries and show them on hover, keyboard focus, or while expanded.
- 8ee52f7: Render copied main-assistant replies as normal messages after branching, while preserving child-agent and external-assistant groups.
- bea041a: Allow renaming the conversation title inline in the chat header without changing its height, with keyboard controls, save feedback, and synchronized history titles.
- ee6fc28: Show persisted root execution duration in process disclosures and localized updatedAt timestamps beneath assistant and human messages on message hover or focus. Keep the latest assistant reply's action buttons visible. Preserve server timestamps across streaming and history hydration, including root timing in branched history snapshots.

  Include a localized relative day for recent past messages and a calendar date for older messages, while keeping today's timestamps compact.

- 539ab69: Display a theme-aware message skeleton while thread history loads, with an accessible loading status and reduced-motion support.
- 8df6fa6: Upgrade the Xpert SDK dependency to the published 0.4.0 release with conversation branching and root execution summaries.
- Updated dependencies [8ee52f7]
- Updated dependencies [56407c3]
- Updated dependencies [ee6fc28]
  - @xpert-ai/chatkit-types@0.6.1

## 0.6.0

### Minor Changes

- 54f4adf: Resolve Agent Plugin dependencies through workspace-owned Connector settings and cancellable readiness polling. Only workspace administrators configure or reconnect services; chat users select capabilities through their Assistant access. Legacy personal credentials are never reused as shared credentials. Keep credential-only Connectors out of the standalone middleware selector. Requires the SDK release with typed resource authorization and browser callback credentials.
- 54f4adf: Add opt-in composer.resources with plugin, middleware and published expert selection, revisioned conversation persistence, workspace connections and searchable responsive resource details. Requires @xpert-ai/xpert-sdk ^0.3.0 for runtime resource methods.
- 54f4adf: Unify executable Connector capabilities and Agent Plugins under Connect plugins, retaining separate binding identities and conversation persistence. Cache catalogs by client, Assistant and project; use workspace management links and readiness without individual OAuth. Keep the legacy Connector picker for hosts without runtime resources enabled.

### Patch Changes

- 54f4adf: Read workspace connection readiness through the Assistant-scoped SDK runtime API so ChatKit session credentials work without access to administrator OAuth endpoints.
- b0515d3: fix: append the AI response after newer messages instead of reusing a stale empty placeholder left by a failed run
- 54f4adf: Keep conversation resource selections through first-message creation and failed-send rollback. Persist the initial selection before starting execution and send its committed revision in both input and injected state. Coordinate resource info cards with one active card and cancellable hover/focus timers.
- 54f4adf: Support I18nObject resource descriptions in information cards, details, and cached resource search. Render translations using the current locale and shared fallback rules, including legacy expert descriptions stored as JSON strings. Keep ordinary descriptions as plain text.
- 54f4adf: Use the published Xpert SDK 0.3.0. Block resource edits after failed conversation reads until a successful retry restores the server revision. Resolve selected resource versions independently of catalog search and pagination, revalidate older selections without upgrading them, and distinguish checking, temporary failures and unavailable resources. Invalidate availability caches when returning from workspace management.
- 54f4adf: Add composer.resources.onConnect to open workspace Connector configuration directly in the host. Forward Assistant and binding identities through the iframe bridge, show the action only with workspace configuration permission, and verify connection readiness before adding capabilities. Credentials and OAuth remain in the host; cancellation leaves the selection unchanged.
- Updated dependencies [54f4adf]
- Updated dependencies [54f4adf]
- Updated dependencies [54f4adf]
- Updated dependencies [54f4adf]
  - @xpert-ai/chatkit-types@0.6.0
  - @xpert-ai/chatkit-web-shared@0.4.5

## 0.5.17

### Patch Changes

- ba90709: external assistant
- Updated dependencies [ba90709]
  - @xpert-ai/chatkit-types@0.5.10

## 0.5.16

### Patch Changes

- ea57948: Add durable pause and resume for live agent runs, and let users edit a sent question to fork a new working branch. Upgrade `@xpert-ai/xpert-sdk` to `^0.2.1` for thread copy, pause snapshots, and run control.

  Show a pause control once a run id exists, freeze the paused transcript from the server snapshot, and keep completed tool cards from looking like they are still running. Resume continues the same execution instead of stopping the stream.

  Replace a human message in place, copy the thread before that message, and submit the edited text on the new branch. Unlock pause as soon as generation starts after the fork so the new run can be paused like a normal send. Ignore finished history execution ids on idle threads so the pause control does not target a stale run.

## 0.5.15

### Patch Changes

- 493fe09: Filter and paginate Projects by application/type, use Assistant-declared defaults, and route entity Project creation to the application's workflow. Upgrade `@xpert-ai/xpert-sdk` to `^0.2.0` and use its released project type APIs, removing the temporary SDK patch.

  Group the selector by stable application/type keys with one clickable heading per type. Append pages of 20 without repeating headings, retain loaded choices on retry, and offer a recently updated view using the server's deterministic ordering.

  Remove folder icons from Project rows and clear active type filters through the filter icon. Preserve the mounted list and its viewport during filtering, empty results and view changes to prevent the popover from flashing or collapsing.

## 0.5.14

### Patch Changes

- 186c432: Preserve the last valid context usage after failed calls with Xpert SDK 0.1.1, keep attachment cards next to the composer, and route pasted non-image files through the existing attachment upload queue.

## 0.5.13

### Patch Changes

- 5e73eed: Add compact starter-question lists below the composer with send and edit actions, visible only before the conversation starts. Keep slash-command suggestions adjacent to the input.
- 777b907: Add a searchable file selector beside the composer project selector. Reference files from the selected project or assistant workspace without changing the message draft, with keyboard selection and project scope changes supported.
- 82c581d: Submit approve or reject immediately for a single human-review action restricted to those decisions. Preserve the existing review flow for multiple actions and editable or response decisions.
- ed12227: Add typed prompt scenarios. Insert editable prompt drafts, replace scenario arguments while preserving body edits, and keep selected skill and agent chips aligned with submitted capabilities. Render agent selections with compact muted labels and truncated long names.
- 2afd6d5: Render reasoning inline with answers in chronological order, group adjacent reasoning blocks, and replace the reasoning and answer tabs with collapsible sections. Expand active reasoning and collapse it when that phase ends; show thinking status while waiting for the first output.
- 38025dc: Add optional validated approval display metadata with localized titles, summaries, text, code and table sections. Render plugin-provided content generically and collapse raw action arguments into technical details. Preserve legacy reviews and approval decisions without domain-specific tool checks.
- 1875094: Track history loading separately from the selected thread, support retrying failed loads, and distinguish empty existing conversations from the new-task screen. Ignore stale history and stream results after thread switches, refresh hosted credentials when needed, and acknowledge host thread-loading commands after history is ready.
- Updated dependencies [5e73eed]
- Updated dependencies [ed12227]
- Updated dependencies [38025dc]
  - @xpert-ai/chatkit-types@0.5.9

## 0.5.12

### Patch Changes

- 055a70d: Preserve the effective model window in context usage events and use it for the context occupancy indicator. Continue using the assistant window for older events without model information.
- 914e916: Display failed context-compression attempts as failures instead of skipped work, and support detailed compression failure reasons from the server. Preserve the skipped label for successful no-op results.
- 16c8e04: Export the shared ContextCompressionReason type and reuse it in the context-compression renderer without changing reason codes or display behavior.
- Updated dependencies [055a70d]
- Updated dependencies [16c8e04]
  - @xpert-ai/chatkit-types@0.5.8

## 0.5.11

### Patch Changes

- 4276463: Deduplicate Task Summary sources with whitespace differences in their IDs, including pasted references and historical entries, while preserving pagination until all source rows are loaded.

## 0.5.10

### Patch Changes

- 0115b5f: Refine ChatKit composer controls and menus for constrained layouts:
  - Position the scroll-to-bottom control above the composer input.
  - Keep secondary composer menus in place with consistent spacing and scrollable capability lists.
  - Keep long project lists scrollable between fixed search and create controls.
  - Restore runtime sub-agent detail previews.

- d0b972b: Switch composer submenus in place on narrow ChatKit surfaces and expand them to the right when enough container space is available.

## 0.5.9

### Patch Changes

- e46af81: Improve ChatKit task continuity and presentation without changing public APIs:
  - Keep Task Summary content accurate by showing only real sub-agent executions and completed, openable outputs; excluding configured-but-unused capabilities from Sources; preserving historical Agent totals; and exposing complete Todo and Running lists with readable status, descriptions, errors, and full-text tooltips.
  - Reconcile the latest persisted assistant message when a response stream ends early, then refresh the historical Task Summary snapshot.
  - Make the composer shorter, constrain wide layouts, and provide consistent horizontal breathing room.
  - Keep dark-mode state and composer surface colors aligned with the active theme.

- 80f5fc6: Remove the powered-by footer and align the composer's bottom spacing with its horizontal inset.

## 0.5.8

### Patch Changes

- 0e9ad06: Allow hosts to disable Project creation independently from Project selection.
- Updated dependencies [0e9ad06]
  - @xpert-ai/chatkit-types@0.5.7

## 0.5.7

### Patch Changes

- 3a7225d: Add opt-in Xpert Project selection and conversation-level Connector binding selection. Project scope is locked after the first send, scoped resources reset when the Project changes, and public Project and Connector change events are available in every framework wrapper.
- Updated dependencies [3a7225d]
  - @xpert-ai/chatkit-types@0.5.6
  - @xpert-ai/chatkit-web-shared@0.4.4

## 0.5.6

### Patch Changes

- c3d57a3: Add hosted Assistant model discovery, provider avatars, model preference persistence, a compact composer picker, and model-aware send, queue, and retry behavior. Align the web-component source baseline with the already published 0.5.2 release before applying this patch changeset.
- Updated dependencies [c3d57a3]
  - @xpert-ai/chatkit-types@0.5.5

## 0.5.5

### Patch Changes

- a086772: side chat
- Updated dependencies [a086772]
  - @xpert-ai/chatkit-types@0.5.4

## 0.5.4

### Patch Changes

- 75c95ef: Render tagged MCP boolean Elicitation interrupts as required True or False fields instead of generic action-review arguments.
- Updated dependencies [75c95ef]
  - @xpert-ai/chatkit-types@0.5.3

## 0.5.3

### Patch Changes

- 2ca5cd6: Use the Xpert SDK for MCP App runtime requests and add isolated sandbox, approval, teardown, display mode, message, and download support.
- Updated dependencies [2ca5cd6]
  - @xpert-ai/chatkit-types@0.5.2

## 0.5.2

### Patch Changes

- d6a31c8: Add projectId
- f92b405: tool icon
- Updated dependencies [d6a31c8]
- Updated dependencies [f92b405]
  - @xpert-ai/chatkit-types@0.5.1

## 0.5.1

### Patch Changes

- 573d1bd: Authenticate iframe messages with a per-frame channel when embedded WebViews expose non-canonical window source proxies.
  Defer composer state synchronization until IME composition ends in embedded WebViews.
- Updated dependencies [573d1bd]
  - @xpert-ai/chatkit-web-shared@0.4.3

## 0.5.0

### Minor Changes

- cfae5c6: Add a secure Tool Output Attachment protocol for immutable model-viewed images,
  host-authorized short-lived preview resolution, inline tool-call galleries, and
  accessible full-image previews without persisting signed URLs or base64 data.

### Patch Changes

- Updated dependencies [cfae5c6]
  - @xpert-ai/chatkit-types@0.5.0
  - @xpert-ai/chatkit-web-shared@0.4.2

## 0.4.12

### Patch Changes

- 1137249: Bind new ChatKit threads to the active assistant before the first run.

## 0.4.11

### Patch Changes

- 4610ece: Add an opt-in Remote Views workbench with responsive split and drawer layouts,
  an isolated iframe protocol bridge, chat context and client-command integration,
  and the public `workbench` options.
- Updated dependencies [4610ece]
  - @xpert-ai/chatkit-types@0.4.7

## 0.4.10

### Patch Changes

- 505b4fb: ui

## 0.4.9

### Patch Changes

- 242cac0: Hide primary agent executions from agent activity.
- 7af926c: Remove inactive output and source action buttons from the task summary.
- 865ec8d: Stop running sub-agent indicators when a chat run is interrupted.
- 47b49d0: Deduplicate human message attachments already displayed as image references.

## 0.4.8

### Patch Changes

- 8d8b8b4: Add the opt-in task summary contribution protocol, resource effects, history aggregation, and responsive six-section task summary interface.
- Updated dependencies [8d8b8b4]
  - @xpert-ai/chatkit-types@0.4.6
  - @xpert-ai/chatkit-web-shared@0.4.1

## 0.4.7

### Patch Changes

- 5bbdf4a: Place inserted runtime capability composer chips before prompt text when both are provided by setComposerValue.
- 21972b6: title of thread
- f20c001: pet avatar
- 5bbdf4a: Render runtime capability chips and selectors with capability metadata colors.

## 0.4.6

### Patch Changes

- d6b2e09: feat: set runtime capabilities
- Updated dependencies [d6b2e09]
  - @xpert-ai/chatkit-web-shared@0.4.0
  - @xpert-ai/chatkit-types@0.4.5

## 0.4.5

### Patch Changes

- 3830e6f: message navigation
- Updated dependencies [3830e6f]
  - @xpert-ai/chatkit-types@0.4.4

## 0.4.4

### Patch Changes

- 79dcf6b: knowledge citation

## 0.4.3

### Patch Changes

- 8a8b98d: maxWidth of layout
- Updated dependencies [8a8b98d]
  - @xpert-ai/chatkit-types@0.4.2

## 0.4.2

### Patch Changes

- c384e60: mcp app instance token

## 0.4.1

### Patch Changes

- 9fe05aa: support mcp tool result
- Updated dependencies [9fe05aa]
  - @xpert-ai/chatkit-types@0.4.1

## 0.4.0

### Minor Changes

- 2c299ff: mcp apps

### Patch Changes

- e27c2a6: Defer context usage loading until the ChatKit client secret is available.
- Updated dependencies [2c299ff]
  - @xpert-ai/chatkit-types@0.4.0
  - @xpert-ai/chatkit-web-shared@0.3.4

## 0.3.21

### Patch Changes

- 10a5127: edit prompts suggestions

## 0.3.20

### Patch Changes

- ac09330: Preserve thread goal specs in parsed goal payloads.
- Updated dependencies [ac09330]
  - @xpert-ai/chatkit-types@0.3.13

## 0.3.19

### Patch Changes

- 0e70773: Fix persisted agent run status and duration rendering in ChatKit history.

## 0.3.18

### Patch Changes

- 95125c0: filter thread usage in sub flow

## 0.3.17

### Patch Changes

- de48fec: Queue busy-run follow-ups by default, let guided follow-ups take priority over queued items, and send queued follow-ups one at a time instead of merging items that target the same execution.

## 0.3.16

### Patch Changes

- 46c1eb6: Gate the goal composer switch by selected runtime plugins and allow client actions to carry runtime capability metadata.
- Updated dependencies [46c1eb6]
  - @xpert-ai/chatkit-types@0.3.12

## 0.3.15

### Patch Changes

- ca6b238: Handle invalid widget surfaces without crashing message rendering.

## 0.3.14

### Patch Changes

- 489a372: middleware chat event

## 0.3.13

### Patch Changes

- 4eb160f: add conversation goal controls and thread goal event types
- 619739d: paging messages & goal
- Updated dependencies [4eb160f]
- Updated dependencies [619739d]
  - @xpert-ai/chatkit-types@0.3.11

## 0.3.12

### Patch Changes

- a369072: new composer attachments
- Updated dependencies [a369072]
  - @xpert-ai/chatkit-types@0.3.10

## 0.3.11

### Patch Changes

- 991df74: Support flat A2UI widget messages while preserving legacy pre-resolved surface rendering.
- Updated dependencies [991df74]
  - @xpert-ai/chatkit-types@0.3.9

## 0.3.10

### Patch Changes

- 21d6bd5: pet overlay loading & theme

## 0.3.9

### Patch Changes

- 4f3255c: slash command label i18n
- Updated dependencies [4f3255c]
  - @xpert-ai/chatkit-types@0.3.8

## 0.3.8

### Patch Changes

- 9423ff7: compress slash command
- Updated dependencies [9423ff7]
  - @xpert-ai/chatkit-types@0.3.7

## 0.3.7

### Patch Changes

- 5855944: minimize to pet
- 49bb2ca: shell tool call component

## 0.3.6

### Patch Changes

- 4703a08: knowledge component

## 0.3.5

### Patch Changes

- 3ac697b: sub-agent component group
- Updated dependencies [3ac697b]
  - @xpert-ai/chatkit-types@0.3.6

## 0.3.4

### Patch Changes

- e2f3141: browser automation tools
- Updated dependencies [e2f3141]
  - @xpert-ai/chatkit-web-shared@0.3.3
  - @xpert-ai/chatkit-types@0.3.5

## 0.3.3

### Patch Changes

- 639ef79: browser automation extension
- Updated dependencies [639ef79]
  - @xpert-ai/chatkit-types@0.3.4

## 0.3.2

### Patch Changes

- browser automation extension
- Updated dependencies
  - @xpert-ai/chatkit-web-shared@0.3.2
  - @xpert-ai/chatkit-types@0.3.3

## 0.3.1

### Patch Changes

- 7f60e3c: pet & browser extension & host automation
- Updated dependencies [7f60e3c]
  - @xpert-ai/chatkit-web-shared@0.3.1
  - @xpert-ai/chatkit-types@0.3.2

## 0.2.5

### Patch Changes

- 8bf0360: Show active sandbox services above the composer and refresh them from runtime tool messages.

## 0.2.4

### Patch Changes

- 5c0cab1: sub-agents selection
- 96aac52: Add ChatKit runtime sub-agent selection.
- Updated dependencies [5c0cab1]
- Updated dependencies [96aac52]
  - @xpert-ai/chatkit-types@0.2.3

## 0.2.3

### Patch Changes

- 361c358: skills & middlewares selection
- 16e8f37: Load runtime capabilities and delete uploaded files through the Xpert SDK client.
- Updated dependencies [361c358]
  - @xpert-ai/chatkit-types@0.2.2

## 0.2.2

### Patch Changes

- 811dddc: web component import
- Updated dependencies [811dddc]
  - @xpert-ai/chatkit-web-shared@0.1.1

## 0.2.1

### Patch Changes

- 17eaff4: plan mode's plan card
- Updated dependencies [17eaff4]
  - @xpert-ai/chatkit-types@0.2.1

## 0.2.0

### Minor Changes

- e598ceb: plan mode

### Patch Changes

- Updated dependencies [e598ceb]
  - @xpert-ai/chatkit-types@0.2.0

## 0.1.2

### Patch Changes

- e6571b2: todos

## 0.1.1

### Patch Changes

- cf1a173: refenerces
- Updated dependencies [cf1a173]
  - @xpert-ai/chatkit-types@0.1.1

## 0.1.0

### Minor Changes

- 10c8af9: Minor release v0.1

### Patch Changes

- Updated dependencies [10c8af9]
  - @xpert-ai/chatkit-web-shared@0.1.0
  - @xpert-ai/chatkit-types@0.1.0
  - @xpert-ai/a2ui-react@0.1.0

## 0.0.20

### Patch Changes

- 6ac204e: org id and secret
- Updated dependencies [6ac204e]
  - @xpert-ai/chatkit-types@0.0.17

## 0.0.19

### Patch Changes

- 7d74063: secret and organization id
- beb9ac4: avatar
- Updated dependencies [7d74063]
  - @xpert-ai/chatkit-types@0.0.16

## 0.0.18

### Patch Changes

- fb7f719: Move env to context param
- Updated dependencies [fb7f719]
  - @xpert-ai/chatkit-types@0.0.15

## 0.0.17

### Patch Changes

- a11dc53: chatkit request options
- Updated dependencies [a11dc53]
  - @xpert-ai/chatkit-types@0.0.14

## 0.0.16

### Patch Changes

- c93a4b4: thread context usage
- Updated dependencies [c93a4b4]
  - @xpert-ai/chatkit-types@0.0.13

## 0.0.15

### Patch Changes

- ca92d3a: Streaming bash

## 0.0.14

### Patch Changes

- e4b85bc: Streaming bash

## 0.0.13

### Patch Changes

- 8de7100: streaming bash

## 0.0.12

### Patch Changes

- fa82b94: streaming bash
