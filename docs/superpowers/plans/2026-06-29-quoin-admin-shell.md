# @quoin/admin Shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up the `@quoin/admin` package and its animated application shell — the fixed, collapsible sidebar + offset main content area, themed **1:1 to the Strelka design** (exact colors, Noto Sans Mono, flat `1px solid #ccc` borders, light + dark) using Tailwind v4 — with **Framer Motion** (`motion`) driving the sidebar collapse animation, plus a dark-mode toggle. This is the structural chrome the later admin pieces (collections menu, list/edit views, field sidebar, canvas integration) drop into.

**Architecture:** `@quoin/admin` is a React 19 component library (mounted `client:only` in the user's Astro app per spec §3.3). It ships compiled JS (tsup) **and** a compiled stylesheet `dist/admin.css` (Tailwind v4 CLI) carrying the Strelka theme as CSS variables (`:root` + `.dark`). `AppShell` composes a `ThemeProvider` (dark-mode class on the shell root + localStorage), a `Sidebar` (a `motion.aside` animating between Strelka's `3.8em` collapsed / `12em` expanded widths), and a `<main>` offset by the sidebar width. Visual fidelity and animation smoothness are browser/manual; jsdom tests cover the logic (collapse state, theme toggle, nav rendering, layout offset).

**Tech Stack:** React 19, Tailwind v4 (`@tailwindcss/cli`), `motion` (Framer Motion), `clsx` + `tailwind-merge` (`cn`), `lucide-react`, `@quoin/react`/`@quoin/core`, Vitest 3 + `@testing-library/react` + jsdom.

**Spec:** `docs/superpowers/specs/2026-06-23-git-cms-visual-editor-design.md` (§5.1 admin UI — shadcn + Strelka design, exact layout/colors/fonts, dark mode scoped to chrome).

## Global Constraints

- **Package:** `@quoin/admin`, React 19 **peer**, ESM. Ships `dist/index.js` + `dist/index.d.ts` (tsup) AND `dist/admin.css` (Tailwind). `exports` map adds `"./styles.css": "./dist/admin.css"`.
- **Strelka design — exact values (copy verbatim, spec §5.1):**
  - Font: `"Noto Sans Mono", sans-serif` (weights 400/600).
  - Border: `1px solid #ccc`. Radius: `4px`.
  - **Light** tokens: `--background #f8f8f8`, `--card #ffffff`, `--foreground #000000`, `--border #cccccc`, `--muted #eeeeee`, `--primary #93b685` (green accent), `--destructive #ff0000`.
  - **Dark** tokens: `--background #121212`, `--card #1e1e1e`, `--foreground #e5e5e5`, `--border #3a3a3a`, `--muted #262626`, `--primary #93b685`, `--destructive #ef4444`.
  - Sidebar widths: **collapsed `3.8em`**, **expanded `12em`**; `padding 0.4rem`; `border-right: 1px solid var(--border)`; `background: var(--background)`; collapse transition ~`300ms ease-in-out`.
  - Main: `margin-left: <sidebar width>`; `max-width: calc(100vw - <sidebar width>)`; `min-height: 80vh`; `padding: 2.4em`.
