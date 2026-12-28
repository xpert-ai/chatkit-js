# @xpert-ai/chatkit-types

## 0.35.1

### Patch Changes

- f217c99: Add safe, widget-scoped `widget.css` support for MessageWidget components, including hover and focus-within rendering.

## 0.35.0

### Minor Changes

- 596a0f8: Support starters that open a permitted Workbench view by `viewKey`, with manifest-based availability checks and dedicated view affordances. Keep branch reads from racing the initial thread loading state.

## 0.34.0

### Minor Changes

- ebdeb00: Support URL starters that open the Workbench browser. Keep subagent transcripts,
  avatars and tab selection current while a conversation is running.

## 0.33.1

### Patch Changes

- a0cc3af: Return the pending tool call ID with plan decisions so the server can match each reply to its request. ChatKit now accepts versioned clarification questions and forms for user input and no longer infers plan approval from legacy questions.

## 0.33.0

### Minor Changes

- 41cfa01: Add `agent_call` to the ChatKit message types. Show sub-agent and external expert calls at their original position in the parent timeline. Use `@xpert-ai/xpert-sdk` 0.36.0 to display each transcript in Workbench and refresh the activity list as runs progress.
- ed5eac4: Support optional resource card groups in personal and group chats. Cards with a shared namespace and group key in one message can collapse together. Cards without a valid group stay independently visible.
- 3b1ff86: Support optional scoped CSS for resource card shells, field lists and read-only A2UI content. Invalid styles fall back to the host theme without changing card actions.

## 0.32.0

### Minor Changes

- 60b451e: Expose validated, localized resource card actions and revisions. Use the dedicated server gateway for refresh, quote, review and confirmation. Keep workbench navigation separate and reject arbitrary A2UI actions, injected inputs and mismatched receipts.

## 0.31.0

### Minor Changes

- b063d93: Support versioned ordinary clarification questions with suggested options and multiline free answers. Render question bodies as Markdown, submit suggested options directly on activation, keep free answers explicitly submitted, and preserve Plan Mode and structured forms.

  Use shared input groups, buttons and keycap badges with theme-driven density and radius in ordinary question cards.

  Balance spacious density padding and gaps with text line height, and increase the shared pill preset radius for controls and panels.

## 0.30.0

### Minor Changes

- 45aae74: Hide validated legacy skill-only metadata cards while retaining skill provenance and normal read activity. Leave existing component categories and native result rendering unchanged.
- 5528297: Add explicitly declared image-viewing activities and immutable participant-visible image previews to tool timelines. Load thumbnails on expansion, keep parameters secondary, and use themed image dialogs with distinct call and image counts.
- bf26cfc: Add validated activity declarations, bounded input/output previews and immutable tool-detail references. Render deterministic activity groups, descriptive call summaries and lazy, themed full-content dialogs through the Xpert SDK while preserving legacy calls and result cards.

  Release with the SDK tool-detail API and matching Xpert server support. Undeclared historical calls retain a generic activity label.

## 0.28.0

### Minor Changes

- 014c1fc: Support multiple independent side chats per conversation, with a persistent chat list, restoration, renaming and quote routing. Upgrade the Workbench start page with customizable pinned actions and unified keyboard-accessible search across actions, chats, open tabs and recent history. Add optional per-user preference scope and explicit web-search URL configuration.

  Thread renaming requires the matching platform title-only thread update endpoint.

### Patch Changes

- aaca869: Unify the Workbench side-chat list, creation, status and rename controls in the task summary panel and remove the separate header button. Opening or creating a chat closes the summary popover and activates its Workbench tab; docked summaries remain available. Keep the New View entry and default to the unified summary for side-chat-enabled hosts unless explicitly disabled.

  Use compact summary rows with a persistent chat icon, trailing status indicator and collapse/reopen action. Highlight the whole row, keep rename in the context menu and F2 shortcut, and use the same adjacent-tab selection when collapsing from the summary or the tab strip. Collapsing retains the thread and draft; it does not archive the conversation.

## 0.24.1

### Patch Changes

- 3d9a081: Honor runtime-only presentation for background chat events and agent executions in the conversation transcript.

## 0.24.0

### Minor Changes

- da47ce6: Support direct server actions on message Widgets while preserving host callbacks for other actions.
- e7b5d2b: Submit declared A2UI actions to the originating Agent conversation while preserving server actions and host callbacks. Restore submitted field values and read-only state from conversation history, and display readable submission receipts in messages and navigation.

