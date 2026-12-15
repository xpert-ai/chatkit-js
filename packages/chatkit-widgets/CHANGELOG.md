# @xpert-ai/a2ui-react

## 0.18.3

### Patch Changes

- f7ed101: Show a loading indicator on the button that submitted a widget action. Keep the form disabled until the action and any requested thread refresh finish.

## 0.18.2

### Patch Changes

- 0469c9b: Unify general ChatKit, shared-control, Workbench and A2UI icons on Hugeicons Free Stroke Rounded with inherited color and a default 1.5 stroke. Preserve SVG refs and props, icon state feedback, protocol names and caller overrides. Keep colored file illustrations, terminal execution artwork, brands, custom icons and specialized geometry unchanged.
- Updated dependencies [b063d93]
- Updated dependencies [0469c9b]
  - @xpert-ai/chatkit-primitives@0.31.0

## 0.18.1

### Patch Changes

- Updated dependencies [aa597db]
  - @xpert-ai/chatkit-primitives@0.30.0

## 0.18.0

### Minor Changes

- e7b5d2b: Extract ChatKit's shadcn/Radix controls into a shared primitives package and reuse them in A2UI. Unify density, radius, semantic colors and themed portals; preserve Widget data bindings, actions and class-map overrides. Existing ChatKit UI exports remain compatible. Standalone A2UI consumers must use Tailwind 4 and import the shared stylesheet once.
- 91db121: Render single-choice A2UI widgets with a themed, keyboard-accessible dropdown.

### Patch Changes

- Updated dependencies [e7b5d2b]
  - @xpert-ai/chatkit-primitives@0.2.0

## 0.17.0

## 0.16.2

## 0.16.1

## 0.16.0

## 0.15.0

## 0.14.3

## 0.14.2

## 0.14.1

## 0.14.0

## 0.13.1

## 0.13.0

## 0.12.2

## 0.12.1

## 0.12.0

## 0.11.2

## 0.11.1

## 0.11.0

## 0.10.0

## 0.9.0

## 0.8.0

## 0.7.0

### Minor Changes

- eb210a6: Align all ChatKit workspace packages on a shared release version. Start from the
  0.6.3 baseline and release 0.7.0 together, including framework adapters, widgets,
  host automation, browser tooling, and Office/WPS add-ins. Keep future releases
  synchronized through a fixed Changesets group; private packages remain private.

## 0.1.0

### Minor Changes

- 10c8af9: Minor release v0.1
