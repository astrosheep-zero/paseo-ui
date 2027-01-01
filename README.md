# @astrosheep/paseo-ui

Shared React Native UI foundations, Markdown renderer, thin interaction primitives, cross-provider tool envelope extraction, and visual preview helpers for Paseo plugins.

This package intentionally owns shared mechanics only. Each plugin retains its own visual material, palette identity, and card chrome.

## Subpath Exports

| Subpath | Runtime target | Purpose |
| --- | --- | --- |
| `@astrosheep/paseo-ui/theme` | Paseo `client/` & bare Node tests | Color parsing/contrast/blending (`parseRgb`, `luminance`, `isDarkTheme`, `withAlpha`, `mixColor`, `readableColor`), full Paseo 0.23+ font-size scale (`DEFAULT_FONT_SIZES`, `fontSizes(theme)`, `typography(theme, platform?)` exposing `sm`, `base`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, `content`, `code`, `inlineCode`, `mono`, `monoSm`, and raw `fontSize`), `fontWeights`, `cardSpacing`, `rowSpacing`, `hairlineWidth`, `hitSlop`, and Fabric-safe `bgImageStyle(platform, layers)`. Zero `react-native` runtime imports. |
| `@astrosheep/paseo-ui/markdown` | Paseo `client/` | Consolidated `renderBlocks`, `renderInlines`, `createMarkdownStyles` (with `prose?: "sm" \| "base" \| "content"` and optional `strong`/`em`/`code` colors for parent-color inheritance), `<MarkdownBlock />`, and `<MarkdownInline />` (depends on `marked`; isolated to this subpath). |
| `@astrosheep/paseo-ui/diff` | Paseo `client/` | Line-level diffs from structured `{ oldText, newText }` edits (`diffLines`, `diffEdits`) and a themeable React Native `<DiffBlock />` with optional `maxLines` truncation. Does not import `marked`. |
| `@astrosheep/paseo-ui/primitives` | Paseo `client/` | Thin theme-driven primitives: `useCopyFeedback`, `<CopyButton />`, `<InsetScrollBox />` (optional `horizontal`), `<DisclosureRow />` (touch-safe `hitSlop`), and `<CollapsibleFadeBox />` (cross-platform bottom surface fade + overflow hint). |
| `@astrosheep/paseo-ui/envelope` | Paseo `shared/`, `client/`, `server/`, Node | Pure TypeScript tool prefix normalization and Pi/Claude/Codex tool envelope extraction (`stripToolPrefix`, `extractTextBlocks`, `extractToolEnvelope`, `extractDiagnosticLine`). Zero React, React Native, `marked`, or `@getpaseo/plugin/*` imports. |
| `@astrosheep/paseo-ui/shell-command` | Paseo `shared/`, `client/`, `server/`, Node ESM | Zero-dependency shell command parser. `extractCommandInvocations` accepts shell text or argv and returns `ExtractedCommandInvocation` entries with `ShellArg` metadata. `extractCommandHeadline` produces a compact display label from shell text. |
| `@astrosheep/paseo-ui/preview` | Node dev scripts only | Default Paseo dark/light theme tokens (`PASEO_PREVIEW_THEMES`) and optional `esbuild` + `playwright-core` visual preview runner (`renderPaseoPreview`). Never import from plugin runtime code. |

The shell parser is for display and telemetry, not for predicting execution, enforcing permissions, or re-running commands.

## Verification

```bash
npm ci --ignore-scripts --prefer-offline
npm run build
npm run typecheck
npm test
```
