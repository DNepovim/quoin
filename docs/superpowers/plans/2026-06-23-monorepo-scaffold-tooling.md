# Monorepo Scaffold & Tooling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up the `ourcms` pnpm monorepo with Turborepo, Changesets, the full code-quality stack (ESLint, Prettier, Knip, commitlint via Husky + lint-staged), and empty-but-buildable skeletons for the six `@ourcms/*` packages, so every later package has a green, tested place to land.

**Architecture:** pnpm workspaces is the base (install/link); Turborepo orchestrates cached, affected-aware tasks; Changesets handles per-package independent semver + publish. Each package is an ESM library built with `tsup`, type-checked with `tsc`, and tested with Vitest. Shared dev tooling (TypeScript, ESLint, Prettier, Vitest, tsup, turbo) lives at the root and is hoisted.

**Tech Stack:** pnpm 10.6.5, Turborepo 2, Changesets 2, TypeScript 5.9, tsup 8, Vitest 3, ESLint 9 (flat) + typescript-eslint 8, Prettier 3, Knip 5, commitlint 19 (Conventional Commits), Husky 9, lint-staged 15, GitHub Actions.

## Global Constraints

- **Package manager:** `pnpm@10.6.5`, pinned via root `packageManager` field. Always `pnpm install --frozen-lockfile` in CI.
- **Node:** `>=22` (engines).
- **Module format:** ESM only (`"type": "module"`); packages build ESM + `.d.ts` via tsup.
- **Package scope/names:** exactly `@ourcms/core`, `@ourcms/react`, `@ourcms/admin`, `@ourcms/adapter-github`, `@ourcms/server`, `@ourcms/cli`.
- **Workspace layout:** publishable packages in `packages/*`; the single app in `apps/*` (the app itself is built in a later plan — only the workspace glob is created here).
- **Commits:** Conventional Commits, enforced by commitlint once Task 8 lands. Use conventional prefixes (`chore:`, `feat:`, `ci:`, `build:`, `docs:`, `test:`) from the very first commit.
- **Build orchestration:** Turborepo (`turbo.json`). **Not** Nx.
- **Versioning:** Changesets. **Not** semantic-release. Private packages (the app) are skipped automatically.
- **Out of scope for this plan:** `apps/web` content, any real package logic, the GitHub adapter/auth, the admin UI. Skeletons only.

---

### Task 1: Workspace root + Turborepo skeleton

**Files:**
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `.npmrc`
- Create: `.gitignore`
- Create: `tsconfig.base.json`
- Create: `turbo.json`

**Interfaces:**
- Consumes: nothing (repo already contains `docs/` and a git repo).
- Produces: root scripts `build|dev|test|typecheck|lint|format|format:check|knip|check|changeset|version-packages|release`, all delegating to `turbo` or root tools; `tsconfig.base.json` extended by every package; workspace globs `packages/*` and `apps/*`.

- [ ] **Step 1: Create `pnpm-workspace.yaml`**

```yaml
packages:
  - "packages/*"
  - "apps/*"
```

- [ ] **Step 2: Create `.npmrc`**

```ini
auto-install-peers=true
strict-peer-dependencies=false
```

- [ ] **Step 3: Create `.gitignore`**

```gitignore
node_modules/
dist/
.turbo/
coverage/
*.log
.DS_Store
.astro/
.vercel/
```

- [ ] **Step 4: Create `tsconfig.base.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "declaration": true,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "verbatimModuleSyntax": true
  }
}
```

- [ ] **Step 5: Create `turbo.json`**

```json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "build": { "dependsOn": ["^build"], "outputs": ["dist/**"] },
    "typecheck": { "dependsOn": ["^build"] },
    "test": { "dependsOn": ["^build"] },
    "lint": {},
    "dev": { "cache": false, "persistent": true }
  }
}
```

- [ ] **Step 6: Create root `package.json`**

