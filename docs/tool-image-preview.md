# Compact tool image previews

## Presentation

Tool images use a captionless thumbnail, with a nominal maximum size of 160 ×
112 CSS pixels scaled by the active density. Natural aspect ratio is preserved,
including portrait images. Titles remain available to assistive technology and
on hover. The card footer, large frame and shadow are removed.

A successful image-viewing group shows only “Viewed N images” and its disclosure
control. Parameters remain available when expanded. Other activity groups,
running calls and failed calls retain their status information. The image is
rendered once in the transcript; expanding parameters does not fetch or duplicate
the image again. Bubble presentation also uses the compact thumbnail.

Opening the thumbnail shows a full-screen image lightbox:

- A dimmed background and an image fitted to the available viewport.
- Download and close controls at the top right.
- Zoom out, current percentage/reset-to-fit and zoom in at the bottom.
- Existing wheel zoom and pointer panning for enlarged images.
- Escape/close returns keyboard focus to the originating thumbnail.
- Theme radius, density and colors are inherited by the portal and update live.
  Touch controls have a minimum tap target.

Ordinary Workbench/file image previews keep their existing panel layout, rotation
controls and actual-size action. Only the lightbox uses the reduced toolbar.

## Resource and lifecycle boundaries

The thumbnail still resolves its immutable descriptor through the host's
`onToolOutputAttachmentPreview`, retaining tool-call and execution scope. No
private legacy artifact becomes public, and preview URLs are not persisted.

Download reads the already-authorized image URL only when the user clicks. It
does not infer a platform API, attach credentials or send a referrer. Concurrent
clicks are coalesced; a failure stays visible and can be retried. Closing the
preview or renewing its URL aborts the old download. CORS or expired URL failures
are reported rather than navigating away or reading another resource.

## Verification — 2026-12-03

Runtime: Node.js 24.22.1, Corepack pnpm 10.11.0. Source baseline: develop
`7cdb7b1` plus the existing working-tree changes and this patch. Existing image
timeline and manual handoff changes were retained.

Final checks ran against an isolated source snapshot, reusing installed
dependencies without replacing them: **130 tests passed across 13 files**, both
Playwright scenarios passed, TypeScript passed, and targeted ESLint passed with
zero warnings or errors. An earlier shared-tree run briefly encountered missing
imports while a separate disclosure-animation edit was being written; those
files were not modified by this task. The snapshot includes the completed imports.

The local checks cover:

- Compact sizing, absent caption/footer, image grouping and preserved parameter
  disclosure, deduplication and stable streaming previews.
- Existing host authorization failure/retry behavior and image descriptors.
- Zoom, fit, pan, focus restoration and ordinary file preview behavior.
- Real downloaded bytes, duplicate clicks, rejected downloads, close cancellation
  and URL renewal during a pending download.
- Manual handoff status regression from the preceding fix.

The Playwright fixture at `dev/tool-images/` uses synthetic tool history and the
repository's architecture image. It starts an independent Vite server on an
ephemeral loopback port, uses no platform account/API, and closes its server and
temporary cache after testing. It checks light/round/spacious and
dark/sharp/compact themes, desktop and 360px viewports, actual downloaded PNG
bytes, scale controls, Escape and focus restoration. Screenshots are captured
for the thumbnail, desktop lightbox and narrow-screen lightbox.

```sh
corepack pnpm --filter @xpert-ai/chatkit-ui types
corepack pnpm --filter @xpert-ai/chatkit-ui exec playwright test \
  browser-tests/tool-image-preview.spec.ts --workers=1
```

This is a source change with a package changeset. The running platform dependency
was not replaced, and no API/UI service, Computer, HOME or browser login
environment was changed. Local fixtures establish UI behavior; they do not claim
that the installed platform package has been upgraded or that remote release CI
has run.
