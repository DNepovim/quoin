# Monorepo Scaffold & Tooling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up the `quoin` pnpm monorepo with Turborepo, Changesets, the full code-quality stack (ESLint, Prettier, Knip, commitlint via Husky + lint-staged), the three shared **config packages** (`@quoin/tsconfig`, `@quoin/eslint-config`, `@quoin/prettier-config`) built first, and empty-but-buildable skeletons for the six runtime `@quoin/*` packages — so every later package has a green, tested place to land.

**Architecture:** pnpm workspaces is the base (install/link); Turborepo orchestrates cached, affected-aware tasks; Changesets handles per-package independent semver + publish. The three config packages hold the actual TS/ESLint/Prettier rules and are **dogfooded** — the monorepo's root `tsconfig.base.json` / `eslint.config.js` / `prettier.config.js` are thin re-exports of them, exactly as an end user would consume them. Each runtime package is an ESM library built with `tsup`, type-checked with `tsc`, and tested with Vitest.

**Tech Stack:** pnpm 10.6.5, Turborepo 2, Changesets 2, TypeScript 5.9, tsup 8, Vitest 3, ESLint 9 (flat) + typescript-eslint 8, Prettier 3, Knip 5, commitlint 19 (Conventional Commits), Husky 9, lint-staged 15, GitHub Actions.

## Global Constraints

- **Package manager:** `pnpm@10.6.5`, pinned via root `packageManager` field. Always `pnpm install --frozen-lockfile` in CI.
- **Node:** `>=22` (engines).
- **Module format:** ESM only (`"type": "module"`); runtime packages build ESM + `.d.ts` via tsup. Config packages ship source files directly (no build).
- **Runtime package names:** exactly `@quoin/core`, `@quoin/react`, `@quoin/admin`, `@quoin/adapter-github`, `@quoin/server`, `@quoin/cli`.
- **Config package names:** exactly `@quoin/tsconfig`, `@quoin/eslint-config`, `@quoin/prettier-config`. They live under `packages/config/*`, are **published** (`publishConfig.access: public`), and are dogfooded by the root configs.
- **Workspace layout:** publishable packages in `packages/*` (config packages in `packages/config/*`); the single app in `apps/*` (built in a later plan — only the workspace glob is created here).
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
- Create: `turbo.json`

**Interfaces:**

- Consumes: nothing (repo already contains `docs/` and a git repo).
- Produces: root scripts `build|dev|test|typecheck|lint|format|format:check|knip|check|changeset|version-packages|release`, all delegating to `turbo` or root tools; workspace globs `packages/*`, `packages/config/*`, `apps/*`. (Root `tsconfig.base.json`/`eslint.config.js`/`prettier.config.js` are intentionally created in Task 3, after the config packages they re-export exist.)

- [ ] **Step 1: Create `pnpm-workspace.yaml`**

