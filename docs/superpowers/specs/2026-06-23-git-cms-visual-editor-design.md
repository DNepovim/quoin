# Git-based CMS + Visual Editor — Design

**Date:** 2026-06-23
**Status:** Approved (brainstorming complete; pending detailed implementation plan)
**Working name:** Quoin

## 1. Overview

Two standalone-but-integrated products, designed to be usable separately and excellent together:

1. **The CMS** — a git-based, config/schema-driven headless CMS (in the spirit of TinaCMS / Decap). Framework-neutral data core, strongly-typed schemas, emits JSON/MDX, talks to backends through a pluggable adapter API. Default adapter targets GitHub and works naturally with Astro.
2. **The visual editor** — a React block editor (in the spirit of ReactBricks). Developers write one React block template that is used in **both** the CMS and the public website. Editable regions are declared with a `useField` hook that returns plain values on the public site and content-editable props inside the CMS.

Both ship as a versioned npm package suite from our own monorepo and are imported into each user project.

### Non-goals (explicitly out of scope)

- **Cross-framework block reuse.** A block is a React component; it cannot run verbatim in Svelte/Vue. Framework-agnosticism is achieved only at the **data layer** (content is just JSON/MDX). Additional editor _runtimes_ (Svelte/Vue) may be added later behind a runtime interface, but each framework re-authors its own blocks.
- **Editorial workflow (branch/PR per entry)** in v1 — see §7.
- **A hosted SaaS backend** — everything is self-hosted by the user.

## 2. Key decisions (resolved during brainstorming)

| #   | Decision                              | Choice                                                                                                                                                                                                                                                                                                                                                                                       |
| --- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Framework scope                       | **React-first**; framework-neutral data core; **Astro** as primary integration target. Cross-framework block reuse out of scope.                                                                                                                                                                                                                                                             |
| 2   | Public-site rendering of React blocks | Astro renders React blocks at **build time → zero client JS** by default; `client:*` only for blocks flagged interactive.                                                                                                                                                                                                                                                                    |
| 3   | Editor canvas                         | **React block tree portaled into an `<iframe>`** (single React tree → context flows; iframe → bulletproof style isolation).                                                                                                                                                                                                                                                                  |
| 4   | Block schema source                   | **Hybrid**: inline `useField({...})` for content fields + `block.config.ts` for options/metadata; types via build-time extraction + config.                                                                                                                                                                                                                                                  |
| 5   | Content model                         | **Unified collections** (§6): everything is a `single` or `multiple` collection of fields; the visual editor is one field type (`blocks`); a "block page" is a `single` collection with a `blocks` field. One shared input registry powers collection forms + block sidebars; custom inputs + custom admin pages supported (§6.1).                                                           |
| 6   | Git workflow                          | **Direct commit + optional `draft` flag.** Edits **autosave to a local working set spanning all documents** (persistent, IndexedDB); a single **Publish** commits all pending changes as **one commit** (no panel); prominent cross-document pending indicator (§6.2). No PR/editorial workflow in v1.                                                                                       |
| 7   | Per-project topology                  | **Single Astro app**; admin mounted as a `client:only` route; blocks in `src/blocks` shared by pages + admin. Monorepo is an advanced opt-in.                                                                                                                                                                                                                                                |
| 8   | Auth model                            | **Model 2**: separate admin login + **GitHub App** for commits (browser never holds a GitHub token).                                                                                                                                                                                                                                                                                         |
| 9   | Auth storage default                  | **Tier 1 (no DB)**: stateless JWT session (httpOnly cookie) + static config allowlist + GitHub App key in env. Better Auth + DB is the Tier 2 upgrade.                                                                                                                                                                                                                                       |
| 10  | Backend packaging                     | Mounted in the user's Astro API routes (`/api/quoin/*`); rides along with the site's serverless functions.                                                                                                                                                                                                                                                                                   |
| 11  | AI-native DX                          | First-class AI tooling (§12): scaffolded `AGENTS.md`/`.cursor`/`llms.txt` + types/Zod/codegen guardrails; **agent skills** (create-block, design-website, …); **`@quoin/mcp`** (dev/design scope) with a render→screenshot loop; **`@quoin/cli` generators**. Distributed as a **Claude Code plugin** + standalone MCP + scaffolded files. Edit-time/in-admin AI assist out of scope for v1. |

### Tooling defaults (revisitable during per-package specs)

- **Admin UI:** **shadcn/ui** (Radix primitives + Tailwind + CVA), **themed to the Strelka visual design language** (see §5.1). We take Strelka's _look and interaction patterns only_ — not its code, components, or libraries.
- **Dark mode:** first-class, via shadcn CSS-variable theming (light + dark token sets). New — not present in Strelka. Applies to admin chrome only, never the iframe canvas.
- **Richtext:** Tiptap (React-native, headless). Plain inline text uses a **native contentEditable** hook (`useInlineEditable`) — chosen over `use-editable` because it is jsdom-unit-testable (the edit→store path) and dependency-free; `use-editable` can be swapped back behind the same hook interface if richer caret handling is needed.
- **Drag/drop:** dnd-kit (block reorder).
- **Form state:** **react-hook-form + Zod** for self-contained forms (login, collection documents). **No Formik.**
- **Block-editor state:** Zustand + Immer store as the single source of truth, with a command pattern for undo/redo; inline-canvas edits and sidebar inputs both write to it.
- **Tables:** `@tanstack/react-table` via shadcn's data-table pattern.
- **Icons:** lucide-react (shadcn default).
- **Validation:** Zod (shared between runtime and codegen).
- **Media:** pluggable media store; default commits binaries to a configured repo path.

### Modern stack baseline (pinned)

Greenfield-2026 versions, deliberately current:

- **React 19 + the React Compiler** — auto-memoization removes memo boilerplate across the editor and
  defuses the heavy-canvas re-render concern (the compiler is enabled for `@quoin/react` + `@quoin/admin`).
- **Zod 4** — faster validation, smaller bundle; the shared schema layer for fields + codegen.
- **Astro 5 Content Layer API + Server Islands** — Content Layer is how the example site reads our
  JSON/MDX collections at build; Server Islands cover any per-block dynamic rendering.
