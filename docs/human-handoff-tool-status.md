# Human handoff tool status regression

Verified locally on 2026-12-03 (Asia/Shanghai).

## Problem and scope

A tool requesting human assistance remained `running` with no error while its
execution was `interrupted`. The message segment itself could already be
`success`. `resolveTerminalToolStep` treated every interruption as terminal and
projected that unfinished tool as `fail`, including a synthetic completion time.
The tool row and group therefore reported failure during a valid human wait.

This patch changes only ChatKit's display projection. It does not resume an
execution, submit confirmation, change an Agent middleware, rewrite persisted
receipts, or touch Computer containers, HOME, browser profiles, or login state.

## Resulting behavior

| Evidence                                                                            | Display                                                                        |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Unfinished tool in an interrupted execution, with no error or cancellation evidence | Neutral paused row and group; no failure count or manufactured completion time |
| The same execution resumes                                                          | Running, until a real tool receipt arrives                                     |
| A successful tool receipt arrives before the execution status catches up            | Completed; the explicit receipt takes precedence                               |
| Tool or execution failure, including an expired handoff error                       | Failed; existing error content is preserved                                    |
| Explicit cancelled execution, or an interrupted execution in an aborted message     | Cancelled, unless there is a real error                                        |
| Successful execution with a missing tool completion receipt                         | Existing failure handling remains; success is not fabricated                   |

Interruption alone does not establish why execution stopped or promise that it
will resume. The neutral paused label is generic; the existing handoff card
provides the human confirmation instructions. Projection is scoped to each
tool's owning execution, so a separate interrupted run cannot hide a failure.

## Verification

- Source baseline: `chatkit-js` develop, `7cdb7b1`, plus this patch and the existing
  working-tree changes. Unrelated image timeline edits were preserved.
- Runtime: Node.js 24.22.1 and Corepack pnpm 10.11.0. The Node major matches the
  release workflow. Dependencies were not reinstalled or replaced.
- The new UI regression failed before the fix: 5 failed, 5 passed. It reproduced
  the red failure during human wait and the conflation of cancellation/failure.
- After the fix: **149 tests passed across 14 files**. This covers real message
  rendering, waiting after message end, history remount, elapsed time, another
  running turn, resumed receipts, failure/error preservation, accepted user
  cancellation, per-execution ownership, stream interruption, pause/resume and
  existing tool details. Existing theme tests include light/round/spacious and
  dark/sharp/compact updates while the detail portal remains open.
- `corepack pnpm --filter @xpert-ai/chatkit-ui types` passed.
- Targeted ESLint completed with zero errors and one existing Hook dependency
  warning in `ToolCallDetails.tsx`, also reproduced against the unchanged HEAD.
- `git diff --check` passed.

Regression command, with Node.js 24 on PATH:

```sh
corepack pnpm --filter @xpert-ai/chatkit-ui exec vitest run --maxWorkers=2 \
  src/lib/terminal-tool-step.test.ts \
  src/lib/agent-run-render-tree.test.ts \
  src/lib/stream-agent-runs.test.ts \
  src/components/thread/messages/tool-handoff-status.test.tsx \
  src/components/thread/messages/tool-terminal-duration.test.tsx \
  src/components/thread/messages/ai.tool-lifecycle.test.tsx \
  src/components/thread/messages/tool-timeline.test.tsx \
  src/components/thread/messages/tool-call-output.test.tsx \
  src/components/thread/messages/tool-timeline-presentation.test.tsx \
  src/components/thread/messages/tool-group/status/useToolStepDuration.test.tsx \
  src/components/thread/messages/agent-run-group.test.tsx \
  src/providers/stream/history/interrupted.test.tsx \
  src/providers/stream/runs/pause-resume.test.tsx \
  src/providers/stream/messages/reconcile-agent-run.test.ts
```

## Deployment and manual acceptance boundary

The source package reports 0.27.0; the running platform was using the separately
installed 0.30.0 artifact when the issue was diagnosed. This local source fix has
not been published or substituted into the running platform. A package changeset
is included. No API/UI restart or live acceptance interaction was performed in
this side conversation. These targeted checks are not a claim of full release CI
or live platform acceptance.

After the main development flow integrates the fixed ChatKit artifact, repeat
the read-only handoff in the existing Assistant. Verify that waiting shows no red
failure count, reopening the conversation preserves the neutral pending state,
and clicking confirmation once leads to the real successful receipt and a fresh
screenshot. Confirm that genuine cancellation and expiry still remain distinct.
Reuse the existing browser login; no logout, Computer rebuild, or HOME change is
needed for this display fix.
