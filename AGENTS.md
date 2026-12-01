# AGENTS.md

## Conventions and guardrails

Guidance for AI agents working in this repository. Keep changes scoped to the target
app and follow existing patterns.

## ChatKit UI file organization

- Keep maintained source, test, and configuration files in `packages/chatkit-ui`
  below 1,000 lines. Split growing files by responsibility, usually aiming for
  300–700 lines per module and reusing existing components and hooks.
- Preserve public interfaces, behavior, and state lifecycles during structural
  refactors. Keep shared types and pure helpers independent of UI entry points.
- Do not meet the size guideline by compressing formatting, removing useful
  comments or tests, or moving the same oversized implementation into one new file.
- Apply this through normal development and review; do not add dedicated line-count
  scripts, CI gates, or lint rules unless explicitly requested.

## UI theme adaptation

- Every new or modified UI component must respect the active theme's radius,
  density, and colors. Reuse shared components and theme tokens, including for
  hover, selected, focus, disabled, loading, and error states.
- Use `rounded-chat-panel` for surfaces and `rounded-chat-item` for controls and
  list items, backed by `--chat-panel-radius` and `--chat-item-radius`. Avoid fixed
  radius values or utility overrides that bypass the theme. Reserve fixed circles
  for shapes whose meaning requires them, such as status dots and progress rings.
- Derive control heights, padding, gaps, and margins from the existing density
  tokens/helpers. Keep containers, buttons, selects, icons, and text proportionate
  across `compact`, `normal`, and `spacious`, while preserving legibility and usable
  hit areas. Density changes should not introduce a different layout.
- Use semantic color tokens with matching foreground/background pairs (for
  example, `background`/`foreground`, `accent`/`accent-foreground`, and
  `primary`/`primary-foreground`). Avoid hardcoded colors that bypass light/dark
  mode, custom themes, or interaction-state contrast.
- Theme inheritance must survive rendering boundaries. For Radix portals, apply
  the current surface tokens with `getSurfaceThemeStyle`; for Workbench iframes,
  pass the current theme through the existing bridge and consume its tokens in
  the View. Verify updates while the surface is open, not only its initial render.
- Check the affected UI with sharp and rounded presets, compact and spacious
  density, and light/dark colors. Include nested controls and floating surfaces;
  validate relevant theme propagation with focused coverage when crossing a
  portal or iframe boundary. Keep unrelated layout and behavior unchanged.

## Internationalization and display text

- Put UI-owned text, including fallback labels, in the shared i18n resources
  and add matching keys for all supported locales. UI components resolve those
  keys through the existing translation hook.
- Do not select UI copy with language checks such as
  `language.startsWith('zh') ? '工具调用' : 'Tool call'`. Keep locale normalization,
  fallback languages, interpolation, and pluralization in the i18n layer.
- Keep pure selectors and business helpers independent of translation hooks,
  global i18n instances, and hardcoded UI copy. Return the available display
  value or `null`, or accept caller-provided localized labels. The caller owns
  the translated fallback.
- Use the shared localized-text resolver for multilingual content supplied by
  the server or user. Selecting a locale from that content is distinct from
  translating UI-owned labels; do not duplicate locale-selection rules in
  feature code.

## Types and platform APIs

- AVOID using arbitrary type checks `asRecord`, for example:
  ```typescript
  ❌const asRecord = (value: unknown): Record<string, unknown> | null => {
  ❌  if (!value || typeof value !== 'object') {
  ❌    return null;
  ❌  }
  ❌  return value as Record<string, unknown>;
  ❌};
  ```
- If the input and output data types are unknown, use a placeholder and request the type definitions from the user.
- Xpert API calls in this repository must go through the `@xpert-ai/xpert-sdk`
  `Client`. Do not call Xpert APIs with native `fetch`, `axios`, or other
  ad hoc HTTP clients. If the SDK does not expose the needed endpoint yet,
  update `@xpert-ai/xpert-sdk` first and ask the user to use that SDK version.

## CI parity and release verification

- Before preparing a PR for release or fixing CI, read the relevant workflow and
  root package scripts. Match the workflow's Node.js major version, the pinned
  `packageManager`, dependency installation mode, and test scope. Check
  `node --version` and `corepack pnpm --version`; do not assume the shell defaults
  match CI or treat a pass on another Node.js major as equivalent.
- Reproduce CI failures using the failing revision and CI runtime before changing
  behavior. Determine whether the failure comes from production code, dependencies,
  or the test environment, and fix it at that boundary.
- Verify the exact changes intended for submission. When unrelated work or local
  dependency patches are present, use an isolated snapshot with
  `corepack pnpm install --frozen-lockfile`. Preserve other work and do not replace
  dependencies used by running services just to reproduce CI.
- Use targeted tests while iterating. Before declaring a code PR ready for release,
  run the full test scope required by its workflow, plus the applicable type and
  build checks. For the release workflow, use the root `corepack pnpm test` script;
  do not substitute only changed test files. Reuse results for the same verified
  tree when appropriate; documentation-only edits do not require application tests.
- Report the tested revision or snapshot, runtime versions, commands, and results.
  If a required check could not run, state that limitation. Local test success does
  not establish that remote CI passed, especially across different operating systems.

## Browser API tests and timers

- Treat Node.js, jsdom, and browser APIs as distinct environments. Tests crossing
  `Response`, `Blob`, `File`, or `FileReader` boundaries must exercise compatible
  real objects and verify bytes, not only mocks that bypass those boundaries.
- Supply missing jsdom APIs conditionally in the shared test setup, preserving
  compatible constructors and binary semantics. Do not add production fallbacks,
  skip failing tests, or downgrade the CI runtime solely to hide a test-environment
  limitation.
- With fake timers, explicitly choose `toFake`. Keep asynchronous I/O scheduling
  such as `setImmediate` live when the tested API needs it, or deliberately advance
  it. Restore real timers after each test; do not hide stalled I/O by increasing
  timeouts.
- Changes to shared test setup affect the entire suite. Add focused regression
  coverage for the affected API boundary and run the full CI test scope under the
  CI runtime before considering the fix verified.