- **Vitest 3 browser mode** — real-DOM component testing for the iframe canvas and inputs (not jsdom).
- **Tailwind v4** (Oxide, CSS-first `@theme`), **TypeScript 5.9**, **Node ≥ 22**.
- _Watch, not yet adopted:_ tsdown/Rolldown (keep tsup for now), Biome (keep ESLint+Prettier for Astro
  maturity), **oxlint** (evaluated — can't cover the type-aware `strictTypeChecked` rules or `.astro`
  linting; a hybrid oxlint+ESLint was considered and declined for now), `tsgo` native TS compiler (preview).

## 3. Architecture

### 3.1 Our product — pnpm monorepo (publishable packages + one example/promo app)

```
quoin/                                  (our product repo)
  packages/
    core/        @quoin/core            framework-neutral content model, schema, validation,
                                         type defs, AdapterInterface, AuthProvider interface
    react/       @quoin/react           useField/useBlock runtime, EditContext, BlockProps,
                                         iframe canvas host
    admin/       @quoin/admin           the admin SPA / editor UI (shadcn; mounted client:only)
    adapter-github/ @quoin/adapter-github  GitHub adapter — client half + server half
    server/      @quoin/server          mountable backend handlers (auth + adapter server half)
    cli/         @quoin/cli             scaffolding, codegen, generators (`quoin add …`),
                                         scaffolds AGENTS.md/.cursor rules/llms.txt (§12)
    mcp/         @quoin/mcp             dev/design MCP server: schema introspection, scaffold,
                                         validate/typecheck, render→screenshot (§12)
  packages/config/                       shared, publishable config packages (also for end users):
    tsconfig/        @quoin/tsconfig         tsconfig bases (base.json, react.json, astro.json)
    eslint-config/   @quoin/eslint-config    ESLint flat-config presets (base, react)
    prettier-config/ @quoin/prettier-config  Prettier config
  plugin/                                Claude Code plugin: bundles skills + slash commands +
                                         @quoin/mcp; shared skill defs reused by the CLI scaffolder
  apps/
    web/                                 the ONLY app — example Astro site + project promo/docs
  package.json · pnpm-workspace.yaml · turbo.json · .changeset/ · commitlint.config ·
  eslint.config.js · prettier.config.js · knip.config.ts · .husky/
```

The user pins versions (e.g. `@quoin/admin@^1.4.0`) and updates like any dependency.

The three **config packages** (`@quoin/tsconfig`, `@quoin/eslint-config`, `@quoin/prettier-config`)
are first-class published packages: Quoin's own packages, the example app, _and_ end-user projects
all consume them. The monorepo's root `tsconfig.base.json` / `eslint.config.js` / `prettier.config.js`
are thin wrappers that extend these packages, so we dogfood exactly what we ship.

### 3.1.1 `apps/web` — example site + promotional/docs page

A single app in our monorepo, built on **[`DNepovim/astro-starter`](https://github.com/DNepovim/astro-starter)**
(Astro 5, Tailwind v4 via `@tailwindcss/vite`, MDX content collections, i18n en/cs, Vercel adapter,
OG image generation, `astro-icon`, `swup`). It serves **two purposes at once**:

1. **Dogfood / reference integration** — a real Astro site that consumes our published packages
   exactly as a user would (`src/blocks/*`, `/admin` route, `/api/quoin/*`, `quoin.config.ts`),
   proving the end-to-end story (§3.2) and exercising the unified collections model — both `single`
   and `multiple`, including a `blocks` field (§6).
2. **Project landing + docs** — the public promotional page (overview, links, docs) for the
   project itself, authored as CMS content so the site demonstrates the CMS by _being_ managed by it.

The starter already provides our code-quality baseline (ESLint 9 flat config; Prettier with
Astro/Tailwind/import-sort plugins; Knip; TypeScript) — hoisted to the monorepo root and extended
for the TS/React packages (§3.4).

### 3.1.2 `apps/web` design — landing + docs + live playground

**Visual identity:** a **monospace developer-brand** that shares Strelka's DNA with the admin (§5.1):
flat, bordered, `Noto Sans Mono`, grid-lined, letterpress feel. One cohesive Quoin look across the
marketing site _and_ the tool. **Palette:** Strelka's exactly — greyscale (`#f8f8f8` / `#fff` /
`#ccc` / `#000`) with **`#93b685` green as the single accent**.

**Site dark mode (nice-to-have):** a header toggle giving the _public site_ its own light/dark
theme — a demo that a Quoin-built site can theme itself. This is the **website's own** theming and
is entirely unrelated to admin dark mode (§5.1), which never touches rendered content.

**Maximum dogfood:** the landing page _is_ a Quoin block-page, and an **"Edit this page"** toggle
launches the standalone visual editor (§9) directly over the live landing, backed by an **in-memory
adapter** (no git, no auth; refresh resets). The blocks built for the landing therefore double as
Quoin's **reference block library**, and the playground is just "edit the real page."

**Landing block lineup** (each block is a reference example exercising the field vocabulary):

| Block            | Fields demonstrated                                                                                             |
| ---------------- | --------------------------------------------------------------------------------------------------------------- |
| **Hero**         | `text` headline, `richtext` subhead, two `link` CTAs, `select` layout option; hosts the "Edit this page" toggle |
| **CodeShowcase** | a `code` field beside its rendered result — the core pitch (write one block → render on site, edit in CMS)      |
| **FeatureGrid**  | a `list`/repeater of `{ icon: select, title: text, body: richtext }` — nested/repeatable fields                 |
| **HowItWorks**   | repeatable numbered steps (git-based → blocks → adapters → auth)                                                |
| **StackStrip**   | "works with Astro · GitHub · React" — `image`/icon list                                                         |
| **CTABand**      | copy `pnpm create quoin` install command + links to docs / GitHub / npm                                         |
| **Footer**       | links + the starter's language switcher (en/cs)                                                                 |

Together these exercise `text`, `richtext`, `link`, `image`, `select`, `boolean`, `list`/repeater,
and `code` — a near-complete field tour.

**Docs:** a **custom MDX collection** (dogfooding the collection content model, §6), styled in the
monospace brand with a simple sidebar nav; **Pagefind** static search added later. Not Starlight —
to stay on-brand and to dogfood Quoin's own content model.

**i18n:** English primary; the starter's `cs` locale kept as a working i18n demo (not necessarily
fully translated).

