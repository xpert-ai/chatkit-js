# @xpert-ai/chatkit-web-shared

## 0.35.0

### Patch Changes

- Updated dependencies [596a0f8]
  - @xpert-ai/chatkit-types@0.35.0

## 0.34.0

### Patch Changes

- Updated dependencies [ebdeb00]
  - @xpert-ai/chatkit-types@0.34.0

## 0.33.0

### Patch Changes

- Updated dependencies [41cfa01]
- Updated dependencies [ed5eac4]
- Updated dependencies [3b1ff86]
  - @xpert-ai/chatkit-types@0.33.0

## 0.32.0

### Patch Changes

- Updated dependencies [60b451e]
  - @xpert-ai/chatkit-types@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [b063d93]
  - @xpert-ai/chatkit-types@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [45aae74]
- Updated dependencies [5528297]
- Updated dependencies [bf26cfc]
  - @xpert-ai/chatkit-types@0.30.0

## 0.28.0

### Patch Changes

- Updated dependencies [014c1fc]
- Updated dependencies [aaca869]
  - @xpert-ai/chatkit-types@0.28.0

## 0.18.6

### Patch Changes

- Updated dependencies [da47ce6]
- Updated dependencies [e7b5d2b]
  - @xpert-ai/chatkit-types@0.24.0

## 0.18.5

### Patch Changes

- Updated dependencies [941768b]
  - @xpert-ai/chatkit-types@0.23.0

## 0.18.4

### Patch Changes

- Updated dependencies [05200d7]
  - @xpert-ai/chatkit-types@0.22.0

## 0.18.3

### Patch Changes

- Updated dependencies [0b4a728]
  - @xpert-ai/chatkit-types@0.21.0

## 0.18.2

### Patch Changes

- Updated dependencies [f54d8f4]
  - @xpert-ai/chatkit-types@0.20.0

## 0.18.1

### Patch Changes

- e7a75b6: Keep recovery reads retryable when an expired session cannot renew during a temporary network or service outage. Preserve HTTP status and Retry-After across the host frame boundary, share renewal attempts, and retain terminal handling for denied credentials.

## 0.18.0

### Minor Changes

- 663952a: Handle content editor discovery, document navigation, resource links, and content review inside ChatKit Workbench. Review supports proposals, comments, revision restoration, and external-file reconciliation through the Xpert SDK.

  Expose `prepareLeave()` through the web component and framework integrations so embedding applications can wait for pending editor saves before navigating or unmounting. Native and remote editors share leave protection, and remote editor tabs display the current document name and an unsaved-changes indicator.

  Remote views must declare their content commands. `workbench.content.*` and `assistant.content.review` are handled locally without falling through to embedder callbacks; use `workbench.content.resolve` followed by `workbench.navigation.open` instead of the removed `workbench.content.open` command. Configure `workbench.linkBaseUrl` for public resource links.

  Release prerequisite: publish and adopt an Xpert SDK version providing `Client.content` and required view-command declarations before releasing this change. The currently declared SDK 0.14.0 does not provide these APIs; local integration uses the unpublished SDK until the formal dependency is updated.

### Patch Changes

- Updated dependencies [fabff21]
- Updated dependencies [663952a]
  - @xpert-ai/chatkit-types@0.19.0

## 0.17.2

### Patch Changes

- Updated dependencies [39d89af]
  - @xpert-ai/chatkit-types@0.18.0

## 0.17.1

### Patch Changes

- d081f10: Fix blank ChatKit Workbench panels on non-loopback HTTP origins by centralizing browser UUID generation with a cryptographically secure UUID v4 fallback. Reuse the helper for previews, group conversations, messaging and browser automation, and fail closed when no secure random source exists. Add browser regression coverage for HTTP, localhost, HTTPS and embedded panels.

## 0.17.0

### Patch Changes

- @xpert-ai/chatkit-types@0.17.0

## 0.16.2

### Patch Changes

- Updated dependencies [386c37e]
  - @xpert-ai/chatkit-types@0.16.2

## 0.16.1

### Patch Changes

- Updated dependencies [80df500]
  - @xpert-ai/chatkit-types@0.16.1

## 0.16.0

### Patch Changes

- @xpert-ai/chatkit-types@0.16.0

## 0.15.0

### Patch Changes

- Updated dependencies [933836b]
  - @xpert-ai/chatkit-types@0.15.0

## 0.14.3

### Patch Changes

- @xpert-ai/chatkit-types@0.14.3

## 0.14.2

### Patch Changes

- @xpert-ai/chatkit-types@0.14.2

## 0.14.1

### Patch Changes

- @xpert-ai/chatkit-types@0.14.1

## 0.14.0

