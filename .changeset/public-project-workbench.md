---
'@xpert-ai/chatkit-types': patch
'@xpert-ai/chatkit-ui': patch
'@xpert-ai/chatkit-web-component': patch
'@xpert-ai/chatkit-web-shared': patch
'@xpert-ai/chatkit-react': patch
---

Set `workbench.readOnly` to `true` with `api.projectId` and a scoped visitor
credential to show authorized views, PDF previews and explicitly shared history.
The same project stays interactive when the option is omitted. Changing the
project or access mode discards stale events and credentials.