```json
{
  "name": "ourcms",
  "private": true,
  "type": "module",
  "packageManager": "pnpm@10.6.5",
  "engines": { "node": ">=22" },
  "scripts": {
    "build": "turbo run build",
    "dev": "turbo run dev",
    "test": "turbo run test",
    "typecheck": "turbo run typecheck",
    "lint": "turbo run lint",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "knip": "knip",
    "check": "turbo run build typecheck lint test && pnpm format:check && pnpm knip",
    "changeset": "changeset",
    "version-packages": "changeset version",
    "release": "turbo run build && changeset publish"
  },
  "devDependencies": {
    "tsup": "^8.3.0",
    "turbo": "^2.3.0",
    "typescript": "^5.9.3",
    "vitest": "^3.0.0"
  }
}
```

- [ ] **Step 7: Install and verify the workspace resolves**

Run: `pnpm install`
Expected: completes without error; creates `pnpm-lock.yaml` and `node_modules/`.

- [ ] **Step 8: Verify Turborepo runs with no packages yet**

Run: `pnpm turbo run build`
Expected: exits 0 with a message that no tasks were run / no packages in scope (no error).

- [ ] **Step 9: Commit**

```bash
git add package.json pnpm-workspace.yaml .npmrc .gitignore tsconfig.base.json turbo.json pnpm-lock.yaml
git commit -m "chore: scaffold pnpm + turborepo workspace root"
```

---

### Task 2: `@ourcms/core` package skeleton (the package template)

This task establishes the exact file template every other package copies.

**Files:**
- Create: `packages/core/package.json`
- Create: `packages/core/tsconfig.json`
- Create: `packages/core/tsup.config.ts`
- Create: `packages/core/src/index.ts`
- Test: `packages/core/src/index.test.ts`

**Interfaces:**
- Consumes: `tsconfig.base.json` (Task 1); root `tsup`, `vitest`, `typescript` (Task 1).
- Produces: the package file template — `package.json` shape (name, ESM exports, `build/dev/typecheck/test/lint` scripts), `tsup.config.ts`, `tsconfig.json`, and a smoke-tested `src/index.ts` exporting `const version: string`.

- [ ] **Step 1: Write the failing test**

`packages/core/src/index.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { version } from './index'

describe('@ourcms/core', () => {
  it('exposes a package version string', () => {
    expect(version).toBe('0.0.0')
  })
})
```

- [ ] **Step 2: Create `packages/core/package.json`**

```json
{
  "name": "@ourcms/core",
  "version": "0.0.0",
  "type": "module",
  "main": "./dist/index.js",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": { "types": "./dist/index.d.ts", "import": "./dist/index.js" }
  },
  "files": ["dist"],
  "publishConfig": { "access": "public" },
  "scripts": {
    "build": "tsup",
    "dev": "tsup --watch",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "lint": "eslint ."
  }
}
```