### Patch Changes

- @xpert-ai/chatkit-types@0.14.0

## 0.13.1

### Patch Changes

- @xpert-ai/chatkit-types@0.13.1

## 0.13.0

### Patch Changes

- Updated dependencies [806699c]
  - @xpert-ai/chatkit-types@0.13.0

## 0.12.2

### Patch Changes

- Updated dependencies [91035b1]
  - @xpert-ai/chatkit-types@0.12.2

## 0.12.1

### Patch Changes

- @xpert-ai/chatkit-types@0.12.1

## 0.12.0

### Minor Changes

- 3d8d526: Add the public `focusMessage` control for authorized exact-thread message navigation. ChatKit loads missing history, scrolls and highlights the target, and acknowledges success or a specific failure. Workbench navigation accepts message anchors and preserves its source view without sending messages or cancelling runs. Parent message handlers cleanly reject stale, unavailable and failed targets; old navigation payloads remain supported.

### Patch Changes

- Updated dependencies [3d8d526]
  - @xpert-ai/chatkit-types@0.12.0

## 0.11.2

### Patch Changes

- @xpert-ai/chatkit-types@0.11.2

## 0.11.1

### Patch Changes

- @xpert-ai/chatkit-types@0.11.1

## 0.11.0

### Patch Changes

- Updated dependencies [6c68e83]
  - @xpert-ai/chatkit-types@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [2875454]
  - @xpert-ai/chatkit-types@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [6b230fb]
- Updated dependencies [8c4adb8]
- Updated dependencies [4051e5f]
  - @xpert-ai/chatkit-types@0.9.0

## 0.8.0

### Patch Changes

- @xpert-ai/chatkit-types@0.8.0

## 0.7.0

### Minor Changes

- 1159f04: Add opt-in `header.windowDrag` for Electron hosts. Chat and Workbench header whitespace supports native dragging and the OS title-bar double-click action. Interactive controls are excluded, and menus/dialogs suspend native hit regions.
- eb210a6: Align all ChatKit workspace packages on a shared release version. Start from the
  0.6.3 baseline and release 0.7.0 together, including framework adapters, widgets,
  host automation, browser tooling, and Office/WPS add-ins. Keep future releases
  synchronized through a fixed Changesets group; private packages remain private.

### Patch Changes

- Updated dependencies [02959f7]
- Updated dependencies [2fc0cd2]
- Updated dependencies [1159f04]
- Updated dependencies [eb210a6]
  - @xpert-ai/chatkit-types@0.7.0

## 0.4.5

### Patch Changes

- Updated dependencies [54f4adf]
- Updated dependencies [54f4adf]
- Updated dependencies [54f4adf]
- Updated dependencies [54f4adf]
  - @xpert-ai/chatkit-types@0.6.0

## 0.4.4

### Patch Changes

- 3a7225d: Add opt-in Xpert Project selection and conversation-level Connector binding selection. Project scope is locked after the first send, scoped resources reset when the Project changes, and public Project and Connector change events are available in every framework wrapper.
- Updated dependencies [3a7225d]
  - @xpert-ai/chatkit-types@0.5.6

## 0.4.3

### Patch Changes

- 573d1bd: Authenticate iframe messages with a per-frame channel when embedded WebViews expose non-canonical window source proxies.
  Defer composer state synchronization until IME composition ends in embedded WebViews.

## 0.4.2

### Patch Changes

- Updated dependencies [cfae5c6]
  - @xpert-ai/chatkit-types@0.5.0

## 0.4.1

### Patch Changes

- 8d8b8b4: Add the opt-in task summary contribution protocol, resource effects, history aggregation, and responsive six-section task summary interface.
- Updated dependencies [8d8b8b4]
  - @xpert-ai/chatkit-types@0.4.6

## 0.4.0

### Minor Changes

- d6b2e09: feat: set runtime capabilities

### Patch Changes

- Updated dependencies [d6b2e09]
  - @xpert-ai/chatkit-types@0.4.5

## 0.3.4

### Patch Changes

- Updated dependencies [2c299ff]
  - @xpert-ai/chatkit-types@0.4.0

## 0.3.3

### Patch Changes

- e2f3141: browser automation tools
- Updated dependencies [e2f3141]
  - @xpert-ai/chatkit-types@0.3.5

## 0.3.2

### Patch Changes

- browser automation extension

## 0.3.1

### Patch Changes

- 7f60e3c: pet & browser extension & host automation

## 0.2.0

### Minor Changes

- pet & plugins & skills & prompts

## 0.1.1

### Patch Changes

- 811dddc: web component import

## 0.1.0

### Minor Changes

- 10c8af9: Minor release v0.1
