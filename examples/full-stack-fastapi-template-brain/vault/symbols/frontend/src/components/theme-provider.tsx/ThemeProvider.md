---
id: "symbol:frontend/src/components/theme-provider.tsx#ThemeProvider"
type: "symbol"
kind: "component"
path: "frontend/src/components/theme-provider.tsx"
lines: "31-106"
tags:
  - "neuroplex/symbol"
  - "exported"
aliases:
  - "ThemeProvider"
---

# ThemeProvider

**component** · lines 31-106 · in [[files/frontend/src/components/theme-provider.tsx.md|frontend/src/components/theme-provider.tsx]]

Provides `{ theme, resolvedTheme, setTheme }`: initial theme comes from localStorage key `vite-ui-theme` (or `defaultTheme`, dark in `main.tsx`); it toggles the root CSS class, follows OS `prefers-color-scheme` changes when set to system, and saves new choices.

## Relationships

### Part of

- [[files/frontend/src/components/theme-provider.tsx.md|frontend/src/components/theme-provider.tsx]]
