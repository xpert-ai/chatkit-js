---
'@xpert-ai/chatkit-ui': patch
---

Keep Workbench client-command requests active while users complete host dialogs, so saving after the normal request deadline still returns a result. Continue cancelling pending commands when the view context changes or the view unmounts.