**In-memory adapter:** the playground (and standalone-editor demos generally) use a `memory`
adapter implementing the §7 adapter interface with no persistence. It lives in the example app
initially and may be promoted to a small published package (`@quoin/adapter-memory`) for testing
and standalone-editor use.

### 3.2 User project topology (default — Option A)

```
my-site/                              one repo, one deploy (Astro)
  src/
    blocks/
      Hero.tsx                        React block (content fields inline via useField)
      Hero/block.config.ts            static options + metadata
    pages/
      index.astro                     imports blocks → build-time render, 0 JS
      admin/[...path].astro           <AdminApp client:only="react" />
      api/quoin/[...path].ts            mounts @quoin/server handlers (auth + adapter)
  quoin.config.ts                       adapter + auth + collections config
  quoin/generated/                   generated types + block/schema manifest (from @quoin/cli)
  content/                            JSON/MDX written by the adapter (read via Astro 5 Content Layer)
```

The same `src/blocks/*` are imported by **both** Astro pages (build-time render, zero JS; code-split away from public bundles) and the admin SPA (client-only React). No monorepo or workspace wiring required. Monorepo with `apps/web + apps/admin + packages/blocks` is documented as an advanced opt-in for independently-deployed admins.

### 3.3 Why the admin must build inside the user's project

The admin imports the user's React block components to render them in the canvas. Blocks are code, so whoever renders them must compile them. Therefore the admin (and its block registry) is built within the user's project — there is no generic pre-built admin that loads arbitrary user blocks at runtime. The `client:only` route is the simplest realization of this.

### 3.4 Monorepo tooling, build orchestration & versioning

**Package manager / workspace:** **pnpm workspaces** (`pnpm-workspace.yaml`). This is the base
layer — installs, links workspace packages, hoists deps. Already chosen.

**Task runner / build orchestration:** **Turborepo** (`turbo.json`) on top of pnpm. Chosen over
Nx after comparison:

|                              | pnpm workspaces           | + Turborepo (chosen)                                    | + Nx (rejected)                                       |
| ---------------------------- | ------------------------- | ------------------------------------------------------- | ----------------------------------------------------- |
| Layer                        | package manager / linking | task graph + local/remote caching, `--affected`         | task graph + caching + generators, plugins, executors |
| Setup / lock-in              | built-in                  | low, one config                                         | higher, opinionated, more lock-in                     |
| Fit for ~10 packages + 1 app | base                      | ideal — fast cached `build/test/lint`, minimal ceremony | overkill; Astro support is community-plugin-based     |

Rationale: our repo is a handful of publishable packages plus one example app; Turborepo's caching
and affected-graph give the CI wins with almost no ceremony, and runs Astro/`tsup` builds as opaque
tasks. Nx's generators/executors are powerful but unjustified here.

**Versioning / publishing:** **Changesets** (`.changeset/`). Purpose-built for multi-package npm
monorepos: contributors add a changeset declaring `patch|minor|major` per affected package; release
bumps **independent per-package semver**, writes changelogs, and publishes. Preferred over
`semantic-release` (single-package-oriented; multi-package needs awkward wrappers). Changesets
derives bumps from changeset files, **not** commit messages — so it _complements_ conventional
commits (history hygiene + changelog readability) rather than competing with them.

**Shared config packages (built first):** `@quoin/tsconfig`, `@quoin/eslint-config`, and
`@quoin/prettier-config` are published packages holding the actual rules/bases. They are the
_earliest_ thing scaffolded, because every other package's `tsconfig.json` extends `@quoin/tsconfig`
and lint/format derive from the other two. The root `tsconfig.base.json` / `eslint.config.js` /
`prettier.config.js` are thin re-exports of these packages — we use what we publish, and end users
can adopt the identical setup with one dependency each.

**Code quality (root-level, shared across packages + the app):**

- **ESLint 9** (flat config) via **`@quoin/eslint-config`** — base preset (`typescript-eslint`,
  `eslint-plugin-astro`, `jsx-a11y`, `sonarjs`, `unused-imports`) + a `react` preset (React/hooks
  rules) for the React packages.
- **Prettier** via **`@quoin/prettier-config`** — with `prettier-plugin-astro`,
  `prettier-plugin-tailwindcss`, and import sorting (`@ianvs/prettier-plugin-sort-imports`).
- **Knip** — dead-code / unused-dependency / unused-export detection across the workspace.
- **commitlint** + **Conventional Commits** — enforced commit message format.
- **Husky** + **lint-staged** — pre-commit (lint + format staged files) and commit-msg (commitlint)
  git hooks.

CI runs `turbo run build typecheck lint format:check knip test` (cached, affected-aware) on PRs;
release publishes via the Changesets action.

## 4. Blocks and schema (hybrid model)

> **Relation to the unified content model (§6/§6.1):** a _block_ is what the `blocks` field type
> renders. Block **content fields** are declared inline via `useField` and resolve their UI from the
> **same shared input registry** as collection fields (§6.1) — so any predefined or custom input
> works both in a collection form and inside a block. Block **options/metadata** stay in
> `block.config.ts`. A "block page" is just a `single` collection with a `blocks` field.

### 4.1 Content fields — inline `useField`

```tsx
// src/blocks/Hero.tsx
export default function Hero({ options }: BlockProps<typeof config>) {
  const headline = useField({
    name: 'headline',
    type: 'text',
    label: 'Section heading',
    required: true,
    placeholder: 'Fill some heading',
  })
  const subheadline = useField({ name: 'subheadline', type: 'richtext', label: 'Subheading' })
  const bg = useField({ name: 'background', type: 'image', label: 'Background image' })
  const cta = useField({ name: 'cta', type: 'link', label: 'Call to action' })

  return (
    <section
      data-variant={options.variant}
      data-dark={options.dark}
      style={{ backgroundImage: `url(${bg.src})` }}
    >
      <h1 {...headline} />
      <div {...subheadline} />
      <a href={cta.href}>{cta.label}</a>
    </section>
  )
}
```

### 4.2 Options + metadata — static `block.config.ts`

