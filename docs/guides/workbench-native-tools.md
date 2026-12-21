# Workbench tools and files

The start page combines authorized Views with Terminal, Side chat, recent
items and a search or URL entry point.

## Files and folders

Enable Workbench View discovery and deploy Xpert's `platform.workspace-files`
provider. Its on-demand `platform.workspace-files__files` View appears as
**Files** for a Project or **Resource library** for an Assistant. Xpert resolves
the shared or personal workspace and authorizes folder browsing, search,
creation, upload, download and deletion. ChatKit uses the manifest's label,
icon and menu visibility.
If the host omits the View, no file browser is available.

The View can request `workspace.files.editor.open` with a workspace-relative
`path`. ChatKit takes the Assistant and Project from the current session, calls
`Client.content.resolveFile` and returns the navigation result to the View.
An unavailable editor leaves the file browser open. Ordinary files opened
inside the View stay there. Save changes before closing the Files tab. The
current View checks for unsaved changes on its own Back action and does not
report that draft to the outer Workbench tab.

## Direct file links

Tool results, task outputs and recent items can open a single file directly.
The native file tab uses `Client.workbench` for authorized reads and saves.
With a Project the conversation identifies the workspace. Otherwise the
Assistant identifies it. Text and code use a source editor. Markdown and
HTML also have a rendered preview. Writes require explicit permission,
checked again before saving. The editor compares current bytes to the saved
baseline before writing and retains the draft on conflict. A concurrent write
can still occur between this check and the save.

[Office files](../office-workbench.md) use installed editor Views. A delivered
file version has a separate read-only preview. Save open drafts before changing
Assistant, Project or conversation.

## Terminals

The terminal uses xterm and FitAddon with the SDK's Socket.IO connection to the `sandbox-terminal` namespace. It supports session open, input, resize, close, connection status, and reconnection. Closing a terminal or changing its scope releases the session.

## Tabs and side chats

Each start page and visited preview has its own tab state. Native tools reuse the existing Workbench scope and view lifecycle. Side chats use the production Chat component and an independent thread; see [Native side chats and thread branching](./side-chat.md) for configuration, reuse, and draft behavior.

## Implementation map

Paths below are relative to `packages/chatkit-ui/src/workbench/`.

| Module                                  | Responsibility                                           |
| --------------------------------------- | -------------------------------------------------------- |
| `start-page/WorkbenchStartPage.tsx`     | Tools, authorized Views, recent items, search and URLs   |
| `shell/`                                | Tab, command, layout, and side-chat orchestration        |
| `native/files/`                         | Direct file links, source editing and file utilities     |
| `native/terminal/WorkbenchTerminal.tsx` | Terminal connection, sizing, and cleanup                 |
| `office-preview/`                       | Version-bound Office plugin frames                       |
| `html-preview/`                         | HTML artifact preview, annotations, and developer panels |
| `file-review/`                          | File change review and diffs                             |
| `remote-view/`                          | Isolated remote view frames                              |

Xpert owns file routes, client-secret guards, workspace authorization and
the terminal gateway. Verify both an authorized Assistant and a Project when
deploying. A working terminal also requires a sandbox provider with PTY support.