- [ ] **Step 3: Create `packages/core/tsconfig.json`**

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": { "outDir": "dist", "rootDir": "src" },
  "include": ["src"]
}
```

- [ ] **Step 4: Create `packages/core/tsup.config.ts`**

```ts
import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  dts: true,
  clean: true,
})
```

- [ ] **Step 5: Run the test to verify it fails**

Run: `pnpm --filter @ourcms/core test`
Expected: FAIL — cannot find module `./index` (no `src/index.ts` yet).

- [ ] **Step 6: Create `packages/core/src/index.ts`**

```ts
export const version = '0.0.0'
```

- [ ] **Step 7: Run the test to verify it passes**

Run: `pnpm --filter @ourcms/core test`
Expected: PASS (1 test).

- [ ] **Step 8: Verify build and typecheck**

Run: `pnpm --filter @ourcms/core build && pnpm --filter @ourcms/core typecheck`
Expected: `dist/index.js` and `dist/index.d.ts` produced; typecheck exits 0.

- [ ] **Step 9: Commit**

```bash
git add packages/core pnpm-lock.yaml
git commit -m "feat(core): add @ourcms/core package skeleton"
```

---

### Task 3: Remaining five package skeletons

Create `react`, `admin`, `adapter-github`, `server`, `cli`. Every package uses **identical** `tsconfig.json`, `tsup.config.ts`, `src/index.ts`, and `src/index.test.ts` files to `@ourcms/core` (Task 2, Steps 1, 3, 4, 6) — copy them verbatim into each package directory. Only `package.json` differs per package (the `name` field). The `scripts` block in every `package.json` is identical to core's (Task 2, Step 2).

**Files:**
- Create (×5): `packages/<pkg>/package.json`, `packages/<pkg>/tsconfig.json`, `packages/<pkg>/tsup.config.ts`, `packages/<pkg>/src/index.ts`, `packages/<pkg>/src/index.test.ts`

where `<pkg>` ∈ `react`, `admin`, `adapter-github`, `server`, `cli`.

**Interfaces:**
- Consumes: the package template from Task 2.
- Produces: five more buildable, smoke-tested ESM packages with the exact names `@ourcms/react`, `@ourcms/admin`, `@ourcms/adapter-github`, `@ourcms/server`, `@ourcms/cli`.

- [ ] **Step 1: Create the five `package.json` files**

`packages/react/package.json`, `packages/admin/package.json`, `packages/adapter-github/package.json`, `packages/server/package.json`, `packages/cli/package.json`: each is **byte-for-byte the core `package.json` (Task 2, Step 2) with the `name` field changed** to, respectively:

```
@ourcms/react
@ourcms/admin
@ourcms/adapter-github
@ourcms/server
@ourcms/cli
```

- [ ] **Step 2: Copy the template files into each of the five packages**

For each `<pkg>` in `react admin adapter-github server cli`, create:
- `packages/<pkg>/tsconfig.json` — identical to `packages/core/tsconfig.json`
- `packages/<pkg>/tsup.config.ts` — identical to `packages/core/tsup.config.ts`
- `packages/<pkg>/src/index.ts` — identical to `packages/core/src/index.ts` (`export const version = '0.0.0'`)
- `packages/<pkg>/src/index.test.ts` — identical to `packages/core/src/index.test.ts`, except change the `describe` label from `'@ourcms/core'` to `'@ourcms/<pkg>'`.

- [ ] **Step 3: Install so pnpm picks up the new workspace packages**

Run: `pnpm install`
Expected: lockfile updates; six workspace packages now resolved.

- [ ] **Step 4: Run all tests across the workspace**

Run: `pnpm turbo run test`
Expected: PASS — 6 packages, 1 test each.

- [ ] **Step 5: Build and typecheck the whole workspace**

Run: `pnpm turbo run build typecheck`
Expected: all six packages produce `dist/` and typecheck clean.

- [ ] **Step 6: Commit**

```bash
git add packages pnpm-lock.yaml
git commit -m "feat: add react, admin, adapter-github, server, cli package skeletons"
```

---

### Task 4: ESLint (flat config)

**Files:**
- Create: `eslint.config.js`
- Modify: root `package.json` (add ESLint devDeps + root `lint`/`lint:fix` scripts)

**Interfaces:**
- Consumes: the six packages' `lint` scripts (`eslint .`) from Tasks 2–3.
- Produces: a workspace ESLint flat config ignoring build output; `pnpm turbo run lint` green.

- [ ] **Step 1: Add ESLint devDependencies to root `package.json`**

Add to root `devDependencies`:

```json
"@eslint/js": "^9.39.1",
"eslint": "^9.39.1",
"eslint-config-prettier": "^9.1.0",
"typescript-eslint": "^8.47.0"
```

Add to root `scripts`:

```json
"lint:fix": "turbo run lint -- --fix"
```

- [ ] **Step 2: Create `eslint.config.js`**

```js
import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import prettier from 'eslint-config-prettier'

