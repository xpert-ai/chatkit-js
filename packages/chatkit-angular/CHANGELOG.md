# @xpert-ai/chatkit-angular

## 0.35.0

### Patch Changes

- Updated dependencies [596a0f8]
  - @xpert-ai/chatkit-types@0.35.0
  - @xpert-ai/chatkit-web-component@0.35.0

## 0.34.0

### Patch Changes

- Updated dependencies [ebdeb00]
  - @xpert-ai/chatkit-types@0.34.0
  - @xpert-ai/chatkit-web-component@0.34.0

## 0.33.0

### Patch Changes

- Updated dependencies [41cfa01]
- Updated dependencies [ed5eac4]
- Updated dependencies [3b1ff86]
  - @xpert-ai/chatkit-types@0.33.0
  - @xpert-ai/chatkit-web-component@0.33.0

## 0.32.0

### Patch Changes

- Updated dependencies [60b451e]
  - @xpert-ai/chatkit-types@0.32.0
  - @xpert-ai/chatkit-web-component@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [430ee1d]
- Updated dependencies [b063d93]
  - @xpert-ai/chatkit-web-component@0.31.0
  - @xpert-ai/chatkit-types@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [45aae74]
- Updated dependencies [5528297]
- Updated dependencies [bf26cfc]
  - @xpert-ai/chatkit-types@0.30.0
  - @xpert-ai/chatkit-web-component@0.30.0

## 0.28.0

### Patch Changes

- Updated dependencies [014c1fc]
- Updated dependencies [aaca869]
  - @xpert-ai/chatkit-types@0.28.0
  - @xpert-ai/chatkit-web-component@0.28.0

## 0.18.6

### Patch Changes

- Updated dependencies [da47ce6]
- Updated dependencies [e7b5d2b]
  - @xpert-ai/chatkit-types@0.24.0
  - @xpert-ai/chatkit-web-component@0.19.6

## 0.18.5

### Patch Changes

- Updated dependencies [941768b]
  - @xpert-ai/chatkit-types@0.23.0
  - @xpert-ai/chatkit-web-component@0.19.5

## 0.18.4

### Patch Changes

- Updated dependencies [05200d7]
  - @xpert-ai/chatkit-types@0.22.0
  - @xpert-ai/chatkit-web-component@0.19.4

## 0.18.3

### Patch Changes

- Updated dependencies [0b4a728]
  - @xpert-ai/chatkit-types@0.21.0
  - @xpert-ai/chatkit-web-component@0.19.3

## 0.18.2

### Patch Changes

- 44fa4e4: In pet display mode the launcher starts visible by default. Passing `pet.enabled: false` or `pet: false` now collapses it to Show pet. Hosts can remember the user's choice by handling the launcher visibility event and updating `pet.enabled`.
- Updated dependencies [44fa4e4]
  - @xpert-ai/chatkit-types@0.20.2
  - @xpert-ai/chatkit-web-component@0.19.2

## 0.18.1

### Patch Changes

- Updated dependencies [f54d8f4]
  - @xpert-ai/chatkit-types@0.20.0
  - @xpert-ai/chatkit-web-component@0.19.1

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
  - @xpert-ai/chatkit-web-component@0.19.0

## 0.17.1

### Patch Changes

- Updated dependencies [39d89af]
  - @xpert-ai/chatkit-types@0.18.0
  - @xpert-ai/chatkit-web-component@0.18.0

## 0.17.0

### Patch Changes

- @xpert-ai/chatkit-types@0.17.0
- @xpert-ai/chatkit-web-component@0.17.0

## 0.16.2

### Patch Changes

- Updated dependencies [386c37e]
  - @xpert-ai/chatkit-types@0.16.2
  - @xpert-ai/chatkit-web-component@0.16.2

## 0.16.1

### Patch Changes

- Updated dependencies [80df500]
  - @xpert-ai/chatkit-types@0.16.1
  - @xpert-ai/chatkit-web-component@0.16.1

## 0.16.0

### Patch Changes

- @xpert-ai/chatkit-types@0.16.0
- @xpert-ai/chatkit-web-component@0.16.0

## 0.15.0

### Patch Changes

- Updated dependencies [933836b]
  - @xpert-ai/chatkit-types@0.15.0
  - @xpert-ai/chatkit-web-component@0.15.0

## 0.14.3

### Patch Changes

- @xpert-ai/chatkit-types@0.14.3
- @xpert-ai/chatkit-web-component@0.14.3

## 0.14.2

### Patch Changes

- @xpert-ai/chatkit-types@0.14.2
- @xpert-ai/chatkit-web-component@0.14.2

## 0.14.1

### Patch Changes

- @xpert-ai/chatkit-types@0.14.1
- @xpert-ai/chatkit-web-component@0.14.1

## 0.14.0

### Patch Changes

- @xpert-ai/chatkit-types@0.14.0
- @xpert-ai/chatkit-web-component@0.14.0

## 0.13.1

### Patch Changes

- @xpert-ai/chatkit-types@0.13.1
- @xpert-ai/chatkit-web-component@0.13.1

## 0.13.0

### Patch Changes