```ts
// src/blocks/Hero/block.config.ts
export default defineBlockConfig({
  name: 'hero',
  label: 'Hero',
  category: 'headers',
  interactive: false, // → no client:* on the public site; not hydrated in canvas
  options: {
    variant: {
      type: 'select',
      label: 'Layout',
      options: ['centered', 'left'],
      default: 'centered',
    },
    dark: { type: 'boolean', label: 'Dark mode', default: false },
  },
})
```

### 4.3 `useField` behavior by context

| Context                        | How the block runs                               | `useField` returns                                                                                     |
| ------------------------------ | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Public Astro site              | React rendered at build → static HTML, 0 JS      | the plain value (spread into the tag)                                                                  |
| CMS visual editor              | React rendered + hydrated inside `EditContext`   | value **+** `contentEditable`/`onInput`/`data-field-id` props, and registers the field for the sidebar |
| Interactive on public (opt-in) | React with `client:*` (when `interactive: true`) | the plain value (normal client component)                                                              |

The mode switch is just context presence: editor wraps the canvas in `<EditContext>`; the public site has no provider.

### 4.4 Field placement

- **Inline-editable types** (text, richtext): edited in place in the canvas; also visible in the sidebar.
- **Non-inline types** (image, link, select, boolean, number, date, reference, list/group, color): edited in the **sidebar**; selecting the block (or its element) focuses the relevant control.
- **Block options** (from `block.config.ts`): always in the sidebar.

### 4.5 Types & codegen

`@quoin/cli` produces strongly-typed schemas + a block/schema manifest by combining:

1. **Build-time extraction** of inline `useField` calls (dry render with a recording context, or static analysis), and
2. The static `block.config.ts` files.

Output lands in `quoin/generated/` (block prop types, `BlockProps<typeof config>`, content/collection types). Field validation uses **Zod**, shared between the runtime and the generated types. The CMS therefore knows a block's options and metadata **without rendering it**; only content-field _discovery_ uses extraction.

## 5. Visual editor / canvas

- The canvas is a React block tree **portaled into an `<iframe>`**. Because it is a portal (not a separate React root), context (edit mode, drag state, selection store) flows across the iframe boundary; because it is an iframe, styles are fully isolated in both directions.
- The block package exports a contract the editor consumes:

```ts
export const blocks = { Hero, Feature /* ... */ } // components
export const globalCss = '/path/to/site.css' // compiled site styles → injected into iframe <head>
export const Shell = SiteLayout // header/footer/body classes/container
```

- The editor injects `globalCss` + the site's fonts into the iframe `<head>` and wraps blocks in `Shell`, achieving **production fidelity with no running site** — so the visual editor works **standalone**.
- Selection/hover overlays render **inside** the iframe (so they track scroll/layout); the editor chrome (sidebar, toolbar) lives in the **parent** document.
- **Gotchas to handle deliberately:** pointer events / `getBoundingClientRect` are relative to the iframe — dnd-kit and overlays must use the iframe's `document`/`window`; fonts must be injected or text metrics drift; contentEditable selection APIs operate on the iframe document.
- **Block CRUD + reorder:** drag-and-drop via dnd-kit. **Undo/redo:** command pattern over a Zustand+Immer store.
- **Richtext:** Tiptap (headless), serialized appropriately per collection `format` (HTML/JSON for `json` collections; MDX-compatible for `mdx` collections).

## 5.1 Admin UI — shadcn/ui themed to the Strelka design language (with dark mode)

`@quoin/admin` is built on **shadcn/ui** (Radix primitives + Tailwind + CVA + lucide icons).
The **visual design is copied 1:1 from the Strelka admin** (`DNepovim/strelka-frontend`, branch
`admin`, `libs/admin` + `apps/admin`): the **layout and sidebar must render exactly like Strelka's**,
and the **colors and fonts are copied verbatim** (see "Exact layout & sidebar spec" and the token
table below). What we change is only the _implementation_ — shadcn + Tailwind instead of Strelka's
Emotion/Formik/Headless UI — plus a new dark mode. We take **the design exactly; not the code,
components, state library, or dependencies.** Strelka's `EditorContext`/`useValue`/`AddFields`
model also _validates_ our design (inline-edit a field → extra fields appear in the sidebar),
which we re-implement against shadcn + our own state layer.

### What we take from Strelka vs. how we build it

- **Take (design only):** the flat, bordered, monospace aesthetic; white-card-on-grey surfaces;
  the sidebar + collapsible nav layout; the block-canvas interaction (per-block hover controls:
  move ↑/↓, add above/below, remove; drag handle; the focused-field-reveals-sidebar-fields flow).
- **Build (ours):** every component as a shadcn component themed with our tokens. No Emotion, no
  Formik, no Headless UI, no react-toggle/react-tiny-popover, no Remix.

### State & forms (no Formik)

- **Blocks-field editor (the visual canvas):** a **Zustand + Immer** store is the single source of
  truth for the block tree, ordering, and field values. Inline-canvas edits (native contentEditable
  for plain text / Tiptap for richtext) and sidebar shadcn inputs both write to this store. A
  **command pattern** over the store gives undo/redo.
- **Self-contained forms** (login, collection documents): **react-hook-form + Zod** with shadcn's
  `Form`/`FormField` components.
- **`useField` generalizes Strelka's `useValue`:** editor-only in Strelka; ours is **isomorphic**
  (returns plain values on the public Astro site, edit props in the editor — §4.3).

### UI surfaces to build (shadcn components, Strelka-inspired design)

| Surface                               | shadcn building blocks                                   | Strelka design reference                                 |
| ------------------------------------- | -------------------------------------------------------- | -------------------------------------------------------- |
| App shell / collapsible sidebar + nav | `sidebar`, `button`, `tooltip`, `collapsible`            | `Sidebar`, `Navigation`, `UserBox`                       |
| Block canvas + per-block controls     | custom + dnd-kit, `button`, `dropdown-menu`              | `BlockEditor`, `BlockEditorPreview`, `BlockSortableItem` |
| Reorder / nested repeatables          | dnd-kit (`sortable`, `modifiers`)                        | `BlockSortableWrapper`, `Repeater`                       |
| Field sidebar (focused-field reveal)  | `form`, `input`, `textarea`, `select`, `switch`, `label` | `AddFields`, `form/*`                                    |
| List views                            | `table` + `@tanstack/react-table` (shadcn data-table)    | `Table`                                                  |
| Overlays / sections / disclosure      | `popover`, `dropdown-menu`, `accordion`, `card`          | `Popover`, `Disclosure`, `PageSection`                   |
| Richtext                              | Tiptap (headless) styled with Tailwind                   | (new — Strelka was plain text)                           |
| Theme toggle                          | custom; class-based `.dark` + localStorage               | (new)                                                    |

