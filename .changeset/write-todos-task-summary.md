---
'@xpert-ai/chatkit-ui': patch
---

Read streaming `write_todos` snapshots from canonical `taskSummary.todos` contributions (with `_meta['xpertai/taskSummary']` and legacy `input.todos` fallback) so preview-truncated tool inputs still update the live todo list, and retain explicit empty `todos.items` arrays to clear earlier todo snapshots.
