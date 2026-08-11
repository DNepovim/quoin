---
name: code-guide
description: Coding style and conventions for this monorepo — package boundaries, TypeScript, the admin's Tailwind token system, the style-isolated block canvas, icons and testing. Consult when writing or reviewing code in this repo.
---

# Code Guide

Style and pattern reference for Quoin. Consult before writing or reviewing code.
The animation convention lives in `CLAUDE.md` at the repo root and is not
repeated here.

---

## Package boundaries

| Package                 | Role                                 | Constraint                               |
| ----------------------- | ------------------------------------ | ---------------------------------------- |
| `@quoin/core`           | Config schema, field types, adapters | **No React.** Must stay serializable     |
| `@quoin/react`          | Editor runtime, canvas, hooks        | Renders inside the style-isolated iframe |
| `@quoin/admin`          | Admin UI                             | Owns the Tailwind token system           |
| `@quoin/adapter-github` | Git backend                          | —                                        |
| `apps/demo`             | Example site + admin host            | Not published                            |

`core` being React-free is load-bearing, not incidental. It is why
`BlockConfig.icon` and a collection's `icon` are **strings naming an icon**
rather than components — a config must survive serialization and must work
inside the canvas iframe, which cannot receive React nodes from the admin.
Resolve names with `ConfigIcon` / `CONFIG_ICONS` from `@quoin/react`.

Imports between packages go through the package entry (`@quoin/core`), never
into another package's `src/`. Inside a package, use relative paths — there is
no path alias.

---

## TypeScript

- `interface` for object shapes and component props; `type` for unions, aliases
  and mapped types. Both are used deliberately — don't "normalise" one into the
  other.
- Named exports only. Each package re-exports its public surface from
  `src/index.ts`; anything not exported there is internal.
- `import type { … }` on type-only imports.
- Avoid `any`. Prefer modelling the type over asserting with `as`.
- Prefer `const` and immutable updates; the editor store uses Immer, so mutate
  only inside its recipes.
- Prefer early returns over nested conditionals.

---

## Comments

Comments are **welcome and expected** where they explain _why_, especially for
anything that looks like it could be simplified but can't. This codebase is full
of constraints that are invisible from the code alone — an iframe in quirks
mode, a transform that breaks `position: fixed`, a measurement that would
ratchet. Say so at the point of the decision:

```ts
// Offsets are half the button rather than a translate, because a transformed
// ancestor would make the menu's `position: fixed` backdrop resolve against it.
```

Don't narrate what the code already says. Match the density of the surrounding
file.

---

## The block canvas is style-isolated

`CanvasFrame` renders the block tree through a React portal into an **iframe**
carrying the _site's_ CSS, not the admin's. Consequences that bite:

- Tailwind classes and the admin's CSS variables **do not reach inside**. Canvas
  chrome (block controls, insert menus) is styled with **inline styles** using
  literal values that mirror the admin tokens (`#cccccc` border, `#ff0000`
  destructive, the mono stack). This is the one place hardcoded colours are
  correct.
- Anything measuring or positioning must use the element's own
  `ownerDocument` / `defaultView`, never the outer `document` or `window`.
- A src-less iframe's document is in **quirks mode**, where `document.body` is
  the scrolling element and its `scrollHeight` is floored at the viewport
  height. Measure the content wrapper instead, or the frame will grow and never
  shrink.
- Radix popovers inside the canvas must **not** be portalled — the default
  container is the outer document, but the trigger is measured in the iframe's
  coordinate space. Left in place, Radix collides against the frame's own
  viewport.

Outside the iframe, the normal admin rules apply.

---

## Admin styling

Tailwind 4 with semantic CSS variables defined in `packages/admin/src/styles.css`
and mapped through `@theme inline`: `--background`, `--card`, `--foreground`,
`--border`, `--muted`, `--primary`, `--destructive`, `--radius`. Dark mode is a
`.dark` class on the shell root.

- Use the token utilities — `border-border`, `bg-card`, `text-muted`,
  `border-destructive`. **Never hardcode hex in the admin.**
- Compose conditional classes with `cn()` from `src/lib/cn.ts` (clsx +
  tailwind-merge).
- The design is deliberately square-cornered and monospace. Don't introduce
  rounded corners or a sans stack to match some other library's defaults.
- shadcn/ui is **not** installed — only its `cn()` idiom and token naming. Radix
  primitives are used directly where a component needs real accessibility
  (`@radix-ui/react-popover`). Don't `npx shadcn add` without discussing it.
- Icons are **Phosphor** (`@phosphor-icons/react`) throughout. lucide was
  removed deliberately; don't reintroduce it.

---

## Tests

Vitest, colocated as `*.test.ts` / `*.test.tsx` beside the code they cover.
`@quoin/react` and `@quoin/admin` use jsdom + Testing Library; `@quoin/core` is
plain node.

Test behaviour through the public surface — what a user or consumer can observe
— rather than internals. Prefer roles and labels over test ids in queries.

jsdom's limits shape what is testable, and pretending otherwise produces tests
that assert nothing:

- **There is no layout.** Every measurement is `0`; `getBoundingClientRect()`
  returns zeroes. Collision detection, scroll positions and size-driven logic
  cannot be exercised — stub the measurement and assert your own branch, or
  verify it in the browser and say so in a comment.
- **No `ResizeObserver`, no `scrollIntoView`.** Guard for them in code that runs
  in tests; stub and restore them in tests that need them.
- `fireEvent` wraps in `act`; a bare `element.click()` may not flush React
  state. Use `fireEvent.click`.

When a test can only assert the shape of a thing rather than its behaviour, say
that in a comment so nobody later mistakes it for real coverage.

---

## Checks and shipping

After every task run the **`check`** skill (build, types, lint, tests, Prettier,
Knip) and fix what it finds. **`ship`** covers changesets, conventional commits
and the release flow.
