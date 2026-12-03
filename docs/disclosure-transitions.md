# Disclosure transitions

## Behavior

- Tool groups and details, reasoning, Agent groups, message process entries,
  JSON trees, activity panels and history groups share `AnimatedDisclosure`.
- Height and opacity transition over 180 ms. Closing content remains rendered
  until the animation completes, but becomes inert and hidden from assistive
  technology immediately. Existing keep-mounted surfaces retain their state.
- Reversing a transition uses its current frame. The completed open state has
  natural height, allowing streamed content and nested disclosures to grow.
- Initial rendering does not animate. Reduced-motion preferences skip animation
  and terminate an in-flight animation. Browsers without Web Animations switch
  immediately.
- Long human messages transition their measured maximum height over 200 ms.
  Plan cards retain their existing transition and now respect reduced motion.
- The process toggle animates its actual message entries while leaving the final
  answer visible and preserving interactive child state.

## Local verification — 2026-12-03

Verified the working tree based on `7cdb7b1`, with existing unrelated edits
preserved. Runtime: Node.js 24.22.1, pnpm 10.11.0, local Chromium on macOS.

- `corepack pnpm --filter @xpert-ai/chatkit-ui types`: passed.
- Focused Vitest run covering `src/components/thread/messages`, Markdown,
  HistorySidebar, pending todos and runtime services: 46 files, 401 tests passed.
- Playwright `disclosure-motion.spec.ts` and `human-message-text.spec.ts`:
  8 tests passed. Verified intermediate frames, closing/unmount behavior,
  reversal, keyboard focus, retained input, growing lists, final-answer visibility,
  reduced motion, long text, and light/round/spacious + dark/sharp/compact themes.
- `git diff --check`: passed.

The isolated fixture is available at `/dev/disclosures/` on the ChatKit UI dev
server. It uses synthetic content without platform API requests.

Browser check:

```sh
corepack pnpm --filter @xpert-ai/chatkit-ui exec playwright test \
  browser-tests/disclosure-motion.spec.ts \
  browser-tests/human-message-text.spec.ts \
  --output=/tmp/chatkit-disclosure-browser-results
```

No package was published, running platform service restarted, or installed
platform dependency replaced. These local checks do not establish remote CI or
a full release regression pass.

## Closing completion flicker — 2026-12-03

The initial finish callback cancelled the filled animation before React committed
the hidden state. This briefly restored the panel's natural height, moving content
outside the disclosure as well. A real-browser regression reproduced a 0 → 144 px
height change at the finish event. The previous tests checked intermediate and
settled states but missed this handover.

Closing animations now keep their final frame until the hidden DOM state is
committed. A layout effect then cancels the animation and releases its listeners.
Opening completion and rapid reversal retain their existing behavior.

New regressions sample the exact finish event and the next two frames, asserting
zero panel height, stable positions of following sections, and animation cleanup.
Both keep-mounted tool groups and unmounted activity lists are covered.

Verification under Node.js 24.22.1 / pnpm 10.11.0:

- New completion regression: failed before the fix, passed afterward.
- Disclosure and human-text Playwright suites: 10 tests passed.
- Affected message, tool lifecycle, history and activity suites: 108 tests passed.
- Type check and `git diff --check`: passed.
