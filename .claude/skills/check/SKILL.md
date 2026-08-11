---
name: check
description: Run the full static-check suite for this monorepo — build, typecheck, lint, tests, Prettier and Knip — and fix any failures. Use when asked to check, verify, or QA the code (e.g. "run the checks", "is it clean?", before committing or shipping).
---

# Checks

Run everything, then fix until it passes. `pnpm check` is exactly what CI runs
(`.github/workflows/ci.yml`), and it fails fast — when something breaks, run the
pieces individually so you see every problem at once.

```bash
pnpm check   # turbo run build typecheck lint test && pnpm format:check && pnpm knip
```

| Check     | Command                    | Auto-fix        |
| --------- | -------------------------- | --------------- |
| Build     | `pnpm turbo run build`     | manual          |
| Types     | `pnpm turbo run typecheck` | manual          |
| Lint      | `pnpm turbo run lint`      | `pnpm lint:fix` |
| Tests     | `pnpm turbo run test`      | manual          |
| Format    | `pnpm format:check`        | `pnpm format`   |
| Dead code | `pnpm knip`                | manual          |

Turbo caches aggressively and prints a lot. When you only care about failures:

```bash
pnpm turbo run build typecheck lint test --output-logs=errors-only
```

## Build before you check — the sharpest edge here

Packages consume each other's built `dist/`, not source: `@quoin/react` imports
`@quoin/core`, `@quoin/admin` imports both, and `apps/demo` imports
`@quoin/admin`. A change to a lower package is invisible above it until rebuilt:

```bash
pnpm --filter @quoin/core build
pnpm --filter @quoin/react build
pnpm --filter @quoin/admin build
```

Symptoms of forgetting: a brand-new export is "not a function" in another
package's tests, or the demo app in the browser still shows the old behaviour
after an obviously-correct edit.

`pnpm turbo run test` and `typecheck` handle this for you (both `dependsOn:
["^build"]`), but a targeted `pnpm --filter <pkg> exec vitest run` does **not**
— rebuild first.

## How to fix

1. **Prettier** — `pnpm format`. Config is `@quoin/prettier-config`: no
   semicolons, single quotes, trailing commas, width 100, sorted imports. Never
   hand-format. `prettier-plugin-tailwindcss` must stay last in the plugin list,
   or class sorting silently stops.
2. **ESLint** — `pnpm lint:fix` for the auto-fixable rules, then hand-fix the
   rest. Don't silence a rule with a disable comment to make the suite pass.
3. **TypeScript** — each package runs `tsc --noEmit` against its own config,
   extending `@quoin/tsconfig`. A type error in a consumer is often a stale
   `dist` (see above). Fix at the source — no `any`, no `as`, no `@ts-ignore`.
4. **Tests** — Vitest, colocated as `*.test.ts` / `*.test.tsx`. `@quoin/react`
   and `@quoin/admin` run in jsdom with Testing Library; `@quoin/core` is plain
   node. A failing test is a finding, not an obstacle.
5. **Knip** — `knip.config.ts` declares entry points per workspace. Fix by
   deleting unused files, un-`export`ing internal-only symbols, or removing
   unused deps. Dependencies referenced only as strings (the Prettier plugins)
   can't be traced — add them to `ignoreDependencies` rather than removing them.
   The "Configuration hints (Remove redundant entry pattern)" output is advisory
   noise and does not fail the run.

## Known baseline failure

`packages/admin/src/theme/ThemeProvider.test.tsx` has two tests failing with
`Cannot read properties of undefined (reading 'clear')` on `localStorage` — the
file's jsdom environment isn't being applied. This predates current work.

So `pnpm check` cannot currently exit 0. The bar is **2 failed / rest passing,
with no new failures**. Confirm that's still the shape before reporting:

```bash
pnpm --filter @quoin/admin exec vitest run 2>&1 | grep -E "×|Tests "
```

Never report the suite as green while these are red — say what failed and that
it's the known baseline. **Delete this section once the two tests pass.**

## Done criterion

Everything passes except the known baseline above. Report briefly what each
check found and what you changed. If something couldn't be fixed, say which and
why rather than glossing over it.
