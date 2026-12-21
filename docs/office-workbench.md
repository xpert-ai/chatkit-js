# Office files in Workbench

## Opening a workspace file

Xpert resolves the editor for a workspace path through `Client.content.resolveFile`.
An owned resource can select its own editor. Direct links and the platform Files
View share the same editor selection policy in ChatKit. DOCX and PPTX require a
Project. Spreadsheet files can also open in an Assistant without a Project.
The installed View owns editing, permissions, conflict checks and saving.

## Opening a delivered version

ChatKit uses `Client.workbench.downloadArtifact` with the conversation, Artifact
and version IDs. Each version gets its own preview tab and sandbox. A user
with write access still sees the delivered version. **Edit workspace file**
resolves the current path separately.

Install these plugins and authorize their hidden, on-demand Views in the
Assistant's `agent.workbench` slot. The preview does not require a Project.

| File       | Plugin                           | Preview View                             |
| ---------- | -------------------------------- | ---------------------------------------- |
| DOCX       | `@xpert-ai/plugin-docx-editor`   | `docx_editor.files__docx_editor.preview` |
| PPTX       | `@xpert-ai/plugin-pptx-editor`   | `pptx_editor.views__pptx_editor.preview` |
| XLSX / XLS | `@xpert-ai/plugin-office-editor` | `office.files__office.preview`           |

The preview iframe receives one validated Blob via `workbench.office.preview.read`.
The host keeps file identity, authentication and download authorization.
DOCX has a 40 MiB preview limit. PPTX and spreadsheets have a 25 MiB limit.
The spreadsheet preview shows cached values in the first 200 rows and 100
columns of each visible sheet. CSV and TSV use ChatKit's text preview.

Missing authorization, an unavailable plugin or an invalid file never opens
a different version. A separate download is still subject to its source's
permissions. Other Views and resource cards can supply a rendered preview
such as a PDF. These sources do not authorize forwarding raw Office files
to a different plugin. Standalone previews have no Office renderer.