### Theming — Strelka tokens as shadcn CSS variables, light + dark

shadcn themes are CSS variables on `:root` / `.dark`. We seed **light** from Strelka's palette and
design a **dark** counterpart, keeping the monospace + flat-border identity in both. Indicative
HSL tokens (finalized during implementation):

| Token                | Light (from Strelka) | Dark (new) |
| -------------------- | -------------------- | ---------- |
| `--background`       | `#f8f8f8`            | `#121212`  |
| `--card` / surface   | `#ffffff`            | `#1e1e1e`  |
| `--foreground`       | `#000000`            | `#e5e5e5`  |
| `--border`           | `#cccccc`            | `#3a3a3a`  |
| `--muted`            | `#eeeeee`            | `#262626`  |
| `--primary` / accent | `#93b685` (green)    | `#93b685`  |
| `--destructive`      | `#ff0000`            | `#ef4444`  |

- **Font:** `"Noto Sans Mono", sans-serif` as the admin default (set on shadcn's font variable), weights 400/600, loaded from Google Fonts — copied verbatim from Strelka (see exact spec below).
- **Radius:** small/sharp (`--radius` ≈ `4px`) to match Strelka's flat look; `circled` actions fully rounded.
- **Motion:** ~300ms ease-in-out (sidebar collapse, disclosure, toggle).
- **Dark mode scope:** dark mode affects the **admin UI only — never the rendered website**.
  Toggling `.dark` themes the admin chrome (sidebar, toolbars, field sidebar, dialogs) and nothing
  else. The **iframe canvas is never themed by the admin**: it renders the user's real site
  CSS/`Shell` (§5), so the block preview always reflects the production website design regardless
  of the admin's light/dark setting. The public Astro site is entirely unaffected — admin theming
  state never reaches it.
- **Toggle mechanism:** the admin is a client SPA, so a simple class toggle on the admin root +
  `localStorage` persistence (next-themes-style behavior without requiring Next).

### Exact layout & sidebar spec (copied 1:1 from Strelka)

These are the verbatim values from Strelka (`apps/admin/app/root.tsx`, `libs/admin/src/components/Sidebar.tsx`,
`Navigation.tsx`, `UserBox.tsx`, `styles/global.ts`, `theme.ts`). The light theme must match these exactly.

**Fonts**

- Google Fonts import: `https://fonts.googleapis.com/css2?family=Noto+Sans+Mono:wght@400;600&display=swap` (preconnect to `fonts.googleapis.com` + `fonts.gstatic.com`).
- Body font: `"Noto Sans Mono", sans-serif`. Weights used: 400 (regular), 600 (semibold).

**Global**

- `body { margin: 0; min-height: 100vh; background: #f8f8f8; }`, `* { box-sizing: border-box; }`, `a { color: black; }`.

**Shell (fixed sidebar + offset main)**

- Sidebar: `position: fixed; top/left/bottom: 0; padding: 0.4rem; display: flex; flex-direction: column; justify-content: space-between; border-right: 1px solid #ccc; background: #f8f8f8; transition: width 300ms ease-in-out;`
- Sidebar widths: **collapsed `3.8em`**, **expanded `12em`** (state in the app shell; default expanded).
- Main: `margin-left: <sidebar width>; max-width: calc(100vw - <sidebar width>); min-height: 80vh; padding: 2.4em; transition: margin-left 300ms ease-in-out, max-width 300ms ease-in-out;`

**Sidebar internals**

- Logo: `figure { width: 7.6rem; padding: 0 0.4rem; margin: 1rem 0 0; }`, `img { max-width: 100%; height: auto; }` (`/images/logo.svg`).
- Section `<select>` (shown only when >1 section): `font: 1rem "Noto Sans Mono"; display: block; width: 100%; padding: 0.4em 1em; border: 1px solid #ccc;`
- Nav list: borderless `ul`; each item bordered left/right/bottom (top border on first item, and on `:hover`); link `padding: 0.4em 1em; color: black; background: #fff; display: flex;` with `icon { margin-right: 1em; }`; optional trailing action link is `width: 2.4rem`. When collapsed, hovering an item expands it to `calc(12em - 0.8rem)`.
- Bottom group: `UserBox` then a `Collapser` button (`border: 1px solid #ccc; padding: 0.4em; background: #fff;`; chevron rotates `180deg` when collapsed; `transition: transform 300ms ease-in-out`).
- `UserBox`: `display: flex; align-items: center; padding: 0.4em 0.3em; margin-bottom: 1em; background: #f8f8f8; border: 1px solid transparent;` (when collapsed, hover expands to `12em` with `border: 1px solid #ccc; background: #fff`). `UserPicture` = `border-radius: 50%; width: 2.4rem; height: 2.4rem`. Text block `font-size: 0.8em; padding-left: 1em`.

**Other recurring design facts**

- Default control border everywhere: `1px solid #ccc`. Buttons: `background: #fff; padding: 0.4em 1em;` (`circled` variant → `border-radius: 1em`).
- Editor preview surface: `background: #fff; border: 1px solid #ccc; border-radius: 4px;`; `BlockEditor` grid = `grid-template-columns: 4fr 1fr; gap: 1rem` (preview | field sidebar).
- Tables: `width: 100%; border-collapse: collapse;`; head/body cells `padding: 0.4em 1em; border-bottom: 1px solid #ccc;`; body cell bg `#fff`; empty cell bg `#eee`, centered.

### Dependencies

Added: `react@19` (+ the **React Compiler** babel/swc plugin), `shadcn/ui` components (Radix
primitives), `class-variance-authority`, `tailwind-merge`, `clsx`, `lucide-react`, `react-hook-form`,
`@hookform/resolvers`, `zustand`, `immer`, `zod@4`, `@dnd-kit/*`, `@tanstack/react-table`,
`@tiptap/*` (richtext). Plain inline text uses a native contentEditable hook (no `use-editable` dep).
Not used (vs. Strelka): `@emotion/*`, `formik`, `@headlessui/react`, `react-toggle`,
`react-tiny-popover`, `@remix-run/react`.

## 6. Content model — unified collections (single source of truth)

**Everything is a collection of fields.** There is no separate "block-page" concept: a page built
with the visual editor is simply a collection whose primary field is a `blocks` field. This is the
single content model the admin is configured around (§6.1).

A **collection** is either:

- **single** (a singleton) — one document; clicking it in the menu opens _the_ document's edit form
  directly (no list). E.g. Homepage, Site settings, About page.
- **multiple** — many items; clicking it shows a **list** view, then you open an item to edit. E.g.
  Blog posts, Authors.

Each collection **defines fields**; every field has a **type** resolved from a shared input registry
(§6.1). The **visual block editor is one field type** (`blocks`); a landing page = a `single`
collection with a `blocks` field, and a structured document (e.g. a post) can mix scalar fields,
groups, references, and a `blocks` body.

**Storage is configured per collection** — both the location (`path`) and the serialization
(`format: 'json' | 'mdx'`) are set on each collection, independently. `path` is the collection's
base path (default `content/<collectionName>`); set it to e.g. `src/content/blog` to drop files
straight into an Astro content collection, or `data/settings` for config-style data. The slug/locale
naming rules apply _within_ `path`:

| Collection | Without i18n          | With i18n (document-per-locale) |
| ---------- | --------------------- | ------------------------------- |
| single     | `<path>.<ext>`        | `<path>/<locale>.<ext>`         |
| multiple   | `<path>/<slug>.<ext>` | `<path>/<locale>/<slug>.<ext>`  |

`<ext>` follows `format` (`.json` or `.mdx`). The `draft` flag lives in content and excludes entries
from production builds until toggled.

## 6.1 Admin configuration model (collections · fields · inputs)

The admin is **modular and configured**, driven by `quoin.config.ts`. The config declares the
collections (which become the sidebar menu), their fields, and any custom inputs/pages.

### Collections config

```ts
defineConfig({
  inputs: [ColorInput /* custom inputs, registered once — §below */],
  pages: [DashboardPage /* custom admin screens — §below */],
  collections: {
    home: {
      type: 'single',
      label: 'Home',
      path: 'src/content/home', // → src/content/home.json
      format: 'json',
      fields: {
        hero: { type: 'text', label: 'Headline', required: true },
        body: { type: 'blocks', label: 'Page content' }, // ← visual editor as a field
      },
    },
    posts: {
      type: 'multiple',
      label: 'Blog',
      path: 'src/content/blog', // → src/content/blog/<locale>/<slug>.mdx
      format: 'mdx',
      slug: { from: 'title' }, // slug source → filename
      list: { columns: ['title', 'date', 'draft'], search: ['title'], sort: '-date' },
      i18n: true, // document-per-locale
      fields: {
        title: { type: 'text', label: 'Title', required: true },
        date: { type: 'date', label: 'Published' },
        author: { type: 'reference', label: 'Author', collection: 'authors' },
        body: { type: 'blocks', label: 'Body' },
      },
    },
  },
})
```

- **single** → renders the edit form straight from the menu; **multiple** → renders a list (columns,
  search, sort from `list`) then the item form. Items map to files per the table above.
- **`path` and `format` are per-collection and independent** — each collection chooses its own base
  location and JSON-vs-MDX serialization. This lets one project mix, e.g., `src/content/blog/*.mdx`
  (Astro content collection) with `data/settings.json` (config-style singleton) under one admin.

### Shared input registry (one system everywhere)

A **single registry of input types** powers **both** collection forms **and** the block-editor
sidebar. Custom inputs register once and are usable in any collection field and any block content
field (declared inline via `useField`, §4). Predefined inputs (baseline set): `text`, `textarea`,
`richtext`, `number`, `boolean`, `select`, `multiselect`, `date`, `image`/media, `file`, `link`,
`color`, `reference`, `list` (repeater), `group` (object), `code`, `json`, and `blocks` (the visual
editor).

### Custom inputs (lean contract, value is JSON)

```ts
export const ColorInput = defineInput<string>({
  name: 'color',
  component: ({ value, onChange, field, error }) => /* React control */ ,
  defaultValue: '#000000',
  validate: z.string().regex(/^#[0-9a-f]{6}$/i),   // optional Zod
  listCell: (value) => <span>{value}</span>,        // optional: render in `multiple` list columns
})
```

The input's `value` **is** the JSON stored in the file — no explicit serialize/parse (covers ~95%
of inputs). `defineInput` bundles `{ name, component, defaultValue, validate?, listCell? }`. Because
the admin builds inside the user's project (§3.3), custom inputs are just React components the user
authors and lists in `inputs`.