```yaml
packages:
  - 'packages/*'
  - 'packages/config/*'
  - 'apps/*'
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

- [ ] **Step 4: Create `turbo.json`**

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

- [ ] **Step 5: Create root `package.json`**

```json
{
  "name": "quoin",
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
    "lint:fix": "turbo run lint -- --fix",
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

- [ ] **Step 6: Install and verify the workspace resolves**

Run: `pnpm install`
Expected: completes without error; creates `pnpm-lock.yaml` and `node_modules/`.

- [ ] **Step 7: Verify Turborepo runs with no packages yet**

Run: `pnpm turbo run build`
Expected: exits 0 with a message that no tasks were run / no packages in scope (no error).

- [ ] **Step 8: Commit**

```bash
git add package.json pnpm-workspace.yaml .npmrc .gitignore turbo.json pnpm-lock.yaml
git commit -m "chore: scaffold pnpm + turborepo workspace root"
```

---

### Task 2: Shared config packages (`@quoin/tsconfig`, `@quoin/eslint-config`, `@quoin/prettier-config`)

Built **first** because every later package extends them. These ship source files directly — no build step, no Vitest.

**Files:**

- Create: `packages/config/tsconfig/package.json`, `.../base.json`, `.../react.json`, `.../astro.json`
- Create: `packages/config/eslint-config/package.json`, `.../index.js`
- Create: `packages/config/prettier-config/package.json`, `.../index.js`

**Interfaces:**

- Consumes: nothing (leaf packages).
- Produces:
  - `@quoin/tsconfig` exposing `./base.json`, `./react.json`, `./astro.json`.
  - `@quoin/eslint-config` default-exporting a flat-config array (`base`); also named exports `base` and `react`.
  - `@quoin/prettier-config` default-exporting a Prettier config object (with plugins).

- [ ] **Step 1: Create `packages/config/tsconfig/package.json`**

```json
{
  "name": "@quoin/tsconfig",
  "version": "0.0.0",
  "publishConfig": { "access": "public" },
  "files": ["base.json", "react.json", "astro.json"],
  "exports": {
    "./base.json": "./base.json",
    "./react.json": "./react.json",
    "./astro.json": "./astro.json"
  }
}
```

- [ ] **Step 2: Create `packages/config/tsconfig/base.json`**

```json
{
  "$schema": "https://json.schemastore.org/tsconfig",
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": ["ES2022"],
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

- [ ] **Step 3: Create `packages/config/tsconfig/react.json`**

```json
{
  "extends": "./base.json",
  "compilerOptions": {
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "jsx": "react-jsx"
  }
}
```

- [ ] **Step 4: Create `packages/config/tsconfig/astro.json`**

```json
{
  "extends": "./base.json",
  "compilerOptions": {
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "jsx": "preserve"
  }
}
```

- [ ] **Step 5: Create `packages/config/eslint-config/package.json`**

```json
{
  "name": "@quoin/eslint-config",
  "version": "0.0.0",
  "type": "module",
  "main": "./index.js",
  "exports": { ".": "./index.js" },
  "files": ["index.js"],
  "publishConfig": { "access": "public" },
  "dependencies": {
    "@eslint/js": "^9.39.1",
    "eslint-config-prettier": "^9.1.0",
    "typescript-eslint": "^8.47.0"
  },
  "peerDependencies": { "eslint": "^9" }
}
```

- [ ] **Step 6: Create `packages/config/eslint-config/index.js`**

```js
import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import tseslint from 'typescript-eslint'

export const base = tseslint.config(
  { ignores: ['**/dist/**', '**/node_modules/**', '**/.turbo/**', '**/.astro/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  prettier,
)

// `react` currently equals `base`; React/hooks rules are layered on when
// @quoin/react is implemented in a later plan.
export const react = base

export default base
```

- [ ] **Step 7: Create `packages/config/prettier-config/package.json`**

```json
{
  "name": "@quoin/prettier-config",
  "version": "0.0.0",
  "type": "module",
  "main": "./index.js",
  "exports": { ".": "./index.js" },
  "files": ["index.js"],
  "publishConfig": { "access": "public" },
  "dependencies": {
    "@ianvs/prettier-plugin-sort-imports": "^4.7.0",
    "prettier-plugin-astro": "^0.14.1",
    "prettier-plugin-tailwindcss": "^0.6.14"
  },
  "peerDependencies": { "prettier": "^3" }
}
```

- [ ] **Step 8: Create `packages/config/prettier-config/index.js`**

```js
/** @type {import("prettier").Config} */
export default {
  semi: false,
  singleQuote: true,
  trailingComma: 'all',
  printWidth: 100,
  // prettier-plugin-tailwindcss MUST be last.
  plugins: [
    '@ianvs/prettier-plugin-sort-imports',
    'prettier-plugin-astro',
    'prettier-plugin-tailwindcss',
  ],
  overrides: [{ files: '*.astro', options: { parser: 'astro' } }],
}
```

- [ ] **Step 9: Install so pnpm links the config packages**

Run: `pnpm install`
Expected: lockfile updates; three config packages resolved with their dependencies.

- [ ] **Step 10: Commit**

```bash
git add packages/config pnpm-lock.yaml
git commit -m "feat: add @quoin/tsconfig, @quoin/eslint-config, @quoin/prettier-config"
```

---

### Task 3: Wire the root configs to the config packages (dogfooding)

**Files:**

- Create: `tsconfig.base.json`
- Create: `eslint.config.js`
- Create: `prettier.config.js`
- Create: `.prettierignore`
- Modify: root `package.json` (add `eslint`, `prettier`, and the three workspace config packages as devDeps)

**Interfaces:**

- Consumes: the three packages from Task 2.
- Produces: `tsconfig.base.json` (extends `@quoin/tsconfig/base.json`) extended by every runtime package; root ESLint flat config and Prettier config that re-export the packages; `pnpm format`/`format:check` operational.

- [ ] **Step 1: Add devDependencies to root `package.json`**

Add to root `devDependencies`:

```json
"@quoin/eslint-config": "workspace:*",
"@quoin/prettier-config": "workspace:*",
"@quoin/tsconfig": "workspace:*",
"eslint": "^9.39.1",
"prettier": "^3.6.2"
```

- [ ] **Step 2: Create `tsconfig.base.json` (thin re-export)**

```json
{
  "extends": "@quoin/tsconfig/base.json"
}
```

- [ ] **Step 3: Create `eslint.config.js` (thin re-export)**

```js
export { default } from '@quoin/eslint-config'
```

- [ ] **Step 4: Create `prettier.config.js` (thin re-export)**

```js
export { default } from '@quoin/prettier-config'
```

- [ ] **Step 5: Create `.prettierignore`**

```gitignore
dist
node_modules
.turbo
pnpm-lock.yaml
.astro
.vercel
```

- [ ] **Step 6: Install**

Run: `pnpm install`
Expected: `eslint`, `prettier`, and the three workspace config packages linked at the root.

- [ ] **Step 7: Verify ESLint loads the shared config**

Run: `pnpm exec eslint --inspect-config eslint.config.js` (or `pnpm exec eslint .`)
Expected: ESLint resolves the flat config without error (no files to lint yet → exits 0).

- [ ] **Step 8: Verify Prettier loads the shared config and format the repo**

Run: `pnpm format && pnpm format:check`
Expected: `format` rewrites existing files (JSON/JS/MD) to the shared style; `format:check` then exits 0 ("All matched files use Prettier code style!").

- [ ] **Step 9: Commit**

```bash
git add tsconfig.base.json eslint.config.js prettier.config.js .prettierignore package.json pnpm-lock.yaml
git commit -m "build: dogfood @quoin config packages from root tsconfig/eslint/prettier"
```

---

### Task 4: `@quoin/core` package skeleton (the runtime package template)

This task establishes the exact file template every other runtime package copies.

**Files:**

- Create: `packages/core/package.json`
- Create: `packages/core/tsconfig.json`
- Create: `packages/core/tsup.config.ts`
- Create: `packages/core/src/index.ts`
- Test: `packages/core/src/index.test.ts`

**Interfaces:**

- Consumes: `tsconfig.base.json` (Task 3); root `tsup`, `vitest`, `typescript`, `eslint` (Tasks 1, 3).
- Produces: the runtime-package file template — `package.json` shape (name, ESM exports, `build/dev/typecheck/test/lint` scripts), `tsup.config.ts`, `tsconfig.json` (extends `../../tsconfig.base.json`), and a smoke-tested `src/index.ts` exporting `const version: string`.

- [ ] **Step 1: Write the failing test**

`packages/core/src/index.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { version } from './index'

describe('@quoin/core', () => {
  it('exposes a package version string', () => {
    expect(version).toBe('0.0.0')
  })
})
```

- [ ] **Step 2: Create `packages/core/package.json`**

```json
{
  "name": "@quoin/core",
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

Run: `pnpm --filter @quoin/core test`
Expected: FAIL — cannot find module `./index` (no `src/index.ts` yet).

- [ ] **Step 6: Create `packages/core/src/index.ts`**

```ts
export const version = '0.0.0'
```

- [ ] **Step 7: Run the test to verify it passes**

Run: `pnpm --filter @quoin/core test`
Expected: PASS (1 test).

- [ ] **Step 8: Verify build, typecheck, and lint**

Run: `pnpm --filter @quoin/core build && pnpm --filter @quoin/core typecheck && pnpm --filter @quoin/core lint`
Expected: `dist/index.js` + `dist/index.d.ts` produced; typecheck exits 0; lint exits 0.

- [ ] **Step 9: Commit**

```bash
git add packages/core pnpm-lock.yaml
git commit -m "feat(core): add @quoin/core package skeleton"
```

---

### Task 5: Remaining five runtime package skeletons

Create `react`, `admin`, `adapter-github`, `server`, `cli`. Every package uses **identical** `tsconfig.json`, `tsup.config.ts`, `src/index.ts`, and `src/index.test.ts` files to `@quoin/core` (Task 4, Steps 1, 3, 4, 6) — copy them verbatim into each package directory. Only `package.json` differs per package (the `name` field). The `scripts` block in every `package.json` is identical to core's (Task 4, Step 2).

**Files:**

- Create (×5): `packages/<pkg>/package.json`, `packages/<pkg>/tsconfig.json`, `packages/<pkg>/tsup.config.ts`, `packages/<pkg>/src/index.ts`, `packages/<pkg>/src/index.test.ts`

where `<pkg>` ∈ `react`, `admin`, `adapter-github`, `server`, `cli`.

**Interfaces:**

- Consumes: the runtime-package template from Task 4.
- Produces: five more buildable, smoke-tested ESM packages with the exact names `@quoin/react`, `@quoin/admin`, `@quoin/adapter-github`, `@quoin/server`, `@quoin/cli`.

- [ ] **Step 1: Create the five `package.json` files**

Each is **byte-for-byte the core `package.json` (Task 4, Step 2) with the `name` field changed** to, respectively: `@quoin/react`, `@quoin/admin`, `@quoin/adapter-github`, `@quoin/server`, `@quoin/cli`.

- [ ] **Step 2: Copy the template files into each of the five packages**

For each `<pkg>` in `react admin adapter-github server cli`, create:

- `packages/<pkg>/tsconfig.json` — identical to `packages/core/tsconfig.json`
- `packages/<pkg>/tsup.config.ts` — identical to `packages/core/tsup.config.ts`
- `packages/<pkg>/src/index.ts` — identical to `packages/core/src/index.ts` (`export const version = '0.0.0'`)
- `packages/<pkg>/src/index.test.ts` — identical to `packages/core/src/index.test.ts`, except change the `describe` label from `'@quoin/core'` to `'@quoin/<pkg>'`.

- [ ] **Step 3: Install so pnpm picks up the new workspace packages**

Run: `pnpm install`
Expected: lockfile updates; nine workspace packages total (6 runtime + 3 config) resolved.

- [ ] **Step 4: Run tests, build, typecheck, and lint across the workspace**

Run: `pnpm turbo run test build typecheck lint`
Expected: PASS — six runtime packages each build, typecheck, lint clean, and pass 1 test.

- [ ] **Step 5: Commit**

```bash
git add packages pnpm-lock.yaml
git commit -m "feat: add react, admin, adapter-github, server, cli package skeletons"
```

---

### Task 6: Knip

**Files:**

- Create: `knip.config.ts`
- Modify: root `package.json` (add Knip devDep)

**Interfaces:**

- Consumes: runtime package entry points and `tsup.config.ts` (Tasks 4–5); config package entry files (Task 2).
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
    'packages/config/eslint-config': {
      entry: ['index.js'],
      project: ['index.js'],
    },
    'packages/config/prettier-config': {
      entry: ['index.js'],
      project: ['index.js'],
      // Plugins are referenced as strings in the Prettier config, which Knip
      // cannot trace; declare them as used.
      ignoreDependencies: [
        '@ianvs/prettier-plugin-sort-imports',
        'prettier-plugin-astro',
        'prettier-plugin-tailwindcss',
      ],
    },
    'packages/config/tsconfig': {
      entry: [],
      project: [],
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
Expected: exits 0 — "No issues found". (The `version` export is each package's entry API and is not reported; the eslint-config imports its deps directly so they are detected as used; the prettier plugins are ignored per config above.)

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

- Consumes: the nine public packages (Tasks 2, 4, 5).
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
Expected: exits without error and reports no changesets present — confirming it reads the workspace and finds the nine public packages eligible.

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

- Consumes: ESLint + Prettier wiring (Task 3).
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
- Three config packages (`@quoin/tsconfig`, `@quoin/eslint-config`, `@quoin/prettier-config`), built first, dogfooded by root configs → Tasks 2–3. ✓
- Six runtime `@quoin/*` package skeletons with correct names → Tasks 4–5. ✓
- `apps/*` + `packages/config/*` workspace globs present, app deferred → Task 1 (globs) + noted out-of-scope. ✓
- Changesets per-package semver → Task 7. ✓
- ESLint/Prettier via the config packages → Tasks 2–3; Knip → Task 6. ✓
- commitlint + Conventional Commits + Husky + lint-staged → Task 8. ✓
- CI runs `turbo run build typecheck lint test` + format + knip; release via Changesets action → Task 9. ✓
- `apps/web` from astro-starter: intentionally **deferred to its own plan** (§3.1.2, §11 step 5). Not a gap.

**Placeholder scan:** No TBD/TODO. The `react` ESLint preset deliberately equals `base` for now (real React rules arrive with `@quoin/react`); this is a documented, working export, not a placeholder.

**Type/name consistency:** Package names are identical everywhere (`@quoin/<pkg>`). The `version` export and its test are consistent across Tasks 4–5. Root scripts referenced in Tasks 6/9/10 (`check`, `format:check`, `knip`, `release`, `version-packages`) all exist as of Tasks 1/3/6/7. Config-package export paths (`@quoin/tsconfig/base.json`, default exports of the eslint/prettier configs) match how Task 3's root files consume them.
