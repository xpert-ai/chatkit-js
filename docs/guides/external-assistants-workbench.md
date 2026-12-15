# Sub-agent and external Assistant executions

Select a compact execution row in the main chat to see its progress in Workbench.
The tab is called **Agent runs** when the conversation includes sub-agents.
External-only conversations retain **External assistants**. Both use the existing
`chatkit.native.external-assistants` key. New runs leave focus in the main chat.

Use the arrows to switch between calls from the same parent in a reply, or
select an ancestor to return to its transcript. **Main chat** locates the
original message. The back button opens the list of executions. The execution
ID distinguishes repeated calls with the same name. A host can link to that ID
through the existing execution navigation API, which can load older pages.

The detail view reuses `thread/MessageList`. It shows the supplied task,
public messages, tools, files, resource cards, nested calls and final output.
Sub-agent details omit reasoning and indicate when the server has supplied no
steps. They are read-only. Only external Assistants support independent
cancellation. Closing the tab leaves the run active. Switching conversations
clears the selection. Copied branch history stays inline and never polls or
controls the original execution.

The native view is enabled by default, independently of remote view manifests
and `workbench.enabled`. To retain inline rendering for both kinds of execution,
set the existing option to false.

```ts
workbench: {
  externalAssistants: { enabled: false },
}
```

## Dynamic sub-agents

For a dynamic worker, the header shows whether it inherited the parent history
(`fork`) or received only a task (`task`). These labels describe how the worker
started. The transcript never repeats the inherited messages.

With `sync`, the parent waits and receives the final answer. With `async`, it
receives an acceptance receipt and can finish its turn. The server delivers the
answer to the original thread. The detail view reports execution and notification
separately. A finished run can still be waiting for the parent to receive it.
Approval prompts appear in the parent chat.

While the view is active and visible, ChatKit reads background progress through
`client.runs.get` every five seconds. The optional `metadata.agentRun.worker`
object carries the effective modes, notification state and up to 100 public steps.
An incomplete recording is marked in the header. Restricted views hide tool names
and message text. Closing the view stops its polling. Delivery continues on the
server, and opening a run never acknowledges or repeats it.

## Server and SDK compatibility

The Xpert invocation boundary records `metadata.invocationKind` as
`external_assistant` or `sub_agent`. Live `ON_AGENT_START` / `ON_AGENT_END` events
carry this metadata. Restricted streams can expose the sub-agent kind and tool
call ID directly on the event without the metadata object. Conversation message
list and search responses add `agentRuns`
summaries, described by the SDK's `ChatAgentRunSummary`, so reloading a thread
preserves the same classification. Both changes must be deployed with ChatKit
for complete live and history behavior. Existing records need no schema migration.

Historical summaries are limited to the authorized conversation's threads and
descendants of the returned messages' execution roots. Model labels use execution
metadata rather than the main chat's current model selection. No reasoning-effort
label is displayed without a corresponding execution contract.

Execution events carry `metadata.assistantAvatar`; historical summaries expose
`avatar`, with a fallback to the execution's related expert for older records.
The server resolves legacy Emoji Mart IDs to Unicode. Call rows, execution lists,
and detail headers reuse `ChatkitAvatar`, falling back to the bot icon when no
avatar is configured.

Legacy executions without an explicit invocation kind retain inline rendering.
ChatKit does not classify them by name, agent key, or category. Side chat retains
inline rendering within its separate conversation.

### Dispatch and execution correlation

Tool-invoked executions also carry `metadata.sourceToolCallId` in live events and
`sourceToolCallId` in history summaries. Together with `parentId`, it identifies
the parent Tool component (`component.id` is the tool call ID). Workflow Task
tools can supply this association. A workflow step without a tool call omits
the field. The UI never infers the association from a provider or tool name.

ChatKit merges a running or successful dispatch row into its execution card only
when a renderable child with an explicit `invocationKind` and this association
exists in the message. It anchors the card at the dispatch position and uses the
same projection for tool counts and message navigation. Failures, unrecognized
statuses, calls without an execution, and legacy records without the association
retain the ordinary tool display. Original message content is never deleted.

File-activity receipts are separately projected into the file activity UI.
Context-usage events update thread state. Neither mechanism classifies Agent
dispatch calls as internal messages.