### Field common props

Every field supports: `type`, `label`, `required`, `default`, `description`/help, `placeholder`,
Zod `validate`, and **conditional visibility** (`showIf`). `reference` fields add `collection`
(target) and optional `multiple: true` (stored as slug/id or array thereof; the editor shows a
picker of that collection's items). i18n is **document-level** (per §6); whole documents are
translated via the editor's locale switcher.

### Custom admin pages

Beyond collections and custom inputs, `pages` registers arbitrary admin screens (a React component

- menu entry) — e.g. a dashboard or a bespoke tool. This rounds out modularity without a full
  plugin/slot system (deferred until real plugin demand exists).

## 6.2 Editing & publishing UX — local working set + single Publish

Editing follows a **local-staging model that mirrors git's working tree**, with two orthogonal axes:

- **pending (local, uncommitted) → committed** — the autosave/Publish axis (this section).
- **draft ↔ published** — the per-document `draft` flag controlling prod-build visibility (§6),
  independent of the above (you can commit content as a draft).

**Autosave, across documents, persistent.** Edits are never manually "saved" — every change is
continuously (debounced) written to a **local working store** (IndexedDB) that **spans all
documents** and **survives refresh**. The store is scoped per project + branch + editor. Editing
several documents accumulates a multi-document working set, exactly like uncommitted changes in a
git working tree.

**Pending-changes indicator (must be prominent).** Because changes span documents, the user must
always see that documents _other than the open one_ have pending edits:

- a **global badge** in the app chrome showing the count of documents with pending changes;
- **per-document markers** in the sidebar menu and in `multiple` list views;
- a **pending list** the user can open to see every dirty document (and jump to it).

**Publish = commit everything, one commit, immediately.** A single **Publish** button commits the
**entire pending working set across all documents** as **one git commit** (authored by the editor),
with no confirmation panel. On success the working set clears and the indicator resets. (Selective
or per-document publishing is explicitly _not_ in v1.)

**Discard.** The user can discard local pending changes — per document or all — reverting to the
last committed state from the adapter.

**Concurrency / stale base (v1).** Because Publish commits directly to the working branch, a push
can be rejected if the remote advanced. v1 behavior: surface a clear "remote changed — refresh"
error and re-fetch; last-write-wins on retry. (Merge/rebase assistance and editorial PR flow remain
out of scope, §7.) The local working store being per-browser is intentional — like a working tree,
pending changes don't follow you across devices until published.

## 6.3 Validation & error UX

- **Live, inline validation.** Fields validate on edit (debounced) against their Zod schema +
  `required`; errors render inline at the field. Block content fields surface errors **both** in the
  sidebar **and** on the offending block in the canvas (highlight + message).
- **Invalid docs are flagged in the pending indicator** (§6.2) with a distinct error state, so the
  user sees that a _non-open_ document is broken.
- **Publish is blocked while any pending document is invalid.** Because Publish commits the whole
  working set, attempting it lists the offending documents (and jumps to their bad fields) instead
  of committing. Never commit broken content.
- **Per-locale:** each locale's document validates independently (document-per-locale, §6).
- v1 has a single severity (error). Non-blocking _warnings_ are deferred.

## 6.4 List view (`multiple` collections) — v1 essentials

- **Create** (stages a new item into the working set), **search** (configured fields), **sort**
  (configured/sortable columns), and **pagination**.
- **Status badge** per row (draft/published) plus a pending-change marker.
- **Per-row actions:** edit, **delete** (stages a deletion), **duplicate** (stages a new item).
- All list mutations are **pending until Publish** (§6.2), consistent with document edits.
- **Deferred to later:** bulk/multi-select actions and manual drag-reordering of items.

## 7. Git & adapters

- **Adapter interface** (`@quoin/core`): read side — `list`, `read`; write side — a single
  **`commit(changeset)`** that applies a batch of file writes, deletes, and binary (media) additions
  as **one git commit** (exact surface in the adapter spec). The batch shape is precisely what lets a
  single **Publish** (§6.2) flush the whole working set atomically. **Direct commit + optional
  drafts**; no branch/PR semantics in v1.
- **GitHub adapter** (`@quoin/adapter-github`) is **server-backed**, with two halves:
  - _Client half_ (in the admin): `list`/`read` for browsing & loading documents; on Publish, sends
    the entire **changeset** to the server.
  - _Server half_ (in `@quoin/server`, mounted in Astro API routes): validates the session, then uses
    the **GitHub App** installation token to create **one commit** from the changeset (via the git
    tree API). Authored with the editor's name/email so history attributes the human, while the App
    is the committer.
- **Write path:** edits autosave to the local working set (§6.2); **Publish** → `/api/quoin/publish`
  (the full changeset) → session check → GitHub App creates a single commit. Reads (`list`/`read`)
  are per-call.
- **Media:** pluggable media store. **Default commits binaries to a configurable repo path** (e.g.
  `src/assets`, `public/uploads`) via the adapter; the `image`/media field stores a **media object
  `{ src, alt, width, height }`** so alt-text and dimensions travel with the content (Astro +
  `@unpic/astro`/`sharp` optimize at build). Uploads ride the same working-set/Publish flow (§6.2) —
  a new binary is part of the pending set and lands in the Publish commit. External stores
  (S3/Cloudinary/Bunny) implement the same media-store interface for teams avoiding binaries in git.
  _Tradeoff:_ repo-committed binaries grow git history; the external interface is the escape hatch.

## 8. Auth (Model 2, Tier 1 default)

Two distinct concerns, deliberately separated:

- **(A) Authentication into the admin** — _who is this editor?_ → a logged-in session.
- **(B) Authorization to the GitHub API** — _is this commit allowed?_ → handled by the GitHub App server-side. **The browser never holds a GitHub token.**

### Tier 1 — no DB (default)

- **Login (A):** user signs in (e.g. Sign in with Google via stateless OAuth, or a team password); server issues a **signed JWT session in an httpOnly cookie** (not `localStorage`, to resist XSS). Nothing persisted.
- **Who's allowed:** a **static allowlist** in config/env (emails or usernames). No user table.
- **GitHub (B):** GitHub App private key in an **env var**; backend mints short-lived installation tokens on demand (cached in memory).
- **Server state:** two env secrets (App private key + JWT signing secret) + a config allowlist. **No database.**
- Editors need **no GitHub account** — they authenticate with their own identity provider while the App commits — preserving Model 2's non-developer-editor benefit.

### Tier 2 — Better Auth + DB (documented upgrade)

Adds self-service user invites, persisted/revocable sessions, roles/permissions, runtime-managed multiple providers, and audit logging. Sits behind the same `AuthProvider` seam, so it drops in without rearchitecting. Recommended DB: Turso/libSQL (serverless-friendly, SQLite semantics over HTTP, first-class Better Auth adapter); alternatives via Better Auth adapters: Neon/Supabase Postgres, Cloudflare D1, any Postgres/MySQL. A network DB is required (not a local file) because the backend runs as serverless functions with an ephemeral filesystem.

### Seams

`AuthProvider` (`signIn`, `getIdentity`, `signOut`) and the server-backed adapter interface are the swap points between Tier 1 and Tier 2 and between GitHub and other backends.

## 9. Standalone usage guarantees

- **Visual editor alone:** works with no server and no CMS — it renders blocks in the iframe canvas using the block package's `{ blocks, globalCss, Shell }` contract, and exposes the edited content as a field value.
- **CMS alone:** the core, schema/codegen, content model, and adapter interface are pure data + interfaces with no dependency on the visual editor; form-based collection editing does not require the canvas.
- **Integration contract:** the block schema (inline `useField` + `block.config.ts`), the typed content shapes, and the adapter/auth interfaces are the well-defined seams that let the two products compose.

## 10. Implementation team (max 3 agents)

1. **Core/Schema architect** — `@quoin/core` (content model, `defineConfig`/`defineInput`, the adapter interface incl. batch `commit(changeset)`, `AuthProvider`), Zod validation, `@quoin/cli` codegen + generators, `@quoin/adapter-github` + `@quoin/server` (GitHub App, Tier 1 auth, single-commit Publish).
2. **Editor/DX engineer** — `@quoin/react` runtime (`useField`/`useBlock`, `EditContext`, generalizing Strelka's `useValue`), iframe canvas host, in-place editing, dnd-kit reorder, Tiptap richtext, Zustand+Immer editor store with undo/redo + local working set. **Builds `@quoin/admin` on shadcn/ui themed to the Strelka design language, incl. dark mode** (§5.1). Supports `@quoin/mcp`'s render→screenshot via the canvas.
3. **Integration & docs** — `@quoin/admin` assembly, the end-to-end contract, `apps/web` (astro-starter example + promo/docs site), the **AI toolkit** (`@quoin/mcp`, the Claude Code plugin, scaffolded `AGENTS.md`/`llms.txt`, §12), monorepo + **config packages** tooling (Turborepo, Changesets, ESLint/Prettier/Knip/commitlint/Husky), generated-types glue, tests, and DX docs.

## 11. Suggested build order (sub-projects, each its own spec → plan → implementation)

1. **Core + schema + codegen** (`core`, `cli`) — the typed foundation everything else reads.
2. **React runtime + standalone canvas** (`react`) — `useField`, EditContext, iframe portal; provable with a no-server demo.
3. **Admin shell** (`admin`) — block CRUD/reorder, sidebar, richtext, undo/redo, wired to the runtime.
4. **GitHub adapter + server + Tier 1 auth** (`adapter-github`, `server`) — persistence and login.
5. **Astro integration + `apps/web`** — scaffold the example/promo/docs app from astro-starter (§3.1.2): the monospace landing block-page (reference block library), the in-memory-adapter live playground ("Edit this page"), the custom MDX docs collection, build-time render, `/admin` route, API routes, end-to-end. (Monorepo tooling — pnpm + Turborepo + Changesets + lint/format/commit hooks + the config packages — is set up first, in step 0/1.)
6. **AI toolkit** (`@quoin/mcp`, `plugin/`, CLI generators + scaffolded `AGENTS.md`/`llms.txt`) — §12. Build after `cli`/`react`/`admin` exist (the MCP renders via the runtime and wraps the generators). The render→screenshot loop depends on the iframe canvas (step 2).
7. **(Later)** Tier 2 auth, additional adapters/media stores, additional editor runtimes, edit-time AI assist + content-ops MCP.

## 12. AI-native developer experience

Quoin is built to be operated by AI coding agents — to **build the app** and to **produce good
design** with equal ease. Three pillars (edit-time/in-admin AI assist is **out of scope for v1**).

### Pillars

1. **Context & guardrails.** `create quoin` scaffolds project-aware **`AGENTS.md`**, **`.cursor/rules`**,
   and **`llms.txt`** encoding Quoin conventions (isomorphic `useField`, `block.config.ts`,
   the `quoin.config.ts` collection/field model, the input registry, design tokens, value-is-JSON,
   file layout) _plus_ the project's own collections/blocks. **Strong types + Zod + codegen** (§4.5)
   are the primary correctness guardrail — generated types make agent code self-checking; `tsc`/
   ESLint/Zod give fast feedback.
2. **Agent skills.** Packaged, invokable procedures (below).
3. **MCP + generators + visual feedback.** `@quoin/mcp` (dev/design scope) exposes schema
   introspection, scaffolding (wrapping the CLI generators), `validate`/`typecheck`, and
   **`render_block`/`render_page` → screenshot** for the design-iteration loop. Generators live in
   `@quoin/cli` (`quoin add block|collection|input|page`).

### Skills

- **Dev:** `create-block`, `create-collection`, `create-input`, `create-admin-page`, `setup`.
- **Design** (lean on the render→screenshot loop): `design-website`, `design-block`, `theme`, `polish`.
- **Content:** `seed-content`, `write-copy`.

### Distribution (layered)

- **Claude Code plugin** (ships from the repo) bundling the skills + slash commands + the MCP server
  — the first-class Claude Code experience (`/plugin install`).
- **`@quoin/mcp`** published standalone so Cursor/Windsurf/any MCP client (and the plugin) can use it.
- **`create quoin`** scaffolds editor-agnostic, project-aware `AGENTS.md` + `.cursor/rules` + `llms.txt`
  into the user's repo (owned/editable by them).
- **`@quoin/cli`** houses the generators (`quoin add …`), invoked by both skills and humans.
- Skill definitions live in **one shared source** consumed by both the plugin and the CLI scaffolder
  (no duplication).

### Why this makes AI design _good_, not just functional

The differentiator is the **render → screenshot → critique loop**: agents _see_ their output (via the
MCP using the iframe canvas / a headless browser) and iterate, instead of generating markup blind.
Paired with a curated design-token system, a block/template **registry** (shadcn-style
`quoin add block hero` from a vetted catalog), and a **block gallery / preview route** as screenshot
targets.

### Out of scope (v1)

Edit-time/in-admin AI assist (copy, alt-text, translation, block suggestions) — a different audience
(content editors), deferred. The content-operations MCP is deferred with it.

## 13. Open items deferred to per-package specs

- Exact adapter method signatures — including the **`changeset` shape** for batch `commit` (text writes, deletes, binary additions) and content-file layout conventions.
- `useField` field-type catalog and per-type return shapes.
- Codegen mechanism detail: dry-render vs static analysis (and empty-state handling).
- Richtext serialization formats per collection `format` (`json` vs `mdx`).
- Allowlist format and session/token lifetimes for Tier 1 auth.
- Media path conventions and large-binary handling on GitHub.
- Reconciling Strelka's `blockDefs`/`AdminFields` field-definition concepts with our hybrid schema (§4).
- Final shadcn theme token values for light + dark, and the exact monospace/radius treatment to match the Strelka aesthetic.
- The boundary between the Zustand+Immer editor store (blocks-field editing) and react-hook-form (self-contained forms) — when a collection document embeds a blocks field, which owns state.
