---
'@xpert-ai/chatkit-ui': patch
---

Move DOCX, PPTX and spreadsheet version previews to read-only Workbench plugin Views. Enable the new preview Views in the DOCX, PPTX and Office editor plugins before updating ChatKit. The embedded Office renderers have been removed. Markdown retains source editing and preview. File reviews load syntax highlighting for common languages and show other changes as plain text.

Workbench uses Xpert's `platform.workspace-files__files` View for file management. Shortcuts use View IDs. Direct file links continue to open the resolved editor.
