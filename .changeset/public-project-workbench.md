---
'@xpert-ai/chatkit-types': patch
'@xpert-ai/chatkit-ui': patch
'@xpert-ai/chatkit-web-component': patch
'@xpert-ai/chatkit-web-shared': patch
'@xpert-ai/chatkit-react': patch
---

Add `workbench.publicProjectId` for hosts that provide a project-scoped display
session. Show the original read-only views and approved PDF previews alongside a
disabled chat composer. Show project conversations only when explicitly shared.
Discard stale events when the project or session changes.