## 0.23.1

### Patch Changes

- b2cbce1: Expose the optional Workbench navigation requestId used by hosts to refocus an existing view at the same address. Cover returning from a native tab while preserving the view's maximized layout.

## 0.23.0

### Minor Changes

- 941768b: Show tool names and icons in child assistant runs and let users expand a call to inspect its published inputs, outputs and errors. Preserve explicit null values during streaming, provide a fallback tool icon, and remove the shadow from child assistant cards.

## 0.22.0

### Minor Changes

- 05200d7: Expose live MCP App tool declarations and route client-tool requests through authenticated view authorization and host approval. Add scoped browser draft recovery and separate owner consent for delegated analysis results, invalidating consent when the grant revision or credential/owner context changes.

## 0.21.0

### Minor Changes

- 0b4a728: Add optional passive Widget presentation metadata and render group results as aligned, themed cards with expandable details and viewer-local timestamps. Improve responsive A2UI metric typography while keeping source actions disabled in group snapshots.

## 0.20.3

### Patch Changes

- 3e450ce: Recover group sends that require a Project by preserving the draft, guiding project creation or selection using the primary Assistant's project capabilities, and resuming the original send after binding succeeds. Keep group projects independent by default, require explicit consent for reuse, and fix scrolling in the group member picker.

  Export the typed `GROUP_PROJECT_REQUIRED` error contract and update ChatKit UI to `@xpert-ai/xpert-sdk` 0.20.3 for published project type and reuse discovery support.

## 0.20.2

### Patch Changes

- 44fa4e4: In pet display mode the launcher starts visible by default. Passing `pet.enabled: false` or `pet: false` now collapses it to Show pet. Hosts can remember the user's choice by handling the launcher visibility event and updating `pet.enabled`.

## 0.20.1

### Patch Changes

- 338edd8: Make the chat header transparent with standalone new-chat and share actions, and keep the background within the responsive action toolbar.

  Hide the inline avatar, title, and status block by default; opt in with `header.identity.enabled`.

  Use consistent icon sizes across chat and Workbench toolbars, tighten View menu spacing and alignment, and explain why sharing is unavailable for project conversations.

- b5b77f9: Reuse authorized conversation metadata and the initial thread control snapshot across history, title, project and resource consumers. Reveal history before background run recovery completes, avoid rereading unchanged completed-run messages, and load auxiliary summaries and resource commands only when needed with scoped short-lived caches. Include lightweight conversation context in `thread.load.end`, with compatibility for older servers and hosts.

## 0.20.0

### Minor Changes

- f54d8f4: Add versioned mixed-field user input forms, typed answer validation, explicit cancellation and pending form recovery. Reserve non-blocking delivery contracts while rejecting that mode until the runtime supports human-message delivery.

## 0.19.1

### Patch Changes

- 9d0162d: Allow routed Workbench Views to request a maximized or split layout. Apply it only after the destination is authorized and pending editor saves succeed, and report manual layout changes through the existing navigation callback without remounting the View.

## 0.19.0

### Minor Changes

- fabff21: Move built-in pet images out of the UI distribution into the independently versioned optional @xpert-ai/chatkit-assets package. Add per-instance pet.assetsBaseUrl configuration for built-in pets, appearance sprites and host overlays. Deployments must copy the offline package's pets directory to /pets (the compatible default), or host it separately and configure pet.assetsBaseUrl. Existing custom sprite URLs remain unchanged.
- 663952a: Handle content editor discovery, document navigation, resource links, and content review inside ChatKit Workbench. Review supports proposals, comments, revision restoration, and external-file reconciliation through the Xpert SDK.

  Expose `prepareLeave()` through the web component and framework integrations so embedding applications can wait for pending editor saves before navigating or unmounting. Native and remote editors share leave protection, and remote editor tabs display the current document name and an unsaved-changes indicator.

  Remote views must declare their content commands. `workbench.content.*` and `assistant.content.review` are handled locally without falling through to embedder callbacks; use `workbench.content.resolve` followed by `workbench.navigation.open` instead of the removed `workbench.content.open` command. Configure `workbench.linkBaseUrl` for public resource links.

  Release prerequisite: publish and adopt an Xpert SDK version providing `Client.content` and required view-command declarations before releasing this change. The currently declared SDK 0.14.0 does not provide these APIs; local integration uses the unpublished SDK until the formal dependency is updated.

