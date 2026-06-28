# Quoin

Git-based CMS + React visual editor. pnpm + Turborepo monorepo.

See the design spec: `docs/superpowers/specs/2026-06-23-git-cms-visual-editor-design.md`.

## Packages

| Package                  | Purpose                                                          |
| ------------------------ | ---------------------------------------------------------------- |
| `@quoin/core`            | Framework-neutral content model, schema, adapter/auth interfaces |
| `@quoin/react`           | `useField`/`useBlock` runtime, edit context, iframe canvas host  |
| `@quoin/admin`           | Admin SPA / editor UI (shadcn)                                   |
| `@quoin/adapter-github`  | GitHub adapter (client + server halves)                          |
| `@quoin/server`          | Mountable backend handlers (auth + adapter server half)          |
| `@quoin/cli`             | Scaffolding + codegen                                            |
| `@quoin/tsconfig`        | Shared TypeScript bases (base/react/astro)                       |
| `@quoin/eslint-config`   | Shared ESLint flat-config presets                                |
| `@quoin/prettier-config` | Shared Prettier config                                           |

`apps/web` (added in a later plan) is the example site + project promo/docs page.

## Develop

```bash
pnpm install
pnpm build        # turbo run build (cached, affected-aware)
pnpm test         # turbo run test
pnpm check        # build + typecheck + lint + test + format:check + knip
pnpm changeset    # record a version bump for changed packages
```

Commits follow [Conventional Commits](https://www.conventionalcommits.org/) (enforced by commitlint).