export default tseslint.config(
  { ignores: ['**/dist/**', '**/node_modules/**', '**/.turbo/**', '**/.astro/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  prettier,
)
```

- [ ] **Step 3: Install**

Run: `pnpm install`
Expected: ESLint and plugins installed.

- [ ] **Step 4: Run lint across the workspace**

Run: `pnpm turbo run lint`
Expected: PASS — no errors across all six packages.

- [ ] **Step 5: Verify ESLint actually catches a violation (sanity check)**

Temporarily add `const _unused: number = 1` to `packages/core/src/index.ts`, then run `pnpm --filter @ourcms/core lint`.
Expected: FAIL with `@typescript-eslint/no-unused-vars`. Then **remove the line** and re-run; Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add eslint.config.js package.json pnpm-lock.yaml
git commit -m "build: add eslint flat config across the workspace"
```

---

### Task 5: Prettier

**Files:**
- Create: `prettier.config.js`
- Create: `.prettierignore`
- Modify: root `package.json` (add Prettier devDep)

**Interfaces:**
- Consumes: nothing new.
- Produces: `pnpm format:check` green; `eslint-config-prettier` (Task 4) already disables conflicting style rules.

- [ ] **Step 1: Add Prettier devDependency to root `package.json`**

Add to root `devDependencies`:

```json
"prettier": "^3.6.2"
```

- [ ] **Step 2: Create `prettier.config.js`**

```js
export default {
  semi: false,
  singleQuote: true,
  trailingComma: 'all',
  printWidth: 100,
}
```

- [ ] **Step 3: Create `.prettierignore`**

```gitignore
dist
node_modules
.turbo
pnpm-lock.yaml
.astro
.vercel
```

- [ ] **Step 4: Install**

Run: `pnpm install`
Expected: Prettier installed.

- [ ] **Step 5: Format the repo, then verify the check passes**

Run: `pnpm format && pnpm format:check`
Expected: `format` rewrites files to the chosen style; `format:check` then exits 0 ("All matched files use Prettier code style!").

- [ ] **Step 6: Re-run lint to confirm no Prettier/ESLint conflicts**

Run: `pnpm turbo run lint`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add prettier.config.js .prettierignore package.json pnpm-lock.yaml
git commit -m "build: add prettier and format the repo"
```

---

### Task 6: Knip

**Files:**
- Create: `knip.config.ts`
- Modify: root `package.json` (add Knip devDep)

**Interfaces:**
- Consumes: package entry points (`src/index.ts`) and `tsup.config.ts` from Tasks 2–3.
- Produces: `pnpm knip` reporting zero unused files/deps/exports.

- [ ] **Step 1: Add Knip devDependency to root `package.json`**

Add to root `devDependencies`:

```json
"knip": "^5.85.0"
```

- [ ] **Step 2: Create `knip.config.ts`**

```ts
import type { KnipConfig } from 'knip'

const config: KnipConfig = {
  workspaces: {
    '.': {
      entry: ['eslint.config.js', 'prettier.config.js', 'knip.config.ts'],
      project: ['*.{js,ts}'],
    },
    'packages/*': {
      entry: ['src/index.ts', 'tsup.config.ts'],
      project: ['src/**/*.ts'],
    },
  },
  ignoreDependencies: ['turbo'],
}

export default config
```

- [ ] **Step 3: Install**

Run: `pnpm install`
Expected: Knip installed.

- [ ] **Step 4: Run Knip**

Run: `pnpm knip`
Expected: exits 0 — "No issues found" (the `version` export is the package entry; tests are detected automatically by Knip's Vitest plugin).

> If Knip flags the `version` export as unused: that is expected for a stub. Add `"includeEntryExports": false` is already the default — instead confirm `src/index.ts` is listed under `entry`. The export is the public API of the entry file, which Knip does not report. If a false positive remains for these stubs, add the specific export to an `ignoreExportsUsedInFile`-style allowance is NOT needed; leave config as written and proceed — real exports arrive in later plans.

- [ ] **Step 5: Commit**

```bash
git add knip.config.ts package.json pnpm-lock.yaml
git commit -m "build: add knip dead-code and unused-dependency checks"
```

---

### Task 7: Changesets

**Files:**
- Create: `.changeset/config.json`
- Create: `.changeset/README.md` (created by `changeset init`)
- Modify: root `package.json` (add Changesets devDep)

**Interfaces:**
- Consumes: the six public packages (Tasks 2–3).
- Produces: working `pnpm changeset`, `pnpm version-packages`, `pnpm release`; per-package independent semver; private packages skipped.

- [ ] **Step 1: Add Changesets devDependency and install**

Add to root `devDependencies`:

```json
"@changesets/cli": "^2.27.0"
```

Run: `pnpm install`
Expected: Changesets CLI installed.

- [ ] **Step 2: Initialize Changesets**

Run: `pnpm changeset init`
Expected: creates `.changeset/config.json` and `.changeset/README.md`.

- [ ] **Step 3: Overwrite `.changeset/config.json`**

```json
{
  "$schema": "https://unpkg.com/@changesets/config@3.0.0/schema.json",
  "changelog": "@changesets/cli/changelog",
  "commit": false,
  "fixed": [],
  "linked": [],
  "access": "public",
  "baseBranch": "main",
  "updateInternalDependencies": "patch",
  "ignore": []
}
```

- [ ] **Step 4: Verify Changesets sees the packages**

Run: `pnpm changeset status --since=HEAD`
Expected: exits without error and reports "No changesets present" (or lists none) — confirming it can read the workspace and finds the six packages eligible.

- [ ] **Step 5: Commit**

```bash
git add .changeset package.json pnpm-lock.yaml
git commit -m "build: configure changesets for per-package versioning"
```

---

### Task 8: commitlint + Husky + lint-staged

**Files:**
- Create: `commitlint.config.js`
- Create: `.husky/pre-commit`
- Create: `.husky/commit-msg`
- Modify: root `package.json` (add devDeps, `prepare` script, `lint-staged` config)

**Interfaces:**
- Consumes: ESLint (Task 4), Prettier (Task 5).
- Produces: pre-commit runs lint-staged (eslint --fix + prettier on staged files); commit-msg runs commitlint (Conventional Commits) — enforced for all subsequent commits.

- [ ] **Step 1: Add devDependencies, `prepare` script, and `lint-staged` config to root `package.json`**

Add to root `devDependencies`:

```json
"@commitlint/cli": "^19.5.0",
"@commitlint/config-conventional": "^19.5.0",
"husky": "^9.1.0",
"lint-staged": "^15.2.0"
```

Add to root `scripts`:

```json
"prepare": "husky"
```

Add a top-level `lint-staged` key to root `package.json`:

```json
"lint-staged": {
  "*.{ts,tsx,js,cjs,mjs}": ["eslint --fix", "prettier --write"],
  "*.{json,md,yaml,yml}": ["prettier --write"]
}
```

- [ ] **Step 2: Install (runs `prepare`, creating `.husky/`)**

Run: `pnpm install`
Expected: Husky installs git hooks; `.husky/` directory created.

- [ ] **Step 3: Create `commitlint.config.js`**

```js
export default { extends: ['@commitlint/config-conventional'] }
```

- [ ] **Step 4: Create `.husky/pre-commit`**

```sh
pnpm lint-staged
```

- [ ] **Step 5: Create `.husky/commit-msg`**

```sh
pnpm commitlint --edit "$1"
```

- [ ] **Step 6: Verify commitlint rejects a bad message**

Run: `echo "bad message" | pnpm commitlint`
Expected: FAIL — errors about missing type / subject (Conventional Commits violation).

- [ ] **Step 7: Verify commitlint accepts a good message**

Run: `echo "chore: valid message" | pnpm commitlint`
Expected: exits 0 (no output).

- [ ] **Step 8: Commit (now exercising the hooks)**

```bash
git add commitlint.config.js .husky package.json pnpm-lock.yaml
git commit -m "build: enforce conventional commits via commitlint, husky, lint-staged"
```
Expected: pre-commit lint-staged passes; commit-msg commitlint passes; commit succeeds.

---

### Task 9: CI + release workflows

**Files:**
- Create: `.github/workflows/ci.yml`
- Create: `.github/workflows/release.yml`

**Interfaces:**
- Consumes: root scripts (Task 1), Changesets config (Task 7).
- Produces: PR/push CI running build+typecheck+lint+test+format+knip; a release workflow that version-bumps/publishes via the Changesets action.

- [ ] **Step 1: Create `.github/workflows/ci.yml`**

```yaml
name: CI
on:
  push:
    branches: [main]
  pull_request:
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with:
          version: 10.6.5
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm turbo run build typecheck lint test
      - run: pnpm format:check
      - run: pnpm knip
```

- [ ] **Step 2: Create `.github/workflows/release.yml`**

```yaml
name: Release
on:
  push:
    branches: [main]
permissions:
  contents: write
  pull-requests: write
  id-token: write
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with:
          version: 10.6.5
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm
          registry-url: https://registry.npmjs.org
      - run: pnpm install --frozen-lockfile
      - uses: changesets/action@v1
        with:
          publish: pnpm release
          version: pnpm version-packages
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
          NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}
```

- [ ] **Step 3: Validate the workflow YAML parses**

Run: `pnpm dlx js-yaml .github/workflows/ci.yml > /dev/null && pnpm dlx js-yaml .github/workflows/release.yml > /dev/null && echo OK`
Expected: prints `OK` (both files are valid YAML).

- [ ] **Step 4: Commit**

```bash
git add .github
git commit -m "ci: add turbo verification and changesets release workflows"
```

---

### Task 10: Root README + full verification

**Files:**
- Create: `README.md`
- Modify: none (verification task)

**Interfaces:**
- Consumes: everything above.
- Produces: a documented entry point and a single green `pnpm check`.

- [ ] **Step 1: Create `README.md`**

````markdown
# OurCMS

Git-based CMS + React visual editor. pnpm + Turborepo monorepo.

See the design spec: `docs/superpowers/specs/2026-06-23-git-cms-visual-editor-design.md`.

## Packages

| Package | Purpose |
| --- | --- |
| `@ourcms/core` | Framework-neutral content model, schema, adapter/auth interfaces |
| `@ourcms/react` | `useField`/`useBlock` runtime, edit context, iframe canvas host |
| `@ourcms/admin` | Admin SPA / editor UI (shadcn) |
| `@ourcms/adapter-github` | GitHub adapter (client + server halves) |
| `@ourcms/server` | Mountable backend handlers (auth + adapter server half) |
| `@ourcms/cli` | Scaffolding + codegen |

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
````

- [ ] **Step 2: Run the full check pipeline**

Run: `pnpm check`
Expected: PASS — `turbo run build typecheck lint test` all green, `format:check` clean, `knip` clean.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: add root readme and verify the full check pipeline"
```

---

## Self-Review

**Spec coverage (against §3.1, §3.1.1, §3.4):**
- pnpm workspaces → Task 1. Turborepo → Task 1. ✓
- Six `@ourcms/*` package skeletons with correct names → Tasks 2–3. ✓
- `apps/*` workspace glob present, app deferred → Task 1 (glob) + noted out-of-scope. ✓
- Changesets per-package semver → Task 7. ✓
- ESLint → Task 4; Prettier → Task 5; Knip → Task 6. ✓
- commitlint + Conventional Commits + Husky + lint-staged → Task 8. ✓
- CI runs `turbo run build typecheck lint test` + format + knip; release via Changesets action → Task 9. ✓
- `apps/web` from astro-starter: intentionally **deferred to its own plan** (§11 step 5). Not a gap.

**Placeholder scan:** No TBD/TODO/"handle edge cases". The one prose note (Task 6, Step 4) gives concrete guidance for a known Knip stub edge and resolves to "leave config as written and proceed." Acceptable.

**Type/name consistency:** Package names are identical everywhere (`@ourcms/<pkg>`). The `version` export and its test are consistent across Tasks 2–3. Root scripts referenced in Task 9/10 (`check`, `format:check`, `knip`, `release`, `version-packages`) all exist as of Task 1/4/5/6/7.