## 0.18.0

### Minor Changes

- 39d89af: Add host-controlled Workbench View navigation and an onNavigationChange bridge. Routed embedders can restore the selected Project, View and query after refresh or browser history navigation while keeping same-scope Remote Views mounted. Disable iframe-owned history when the embedder controls navigation, and accept completed host Project navigation only within the original Assistant and organization.

  Forward unsupported legacy View navigation to the authorized host when the host owns navigation. Remote iframe Views use ChatKit by default without adding plugin presentation settings.

## 0.17.0

## 0.16.2

### Patch Changes

- 386c37e: Preserve rejected send errors and restore drafts, refresh invalid model selections, and require an explicit available model before retrying. Clear disconnect errors only after verifying the acknowledged run succeeded; keep unconfirmed sends visible to avoid duplicate retries.

## 0.16.1

### Patch Changes

- 80df500: Add resource-based Workbench file commands with scoped SDK authorization and
  independent download grants. Reuse the shared file viewer for legacy inline file
  content and the resource-card file transport, preserving cancellation, grant
  expiry and browser navigation restrictions.

## 0.16.0

## 0.15.0

### Minor Changes

- 933836b: Show selected plugin command/subcommand shortcuts with descriptive labels on the ChatKit start screen, and keep them available through the slash palette after a conversation starts. Insert normal skill chips with editable slash arguments, preserve pinned skill references in messages, and avoid treating skill arguments as global commands. Upgrade the Xpert SDK dependency to ^0.14.0 for getResourceCommands.

## 0.14.3

## 0.14.2

## 0.14.1

## 0.14.0

## 0.13.1

## 0.13.0

### Minor Changes

- 806699c: Define public options for shared group conversations and host session identity. Preserve existing surface colors without Hex conversion and align neutral surface variables and input derivation with the host. Hosts and ChatKit UI must use matching group-enabled versions.

## 0.12.2

### Patch Changes

- 91035b1: Carry the shell's transient user activation snapshot through the Workbench host command bridge, independently of plugin payloads. Keep command policy and payload validation with host implementations, and discard forwarded results when the originating Workbench context has changed.

## 0.12.1

## 0.12.0

### Minor Changes

- 3d8d526: Add the public `focusMessage` control for authorized exact-thread message navigation. ChatKit loads missing history, scrolls and highlights the target, and acknowledges success or a specific failure. Workbench navigation accepts message anchors and preserves its source view without sending messages or cancelling runs. Parent message handlers cleanly reject stale, unavailable and failed targets; old navigation payloads remain supported.

## 0.11.2

## 0.11.1

## 0.11.0

### Minor Changes

- 6c68e83: Add an optional realtime voice host bridge, dialing in the assistant appearance
  dialog, persistent call controls above the dialog, and durable Call ended timeline
  receipts with duration. Float the panels inside the chat viewport and retain mute
  and hangup controls when the appearance dialog closes.

## 0.10.0

### Minor Changes

- 2875454: Add configurable Assistant appearance types, character rendering, and support for
  extensible pet catalogs and v2 sprite atlases. Show the Assistant's published
  avatar and live activity above bubble conversations, with animated transitions to
  a non-modal details dialog that includes customization and computer shortcuts.
  Honor reduced motion and scale dialog spacing with the theme's font size and
  density.

## 0.9.0

### Minor Changes

- 8c4adb8: Add opt-in `messagePresentation.mode: 'bubbles'` across chat and Workbench transcripts. Render content blocks and interactive results as themed bubbles while hiding ordinary process output. Preserve source message actions, approval controls, interactive component state, and scroll position when changing presentation. The default transcript presentation is unchanged.

### Patch Changes

- 6b230fb: Add validated persisted Resource Card message parts and a reply-bottom card renderer with explicit Workbench navigation. Repeated resources update within one reply, remain independent across replies, and do not enter transcript/model text. Explicit task-card navigation supports selection restoration, history and refresh. The host command request carries the persisted card identity for authorization.

  Resource Cards appear together with file review receipts only after their Assistant reply stops streaming. Incoming cards remain in message state for completion, interruption and history recovery without mounting the card UI during output.