- Updated dependencies [806699c]
  - @xpert-ai/chatkit-types@0.13.0
  - @xpert-ai/chatkit-web-component@0.13.0

## 0.12.2

### Patch Changes

- Updated dependencies [91035b1]
  - @xpert-ai/chatkit-types@0.12.2
  - @xpert-ai/chatkit-web-component@0.12.2

## 0.12.1

### Patch Changes

- @xpert-ai/chatkit-types@0.12.1
- @xpert-ai/chatkit-web-component@0.12.1

## 0.12.0

### Minor Changes

- 3d8d526: Add the public `focusMessage` control for authorized exact-thread message navigation. ChatKit loads missing history, scrolls and highlights the target, and acknowledges success or a specific failure. Workbench navigation accepts message anchors and preserves its source view without sending messages or cancelling runs. Parent message handlers cleanly reject stale, unavailable and failed targets; old navigation payloads remain supported.

### Patch Changes

- Updated dependencies [3d8d526]
  - @xpert-ai/chatkit-types@0.12.0
  - @xpert-ai/chatkit-web-component@0.12.0

## 0.11.2

### Patch Changes

- @xpert-ai/chatkit-types@0.11.2
- @xpert-ai/chatkit-web-component@0.11.2

## 0.11.1

### Patch Changes

- @xpert-ai/chatkit-types@0.11.1
- @xpert-ai/chatkit-web-component@0.11.1

## 0.11.0

### Patch Changes

- Updated dependencies [6c68e83]
  - @xpert-ai/chatkit-types@0.11.0
  - @xpert-ai/chatkit-web-component@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [2875454]
  - @xpert-ai/chatkit-types@0.10.0
  - @xpert-ai/chatkit-web-component@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [6b230fb]
- Updated dependencies [8c4adb8]
- Updated dependencies [4051e5f]
  - @xpert-ai/chatkit-types@0.9.0
  - @xpert-ai/chatkit-web-component@0.9.0

## 0.8.0

### Patch Changes

- @xpert-ai/chatkit-types@0.8.0
- @xpert-ai/chatkit-web-component@0.8.0

## 0.7.0

### Minor Changes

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
  - @xpert-ai/chatkit-web-component@0.7.0

## 0.4.4

### Patch Changes

- Updated dependencies [54f4adf]
- Updated dependencies [54f4adf]
- Updated dependencies [54f4adf]
- Updated dependencies [54f4adf]
  - @xpert-ai/chatkit-types@0.6.0
  - @xpert-ai/chatkit-web-component@0.6.0

## 0.4.3

### Patch Changes

- 3a7225d: Add opt-in Xpert Project selection and conversation-level Connector binding selection. Project scope is locked after the first send, scoped resources reset when the Project changes, and public Project and Connector change events are available in every framework wrapper.
- Updated dependencies [3a7225d]
  - @xpert-ai/chatkit-types@0.5.6
  - @xpert-ai/chatkit-web-component@0.5.4

## 0.4.2

### Patch Changes

- c3d57a3: Add hosted Assistant model discovery, provider avatars, model preference persistence, a compact composer picker, and model-aware send, queue, and retry behavior. Align the web-component source baseline with the already published 0.5.2 release before applying this patch changeset.
- Updated dependencies [c3d57a3]
  - @xpert-ai/chatkit-types@0.5.5
  - @xpert-ai/chatkit-web-component@0.5.3

## 0.4.1

### Patch Changes

- Updated dependencies [cfae5c6]
  - @xpert-ai/chatkit-types@0.5.0
  - @xpert-ai/chatkit-web-component@0.5.0

## 0.4.0

### Minor Changes

- d6b2e09: feat: set runtime capabilities

### Patch Changes

- Updated dependencies [d6b2e09]
  - @xpert-ai/chatkit-web-component@0.4.0
  - @xpert-ai/chatkit-types@0.4.5

## 0.3.1

### Patch Changes

- Updated dependencies [2c299ff]
  - @xpert-ai/chatkit-types@0.4.0
  - @xpert-ai/chatkit-web-component@0.3.6

## 0.2.0

### Minor Changes

- pet & plugins & skills & prompts

### Patch Changes

- Updated dependencies [5c0cab1]
- Updated dependencies [f594038]
- Updated dependencies [361c358]
- Updated dependencies
- Updated dependencies [96aac52]
- Updated dependencies [169d5d5]
  - @xpert-ai/chatkit-types@0.3.0
  - @xpert-ai/chatkit-web-component@0.3.0

## 0.1.2

### Patch Changes

- 811dddc: web component import
- Updated dependencies [811dddc]
  - @xpert-ai/chatkit-web-component@0.2.1

## 0.1.1

### Patch Changes

- Updated dependencies [e598ceb]
  - @xpert-ai/chatkit-web-component@0.2.0
  - @xpert-ai/chatkit-types@0.2.0

## 0.1.0

### Minor Changes

- 10c8af9: Minor release v0.1

### Patch Changes

- Updated dependencies [10c8af9]
  - @xpert-ai/chatkit-web-component@0.1.0
  - @xpert-ai/chatkit-types@0.1.0
