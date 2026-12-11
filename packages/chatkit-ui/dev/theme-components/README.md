# Theme component preview / 主题组件对照

Open / 打开 `http://127.0.0.1:5173/dev/theme-components/` after starting ChatKit UI with `corepack pnpm dev:ui`.

Both columns render the current production components in isolated iframes. The left column replays only the radius and density token values from commit `0469c9b8`, before the question-card spacing changes; it is **not** a historical component build. The right column uses the current theme implementation. The baseline CSS is confined to this development preview, including its Radix portals.

两列均渲染当前生产组件，并用 iframe 隔离主题。左列仅回放 `0469c9b8` 中问题卡片间距调整前的圆角和密度变量，**不是旧版组件快照**；右列使用当前主题实现。基线 CSS 仅用于本开发预览，也覆盖预览内的 Radix 弹层。

- Compare all four radius presets, three densities and light/dark appearance. Filter the component group to inspect a specific family side by side.
- Open Select, DropdownMenu, Popover, Tooltip, Dialog or AlertDialog, then change the outer toolbar settings to check live theme inheritance.
- Buttons, fields, tabs, badges/keycaps, checkboxes, radio buttons, avatars, toggles, cards, calendar and the real question card are interactive. All actions use local sample state.
- 可切换四种圆角、三种密度与浅色/深色，并按组件组筛选对照。
- 打开 Select、DropdownMenu、Popover、Tooltip、Dialog 或 AlertDialog 后，在上方切换主题，检查打开状态下的继承效果。
- 包含按钮、输入控件、Tabs、徽标/序号、Checkbox、Radio、头像、Toggle、卡片、日历及真实问题卡片；交互仅使用本地示例状态。

Checks / 检查命令（repository root / 仓库根目录）：

```sh
corepack pnpm --filter @xpert-ai/chatkit-ui exec tsc -p dev/theme-components/tsconfig.json
corepack pnpm --filter @xpert-ai/chatkit-ui exec playwright test browser-tests/theme-components.spec.ts
```