- 4051e5f: Add the generic `tool` image source to the shared immutable attachment contract,
  attachment parser, and localized source labels.

## 0.8.0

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

- 02959f7: Distinguish automatic project creation, no project, and an existing project in composer options, project change events, and chat requests. Respect explicit selections across rerenders and keep the bound conversation project visible and locked. Restore the saved project for historical conversations and synchronize project names and file browsing after automatic creation without interrupting an active run or clearing the draft.

## 0.6.3

### Patch Changes

- 614b5c0: Separate delivered files from workspace file changes using typed file-activity receipts and versioned artifact references. Display delivery cards, file-type icons, and file-change summaries with review actions while keeping internal activity out of tool-call lists. Apply theme radius and density settings to the related surfaces, and use the published Xpert SDK 0.4.2 for file-change statistics.

## 0.6.2

### Patch Changes

- 0cffd76: Add typed conversation references and inline @ title search. Persist thread locators for an Xpert built-in read_thread middleware, with atomic composer chips and submission recovery. Upgrade the Xpert SDK dependency to ^0.4.1 for cancellation on conversations.search. Requires the companion Xpert backend.
- fdc0a44: Persist skill load observations and display the skills used by each assistant
  message in an accessible footer popover, including skill origins.

## 0.6.1

### Patch Changes

- 8ee52f7: Add a direct Branch in new chat action and tooltips for message action buttons to completed assistant messages that advertise a sealed server checkpoint. Requires Xpert SDK 0.4.0 and the conversation branching backend migration. Preserve source drafts on failure, deduplicate retries, and ignore responses after navigation. Historical app results are displayed without reconnecting to source executions.
- 56407c3: Add opt-in `messagePresentation.collapseProcess` to group assistant progress and tool history above the final reply, preserving interactive content and original message identities.
- ee6fc28: Show persisted root execution duration in process disclosures and localized updatedAt timestamps beneath assistant and human messages on message hover or focus. Keep the latest assistant reply's action buttons visible. Preserve server timestamps across streaming and history hydration, including root timing in branched history snapshots.

  Include a localized relative day for recent past messages and a calendar date for older messages, while keeping today's timestamps compact.

## 0.6.0

### Minor Changes

- 54f4adf: Add opt-in composer.resources with plugin, middleware and published expert selection, revisioned conversation persistence, workspace connections and searchable responsive resource details. Requires @xpert-ai/xpert-sdk ^0.3.0 for runtime resource methods.
- 54f4adf: Add composer.resources.onConnect to open workspace Connector configuration directly in the host. Forward Assistant and binding identities through the iframe bridge, show the action only with workspace configuration permission, and verify connection readiness before adding capabilities. Credentials and OAuth remain in the host; cancellation leaves the selection unchanged.

### Patch Changes

- 54f4adf: Mark `ChatKitOptions.composer.connectors` as deprecated in favor of unified resource selection through `composer.resources`. Runtime behavior is unchanged; the legacy option still controls native Connector capabilities until migration is complete.
- 54f4adf: Support I18nObject resource descriptions in information cards, details, and cached resource search. Render translations using the current locale and shared fallback rules, including legacy expert descriptions stored as JSON strings. Keep ordinary descriptions as plain text.

## 0.5.10

### Patch Changes

- ba90709: external assistant

## 0.5.9

### Patch Changes

- 5e73eed: Add compact starter-question lists below the composer with send and edit actions, visible only before the conversation starts. Keep slash-command suggestions adjacent to the input.
- ed12227: Add typed prompt scenarios. Insert editable prompt drafts, replace scenario arguments while preserving body edits, and keep selected skill and agent chips aligned with submitted capabilities. Render agent selections with compact muted labels and truncated long names.
- 38025dc: Add optional validated approval display metadata with localized titles, summaries, text, code and table sections. Render plugin-provided content generically and collapse raw action arguments into technical details. Preserve legacy reviews and approval decisions without domain-specific tool checks.

## 0.5.8

### Patch Changes

- 055a70d: Preserve the effective model window in context usage events and use it for the context occupancy indicator. Continue using the assistant window for older events without model information.
- 16c8e04: Export the shared ContextCompressionReason type and reuse it in the context-compression renderer without changing reason codes or display behavior.

## 0.5.7

### Patch Changes

- 0e9ad06: Allow hosts to disable Project creation independently from Project selection.

## 0.5.6

### Patch Changes

