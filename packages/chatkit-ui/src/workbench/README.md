# Workbench views

Keep each view's components, helpers, styles, and tests in its feature directory.

- `browser-preview/`: browser navigation, address entry, and recent-page suggestions.
- `html-preview/`: saved HTML artifacts, annotations, developer tools, and preview runtime.
- `url-preview/`: shared URL rendering for browser pages, images, and file evidence.
- `file-review/`: file-change loading, review, and diff rendering.
- `remote-view/`: plugin View iframe hosting and its lifecycle tests.
- `external-assistant/`: external assistant execution and activity presentation.
- `side-chat/`: the side conversation view, its session types, and close confirmation.
- `start-page/`: the new-tab page and its launchers.
- `code-editor/`: the code editor shared by file editing, HTML source, and diffs.
- `content/workspace-files.ts`: editor routing for direct links and the Xpert Files View.
- `native/files/`: individual file links, source editing, and file preview dispatch.
- `native/terminal/`: the workspace terminal.
- `office-preview/` binds a delivered Office version to an authorized, read-only plugin iframe.

Xpert supplies the file tree through `platform.workspace-files__files`. File
management actions stay in this View. ChatKit discovers its menu entry and
handles `workspace.files.editor.open` through the installed content editors.

The Workbench root owns shared navigation, tabs, commands, and preview dispatch.
`native/` owns the common native-tab lifecycle; `shell/` owns shared session and
layout coordination. Keep these shared responsibilities outside individual views.