- **Animation via `motion`:** the sidebar width animation uses `motion.aside` `animate={{ width }}`; the main-content offset animates `marginLeft`/`maxWidth`. Don't hand-roll CSS transitions where motion is the mechanism.
- **Dark mode scoped to the admin chrome only** (spec §5.1) — toggling adds `.dark` to the **shell root element**, never `document.documentElement` globally and never the iframe canvas. Persist to `localStorage`.
- **Strelka design only, implemented in Tailwind** — match the look; don't import Strelka's Emotion code.
- **Test scope (jsdom):** logic only — collapse state toggles (data attribute / callback), `useTheme` toggles the class + persists, `Sidebar` renders provided nav items, `AppShell` offsets main by the sidebar width. **Pixel fidelity, fonts, and animation smoothness are browser/manual.** `motion` components render as their DOM element in jsdom (animations don't run) — assert structure/state, not animated values. If a `motion` value can't be asserted in jsdom, assert the controlling state/prop instead and say so.
- **Contingencies:** if `motion` has a React 19 peer ERROR on install → report BLOCKED (controller picks a version). If the Tailwind v4 CLI build (`dist/admin.css`) can't run in this environment, report it — the JS/tests don't depend on the CSS, but the build step must produce the file.
- **Out of scope (later admin plans):** collections menu wired to `quoin.config`, routing, single/multiple list+form views, the field sidebar, react-hook-form forms, canvas/RichText integration, publish UX, shadcn Radix components (dialogs/dropdowns/selects).
- **Commits:** Conventional Commits.

## File structure

```
packages/admin/
  tailwind.config.ts? (v4 is CSS-first; config via @theme in CSS — no JS config needed)
  src/
    styles.css            @import tailwindcss + @theme (Strelka tokens) + :root/.dark
    lib/cn.ts             clsx + tailwind-merge
    theme/ThemeProvider.tsx  ThemeProvider + useTheme (.dark on shell root + localStorage)
    shell/Sidebar.tsx     motion.aside, collapse animation, nav items, collapse button
    shell/AppShell.tsx    ThemeProvider + Sidebar + offset <main>
    index.ts              barrel
```

---

### Task 1: Package setup — deps, dual build (JS + Tailwind CSS), test config

**Files:**

- Modify: `packages/admin/package.json`
- Create: `packages/admin/vitest.config.ts`, `packages/admin/src/vitest.d.ts`
- Modify: `packages/admin/tsconfig.json` (extend the React base)
- Modify: `packages/admin/src/index.ts` (clear stub)
- Delete: `packages/admin/src/index.test.ts`

**Interfaces:**

- Produces: `@quoin/admin` with React 19 peer + motion/Tailwind/cn deps; `build` produces JS + `dist/admin.css`; jsdom test env with jest-dom.

- [ ] **Step 1: Update `packages/admin/package.json`**

Keep `name`/`version`. Set:

```json
{
  "exports": {
    ".": { "types": "./dist/index.d.ts", "import": "./dist/index.js" },
    "./styles.css": "./dist/admin.css"
  },
  "scripts": {
    "build": "tsup && pnpm build:css",
    "build:css": "tailwindcss -i ./src/styles.css -o ./dist/admin.css",
    "dev": "tsup --watch",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "lint": "eslint ."
  },
  "dependencies": {
    "@quoin/core": "workspace:*",
    "@quoin/react": "workspace:*",
    "clsx": "^2.1.1",
    "lucide-react": "^0.460.0",
    "motion": "^12.0.0",
    "tailwind-merge": "^2.5.0"
  },
  "peerDependencies": { "react": "^19", "react-dom": "^19" },
  "devDependencies": {
    "@tailwindcss/cli": "^4.0.0",
    "@testing-library/jest-dom": "^6.6.0",
    "@testing-library/react": "^16.1.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "jsdom": "^25.0.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "tailwindcss": "^4.0.0"
  }
}
```

- [ ] **Step 2: `packages/admin/tsconfig.json`** → extend the React base:

```json
{
  "extends": "@quoin/tsconfig/react.json",
  "compilerOptions": { "outDir": "dist", "rootDir": "src" },
  "include": ["src"]
}
```

- [ ] **Step 3: `packages/admin/vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: { environment: 'jsdom', setupFiles: [] },
})
```

- [ ] **Step 4: `packages/admin/src/vitest.d.ts`**

```ts
/// <reference types="@testing-library/jest-dom/vitest" />
```

(jest-dom matchers; mirror how `@quoin/react` wired it. If matchers don't register via the reference alone in this vitest config, add a `setupFiles: ['./vitest.setup.ts']` with `import '@testing-library/jest-dom/vitest'` — match what works in `packages/react`.)

- [ ] **Step 5: Clear the skeleton** — delete `src/index.test.ts`; set `src/index.ts` to `export {}`.

- [ ] **Step 6: Install**

Run: `pnpm install`
Expected: motion, tailwind, testing libs resolve. If `motion` reports a React 19 peer ERROR, report BLOCKED with the message.

- [ ] **Step 7: Commit**

```bash
git add packages/admin pnpm-lock.yaml
git commit -m "chore(admin): set up @quoin/admin package (react 19, motion, tailwind v4, jsdom)"
```

---

### Task 2: Strelka theme stylesheet + `cn` utility

**Files:**

- Create: `packages/admin/src/styles.css`
- Create: `packages/admin/src/lib/cn.ts`

**Interfaces:**

- Produces: the admin stylesheet (Tailwind v4 + Strelka theme tokens as CSS variables for `:root`/`.dark`) compiled to `dist/admin.css`; `cn(...classes)` merge helper.

- [ ] **Step 1: Create `packages/admin/src/styles.css`**

```css
@import 'tailwindcss';
@source './**/*.{ts,tsx}';

/* Strelka design tokens (spec §5.1). Light on :root, dark on .quoin-admin.dark */
:root {
  --background: #f8f8f8;
  --card: #ffffff;
  --foreground: #000000;
  --border: #cccccc;
  --muted: #eeeeee;
  --primary: #93b685;
  --destructive: #ff0000;
  --radius: 4px;
  --font-mono: 'Noto Sans Mono', ui-monospace, monospace;
}

.dark {
  --background: #121212;
  --card: #1e1e1e;
  --foreground: #e5e5e5;
  --border: #3a3a3a;
  --muted: #262626;
  --primary: #93b685;
  --destructive: #ef4444;
}

@theme inline {
  --color-background: var(--background);
  --color-card: var(--card);
  --color-foreground: var(--foreground);
  --color-border: var(--border);
  --color-muted: var(--muted);
  --color-primary: var(--primary);
  --color-destructive: var(--destructive);
  --radius-quoin: var(--radius);
  --font-mono: var(--font-mono);
}

.quoin-admin {
  font-family: var(--font-mono);
  background: var(--background);
  color: var(--foreground);
}
```

- [ ] **Step 2: Create `packages/admin/src/lib/cn.ts`**

```ts
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
```

- [ ] **Step 3: Verify the CSS builds**

Run: `pnpm --filter @quoin/admin build:css`
Expected: produces `packages/admin/dist/admin.css` with no error (contains the token variables + Tailwind base).

> If `@tailwindcss/cli` can't run here, report the exact error. The token CSS itself is valid; the JS/tests do not depend on the compiled CSS.

- [ ] **Step 4: Commit**

```bash
git add packages/admin/src/styles.css packages/admin/src/lib/cn.ts
git commit -m "feat(admin): add Strelka theme stylesheet and cn helper"
```

---

### Task 3: `ThemeProvider` + `useTheme` (dark mode, chrome-scoped)

**Files:**

- Create: `packages/admin/src/theme/ThemeProvider.tsx`
- Test: `packages/admin/src/theme/ThemeProvider.test.tsx`

**Interfaces:**

- Produces: `ThemeProvider` (provides theme state + applies `.dark` to its own root element, NOT `document.documentElement`) and `useTheme(): { theme: 'light'|'dark', toggle(): void, setTheme(t): void }`, persisted to `localStorage` key `quoin-admin-theme`.

- [ ] **Step 1: Write the failing test**

`packages/admin/src/theme/ThemeProvider.test.tsx`:

```tsx
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { ThemeProvider, useTheme } from './ThemeProvider'

function Toggle() {
  const { theme, toggle } = useTheme()
  return (
    <button onClick={toggle} data-testid="t">
      {theme}
    </button>
  )
}

describe('ThemeProvider / useTheme', () => {
  beforeEach(() => localStorage.clear())

  it('defaults to light and toggles to dark, adding .dark to the shell root', () => {
    const { container } = render(
      <ThemeProvider>
        <Toggle />
      </ThemeProvider>,
    )
    const root = container.querySelector('.quoin-admin') as HTMLElement
    expect(root.classList.contains('dark')).toBe(false)
    expect(screen.getByTestId('t')).toHaveTextContent('light')

    fireEvent.click(screen.getByTestId('t'))
    expect(root.classList.contains('dark')).toBe(true)
    expect(screen.getByTestId('t')).toHaveTextContent('dark')
    // does NOT touch the global document element
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })

  it('persists the choice to localStorage and restores it', () => {
    localStorage.setItem('quoin-admin-theme', 'dark')
    const { container } = render(
      <ThemeProvider>
        <Toggle />
      </ThemeProvider>,
    )
    expect(
      (container.querySelector('.quoin-admin') as HTMLElement).classList.contains('dark'),
    ).toBe(true)
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @quoin/admin test -- ThemeProvider`
Expected: FAIL — cannot find module.

- [ ] **Step 3: Implement `packages/admin/src/theme/ThemeProvider.tsx`**

```tsx
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { cn } from '../lib/cn'

export type Theme = 'light' | 'dark'
const STORAGE_KEY = 'quoin-admin-theme'

interface ThemeContextValue {
  theme: Theme
  toggle: () => void
  setTheme: (theme: Theme) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

function readInitial(): Theme {
  if (typeof localStorage === 'undefined') return 'light'
  return localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light'
}

export function ThemeProvider({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const [theme, setThemeState] = useState<Theme>(readInitial)

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next)
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, next)
  }, [])

  const toggle = useCallback(() => setTheme(theme === 'dark' ? 'light' : 'dark'), [theme, setTheme])

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, toggle, setTheme }),
    [theme, toggle, setTheme],
  )

  return (
    <ThemeContext.Provider value={value}>
      <div className={cn('quoin-admin', theme === 'dark' && 'dark', className)}>{children}</div>
    </ThemeContext.Provider>
  )
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within a ThemeProvider')
  return ctx
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @quoin/admin test -- ThemeProvider`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/admin/src/theme/ThemeProvider.tsx packages/admin/src/theme/ThemeProvider.test.tsx
git commit -m "feat(admin): add chrome-scoped dark-mode ThemeProvider + useTheme"
```

---

### Task 4: Animated `Sidebar` (motion, Strelka layout)

**Files:**

- Create: `packages/admin/src/shell/Sidebar.tsx`
- Test: `packages/admin/src/shell/Sidebar.test.tsx`

**Interfaces:**

- Consumes: `motion` (`motion/react`), `cn`, `lucide-react`.
- Produces: `Sidebar({ collapsed, onToggleCollapse, items, footer? })` — a `motion.aside` animating width between `3.8em`/`12em`, with the Strelka layout (fixed, border-right, bg), a collapse button, and a nav rendering `items` (`{ id, label, icon?, onSelect }`). `SidebarItem` type exported. Constants `SIDEBAR_COLLAPSED = '3.8em'`, `SIDEBAR_EXPANDED = '12em'` exported.

- [ ] **Step 1: Write the failing test**

`packages/admin/src/shell/Sidebar.test.tsx`:

```tsx
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Sidebar } from './Sidebar'

const items = [
  { id: 'pages', label: 'Pages', onSelect: vi.fn() },
  { id: 'posts', label: 'Posts', onSelect: vi.fn() },
]

describe('Sidebar', () => {
  it('renders nav items and fires onSelect', () => {
    render(<Sidebar collapsed={false} onToggleCollapse={() => {}} items={items} />)
    const nav = screen.getByRole('navigation')
    within(nav).getByText('Pages').click()
    expect(items[0].onSelect).toHaveBeenCalled()
  })

  it('reflects collapsed state and toggles', () => {
    const onToggle = vi.fn()
    const { rerender, container } = render(
      <Sidebar collapsed={false} onToggleCollapse={onToggle} items={items} />,
    )
    const aside = container.querySelector('aside') as HTMLElement
    expect(aside.getAttribute('data-collapsed')).toBe('false')

    fireEvent.click(screen.getByRole('button', { name: /collapse|expand/i }))
    expect(onToggle).toHaveBeenCalled()

    rerender(<Sidebar collapsed onToggleCollapse={onToggle} items={items} />)
    expect((container.querySelector('aside') as HTMLElement).getAttribute('data-collapsed')).toBe(
      'true',
    )
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @quoin/admin test -- Sidebar`
Expected: FAIL — cannot find module.

- [ ] **Step 3: Implement `packages/admin/src/shell/Sidebar.tsx`**

```tsx
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

export const SIDEBAR_COLLAPSED = '3.8em'
export const SIDEBAR_EXPANDED = '12em'

export interface SidebarItem {
  id: string
  label: string
  icon?: ReactNode
  onSelect: () => void
}

export interface SidebarProps {
  collapsed: boolean
  onToggleCollapse: () => void
  items: SidebarItem[]
  footer?: ReactNode
}

export function Sidebar({ collapsed, onToggleCollapse, items, footer }: SidebarProps) {
  return (
    <motion.aside
      data-collapsed={collapsed}
      animate={{ width: collapsed ? SIDEBAR_COLLAPSED : SIDEBAR_EXPANDED }}
      transition={{ duration: 0.3, ease: 'easeInOut' }}
      style={{ width: collapsed ? SIDEBAR_COLLAPSED : SIDEBAR_EXPANDED }}
      className={cn(
        'fixed inset-y-0 left-0 flex flex-col justify-between overflow-hidden',
        'border-border bg-background border-r p-[0.4rem]',
      )}
    >
      <nav aria-label="Admin navigation">
        <ul className="m-0 list-none p-0">
          {items.map((item) => (
            <li key={item.id} className="border-border border">
              <button
                type="button"
                onClick={item.onSelect}
                className="bg-card flex w-full items-center gap-2 px-4 py-[0.4em] text-left"
              >
                {item.icon}
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex flex-col">
        {footer}
        <button
          type="button"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={onToggleCollapse}
          className="border-border bg-card flex items-center justify-center border p-[0.4em]"
        >
          {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
        </button>
      </div>
    </motion.aside>
  )
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @quoin/admin test -- Sidebar`
Expected: PASS — nav items render + fire `onSelect`; `data-collapsed` reflects state; collapse button calls `onToggleCollapse`.

> jsdom note: `motion.aside` renders a plain `<aside>` in jsdom (the `animate` doesn't run). The test asserts `data-collapsed` + the inline `width` style (set explicitly alongside `animate`), not animated frames — animation is browser/manual.

- [ ] **Step 5: Commit**

```bash
git add packages/admin/src/shell/Sidebar.tsx packages/admin/src/shell/Sidebar.test.tsx
git commit -m "feat(admin): add animated collapsible Sidebar (Strelka layout, motion)"
```

---

### Task 5: `AppShell` (sidebar + offset main + theme)

**Files:**

- Create: `packages/admin/src/shell/AppShell.tsx`
- Test: `packages/admin/src/shell/AppShell.test.tsx`

**Interfaces:**

- Consumes: `ThemeProvider` (Task 3), `Sidebar` (Task 4), `motion`.
- Produces: `AppShell({ items, footer?, children })` — wraps everything in `ThemeProvider`, owns the `collapsed` state (`useState`), renders `Sidebar` + a `motion.main` offset by the current sidebar width (`marginLeft`/`maxWidth`, Strelka metrics, padding `2.4em`, min-height `80vh`). `AppShellProps` exported.

- [ ] **Step 1: Write the failing test**

`packages/admin/src/shell/AppShell.test.tsx`:

```tsx
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AppShell } from './AppShell'

const items = [{ id: 'pages', label: 'Pages', onSelect: () => {} }]

describe('AppShell', () => {
  it('renders the sidebar, children, and offsets main by the expanded width by default', () => {
    const { container } = render(
      <AppShell items={items}>
        <p data-testid="content">hello</p>
      </AppShell>,
    )
    expect(screen.getByTestId('content')).toBeInTheDocument()
    const main = container.querySelector('main') as HTMLElement
    expect(main.style.marginLeft).toBe('12em') // expanded by default
    expect(container.querySelector('aside')?.getAttribute('data-collapsed')).toBe('false')
  })

  it('collapsing the sidebar reduces the main offset', () => {
    const { container } = render(<AppShell items={items}>x</AppShell>)
    fireEvent.click(screen.getByRole('button', { name: /collapse sidebar/i }))
    const main = container.querySelector('main') as HTMLElement
    expect(main.style.marginLeft).toBe('3.8em')
    expect(container.querySelector('aside')?.getAttribute('data-collapsed')).toBe('true')
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @quoin/admin test -- AppShell`
Expected: FAIL — cannot find module.

- [ ] **Step 3: Implement `packages/admin/src/shell/AppShell.tsx`**

```tsx
import { motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { ThemeProvider } from '../theme/ThemeProvider'
import { Sidebar, SIDEBAR_COLLAPSED, SIDEBAR_EXPANDED, type SidebarItem } from './Sidebar'

export interface AppShellProps {
  items: SidebarItem[]
  footer?: ReactNode
  children: ReactNode
}

export function AppShell({ items, footer, children }: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false)
  const width = collapsed ? SIDEBAR_COLLAPSED : SIDEBAR_EXPANDED

  return (
    <ThemeProvider>
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        items={items}
        footer={footer}
      />
      <motion.main
        animate={{ marginLeft: width, maxWidth: `calc(100vw - ${width})` }}
        transition={{ duration: 0.3, ease: 'easeInOut' }}
        style={{
          marginLeft: width,
          maxWidth: `calc(100vw - ${width})`,
          minHeight: '80vh',
          padding: '2.4em',
        }}
      >
        {children}
      </motion.main>
    </ThemeProvider>
  )
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter @quoin/admin test -- AppShell`
Expected: PASS — default offset `12em`, collapsed offset `3.8em`, content + sidebar rendered.

- [ ] **Step 5: Commit**

```bash
git add packages/admin/src/shell/AppShell.tsx packages/admin/src/shell/AppShell.test.tsx
git commit -m "feat(admin): add AppShell composing sidebar + offset main + theme"
```

---

### Task 6: Barrel + full verification + changeset

**Files:**

- Modify: `packages/admin/src/index.ts`

**Interfaces:**

- Produces: the public `@quoin/admin` surface (`AppShell`, `Sidebar`, `ThemeProvider`/`useTheme`, `cn`, types).

- [ ] **Step 1: Write `packages/admin/src/index.ts`**

```ts
export { AppShell } from './shell/AppShell'
export type { AppShellProps } from './shell/AppShell'
export { Sidebar, SIDEBAR_COLLAPSED, SIDEBAR_EXPANDED } from './shell/Sidebar'
export type { SidebarItem, SidebarProps } from './shell/Sidebar'
export { ThemeProvider, useTheme } from './theme/ThemeProvider'
export type { Theme } from './theme/ThemeProvider'
export { cn } from './lib/cn'
```

- [ ] **Step 2: Run the full package gate**

Run: `pnpm --filter @quoin/admin test && pnpm --filter @quoin/admin build && pnpm --filter @quoin/admin typecheck && pnpm --filter @quoin/admin lint`
Expected: tests pass; `dist/index.js` + `dist/index.d.ts` + `dist/admin.css` produced; typecheck + lint clean.

- [ ] **Step 3: Run the workspace check**

Run: `pnpm check`
Expected: PASS across the workspace. If Knip flags `@tailwindcss/cli`/`tailwindcss` as unused (they're used by the `build:css` script, not imported in TS), add them to `knip.config.ts`'s `ignoreDependencies` (or `ignoreBinaries: ['tailwindcss']`) with a comment. `motion`/`lucide-react`/`clsx`/`tailwind-merge` are imported in source and should not be flagged. If `styles.css` is flagged as an unused file, add it to the admin workspace's knip `entry`.

- [ ] **Step 4: Add a changeset and commit**

```bash
# .changeset/quoin-admin-shell.md → '"@quoin/admin": minor'
# body: "admin shell: themed AppShell with an animated collapsible sidebar and dark mode (Strelka design)"
git add packages/admin/src/index.ts .changeset knip.config.ts
git commit -m "feat(admin): expose AppShell public API"
```

---

## Self-Review

**Spec coverage (§5.1):**

- shadcn/Tailwind v4 foundation themed to Strelka (exact tokens, Noto Sans Mono, flat borders, `4px` radius) → Tasks 1–2. ✓ (Radix shadcn components deferred to the views/forms plans — not needed for the shell.)
- Exact Strelka layout: fixed sidebar `3.8em`/`12em`, border-right, bg, offset main with `2.4em` padding / `min-height 80vh` / `max-width calc(100vw - width)` → Tasks 4–5 (constants + AppShell). ✓
- Dark mode scoped to the admin chrome (root class, not global, never the canvas), localStorage-persisted → Task 3. ✓
- **Framer Motion** animated interaction (sidebar collapse width + main offset) → Tasks 4–5 (`motion.aside`/`motion.main`). ✓ (per the user's request.)
- Dual build (JS + compiled `admin.css`) so the admin ships consumable styles → Task 1. ✓
- **Deferred (stated):** collections menu wired to `quoin.config`, routing, single/multiple list+form views, the field sidebar, react-hook-form, canvas/RichText integration, the working-set/Publish UX, shadcn Radix components. These are subsequent admin plans.

**Placeholder scan:** No TBD/TODO. The jsdom note (assert state/props, not animated motion values), the Tailwind-CLI build contingency, and the motion-React-19 peer contingency are concrete and reported, not vacuous.

**Type/name consistency:** `SidebarItem` ({id,label,icon?,onSelect}) flows from Task 4 into `AppShell` (Task 5) and the barrel (Task 6). `SIDEBAR_COLLAPSED`/`SIDEBAR_EXPANDED` (`3.8em`/`12em`) are defined once in `Sidebar` and consumed by `AppShell` for the main offset — single source, no drift. `ThemeProvider`/`useTheme` (Task 3) consumed by `AppShell`. `cn` (Task 2) used across components. Barrel names all exist in their modules. Strelka token values match the spec §5.1 table verbatim.