- 3a7225d: Add opt-in Xpert Project selection and conversation-level Connector binding selection. Project scope is locked after the first send, scoped resources reset when the Project changes, and public Project and Connector change events are available in every framework wrapper.

## 0.5.5

### Patch Changes

- c3d57a3: Add hosted Assistant model discovery, provider avatars, model preference persistence, a compact composer picker, and model-aware send, queue, and retry behavior. Align the web-component source baseline with the already published 0.5.2 release before applying this patch changeset.

## 0.5.4

### Patch Changes

- a086772: side chat

## 0.5.3

### Patch Changes

- 75c95ef: Render tagged MCP boolean Elicitation interrupts as required True or False fields instead of generic action-review arguments.

## 0.5.2

### Patch Changes

- 2ca5cd6: Use the Xpert SDK for MCP App runtime requests and add isolated sandbox, approval, teardown, display mode, message, and download support.

## 0.5.1

### Patch Changes

- d6a31c8: Add projectId
- f92b405: tool icon

## 0.5.0

### Minor Changes

- cfae5c6: Add a secure Tool Output Attachment protocol for immutable model-viewed images,
  host-authorized short-lived preview resolution, inline tool-call galleries, and
  accessible full-image previews without persisting signed URLs or base64 data.

## 0.4.7

### Patch Changes

- 4610ece: Add an opt-in Remote Views workbench with responsive split and drawer layouts,
  an isolated iframe protocol bridge, chat context and client-command integration,
  and the public `workbench` options.

## 0.4.6

### Patch Changes

- 8d8b8b4: Add the opt-in task summary contribution protocol, resource effects, history aggregation, and responsive six-section task summary interface.

## 0.4.5

### Patch Changes

- d6b2e09: feat: set runtime capabilities

## 0.4.4

### Patch Changes

- 3830e6f: message navigation

## 0.4.3

### Patch Changes

- eb343de: add file types

## 0.4.2

### Patch Changes

- 8a8b98d: maxWidth of layout

## 0.4.1

### Patch Changes

- 9fe05aa: support mcp tool result

## 0.4.0

### Minor Changes

- 2c299ff: mcp apps

## 0.3.13

### Patch Changes

- ac09330: Preserve thread goal specs in parsed goal payloads.

## 0.3.12

### Patch Changes

- 46c1eb6: Gate the goal composer switch by selected runtime plugins and allow client actions to carry runtime capability metadata.

## 0.3.11

### Patch Changes

- 4eb160f: add conversation goal controls and thread goal event types
- 619739d: paging messages & goal

## 0.3.10

### Patch Changes

- a369072: new composer attachments

## 0.3.9

### Patch Changes

- 991df74: Support flat A2UI widget messages while preserving legacy pre-resolved surface rendering.

## 0.3.8

### Patch Changes

- 4f3255c: slash command label i18n

## 0.3.7

### Patch Changes

- 9423ff7: compress slash command

## 0.3.6

### Patch Changes

- 3ac697b: sub-agent component group

## 0.3.5

### Patch Changes

- e2f3141: browser automation tools

## 0.3.4

### Patch Changes

- 639ef79: browser automation extension

## 0.3.3

### Patch Changes

- browser automation extension

## 0.3.2

### Patch Changes

- 7f60e3c: pet & browser extension & host automation

## 0.3.1

### Patch Changes

- ec68d2b: Expose runtime constants from a dedicated `./constants` subpath with ESM and CJS entry points.

## 0.2.3

### Patch Changes

- 5c0cab1: sub-agents selection
- 96aac52: Add ChatKit runtime sub-agent selection.

## 0.2.2

### Patch Changes

- 361c358: skills & middlewares selection

## 0.2.1

### Patch Changes

- 17eaff4: plan mode's plan card

## 0.2.0

### Minor Changes

- e598ceb: plan mode

## 0.1.1

### Patch Changes

- cf1a173: refenerces

## 0.1.0

### Minor Changes

- 10c8af9: Minor release v0.1

## 0.0.17

### Patch Changes

- 6ac204e: org id and secret

## 0.0.16

### Patch Changes

- 7d74063: secret and organization id

## 0.0.15

### Patch Changes

- fb7f719: Move env to context param

## 0.0.14

### Patch Changes

- a11dc53: chatkit request options

## 0.0.13

### Patch Changes

- c93a4b4: thread context usage
