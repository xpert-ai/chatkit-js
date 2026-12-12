# @xpert-ai/chatkit-primitives

## 0.31.0

### Minor Changes

- b063d93: Support versioned ordinary clarification questions with suggested options and multiline free answers. Render question bodies as Markdown, submit suggested options directly on activation, keep free answers explicitly submitted, and preserve Plan Mode and structured forms.

  Use shared input groups, buttons and keycap badges with theme-driven density and radius in ordinary question cards.

  Balance spacious density padding and gaps with text line height, and increase the shared pill preset radius for controls and panels.

### Patch Changes

- 0469c9b: Unify general ChatKit, shared-control, Workbench and A2UI icons on Hugeicons Free Stroke Rounded with inherited color and a default 1.5 stroke. Preserve SVG refs and props, icon state feedback, protocol names and caller overrides. Keep colored file illustrations, terminal execution artwork, brands, custom icons and specialized geometry unchanged.

## 0.30.2

### Patch Changes

- 5e724cd: Keep the surface text color inherited through the portal container so floating components retain their own foreground colors across theme changes.

## 0.30.1

### Patch Changes

- d393a4e: Use the active theme's tooltip foreground color for context window model names and token usage instead of inheriting the surface body color. Preserve live theme updates and explicit caller color overrides.

## 0.30.0

### Patch Changes

- aa597db: Unify menu hover, keyboard focus and submenu highlights through the semantic `--menu-hover` CSS variable. Preserve the active theme in portaled menus and retain destructive action colors, including when a custom accent blends into the menu background.

## 0.2.0

### Minor Changes

- e7b5d2b: Extract ChatKit's shadcn/Radix controls into a shared primitives package and reuse them in A2UI. Unify density, radius, semantic colors and themed portals; preserve Widget data bindings, actions and class-map overrides. Existing ChatKit UI exports remain compatible. Standalone A2UI consumers must use Tailwind 4 and import the shared stylesheet once.
