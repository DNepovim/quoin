# Git-based CMS + Visual Editor — Design

**Date:** 2026-06-23
**Status:** Approved (brainstorming complete; pending detailed implementation plan)
**Working name:** OurCMS

## 1. Overview

Two standalone-but-integrated products, designed to be usable separately and excellent together:

1. **The CMS** — a git-based, config/schema-driven headless CMS (in the spirit of TinaCMS / Decap). Framework-neutral data core, strongly-typed schemas, emits JSON/MDX, talks to backends through a pluggable adapter API. Default adapter targets GitHub and works naturally with Astro.
2. **The visual editor** — a React block editor (in the spirit of ReactBricks). Developers write one React block template that is used in **both** the CMS and the public website. Editable regions are declared with a `useField` hook that returns plain values on the public site and content-editable props inside the CMS.

Both ship as a versioned npm package suite from our own monorepo and are imported into each user project.

### Non-goals (explicitly out of scope)

- **Cross-framework block reuse.** A block is a React component; it cannot run verbatim in Svelte/Vue. Framework-agnosticism is achieved only at the **data layer** (content is just JSON/MDX). Additional editor *runtimes* (Svelte/Vue) may be added later behind a runtime interface, but each framework re-authors its own blocks.
- **Editorial workflow (branch/PR per entry)** in v1 — see §7.
- **A hosted SaaS backend** — everything is self-hosted by the user.

## 2. Key decisions (resolved during brainstorming)

| # | Decision | Choice |
|---|----------|--------|
| 1 | Framework scope | **React-first**; framework-neutral data core; **Astro** as primary integration target. Cross-framework block reuse out of scope. |
| 2 | Public-site rendering of React blocks | Astro renders React blocks at **build time → zero client JS** by default; `client:*` only for blocks flagged interactive. |
| 3 | Editor canvas | **React block tree portaled into an `<iframe>`** (single React tree → context flows; iframe → bulletproof style isolation). |
| 4 | Block schema source | **Hybrid**: inline `useField({...})` for content fields + `block.config.ts` for options/metadata; types via build-time extraction + config. |
| 5 | Content model | **Both** block-pages (→ JSON) and collections (→ MDX/JSON), Astro-content-collections friendly. |
| 6 | Git workflow | **Direct commit + optional `draft` flag.** No PR/editorial workflow in v1. |
| 7 | Per-project topology | **Single Astro app**; admin mounted as a `client:only` route; blocks in `src/blocks` shared by pages + admin. Monorepo is an advanced opt-in. |
| 8 | Auth model | **Model 2**: separate admin login + **GitHub App** for commits (browser never holds a GitHub token). |
| 9 | Auth storage default | **Tier 1 (no DB)**: stateless JWT session (httpOnly cookie) + static config allowlist + GitHub App key in env. Better Auth + DB is the Tier 2 upgrade. |
| 10 | Backend packaging | Mounted in the user's Astro API routes (`/api/cms/*`); rides along with the site's serverless functions. |

### Tooling defaults (revisitable during per-package specs)

- **Admin UI:** **ported from the Strelka `@strelka/admin-ui` library** (see §5.1) — same components, behavior, and visual design, with **Emotion styled-components rewritten to Tailwind**.
- **Richtext:** Tiptap (React-native, headless) — adds rich text on top of Strelka's plain-text inline editing (`use-editable`).
- **Drag/drop:** dnd-kit (already used by Strelka — no change).
- **Headless primitives:** Headless UI (already used by Strelka) instead of Radix.
- **Form/editor state:** Formik (as Strelka uses) for the active document's field values; undo/redo deferred (layered on Formik state snapshots later) — this supersedes the earlier Zustand + Immer pick.
- **Tables:** `@tanstack/react-table` (as Strelka uses).
- **Validation:** Zod (shared between runtime and codegen).
- **Media:** pluggable media store; default commits binaries to a configured repo path.

## 3. Architecture

### 3.1 Our product — published package suite (own pnpm monorepo)

```
@ourcms/core              framework-neutral content model, schema, validation, type defs,
                          AdapterInterface, AuthProvider interface
@ourcms/react             useField / useBlock runtime, EditContext, BlockProps, iframe canvas host
@ourcms/admin             the admin SPA / editor UI (mounted as a client:only route)
@ourcms/adapter-github    GitHub adapter — client half + server half (GitHub App commits)
@ourcms/server            mountable backend handlers (auth + adapter server half); Web-standard/Hono
@ourcms/cli               scaffolding, codegen (dry-render + config extraction), type generation
```

The user pins versions (e.g. `@ourcms/admin@^1.4.0`) and updates like any dependency.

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
      api/cms/[...path].ts            mounts @ourcms/server handlers (auth + adapter)
  cms.config.ts                       adapter + auth + collections config
  ourcms/generated/                   generated types + block/schema manifest (from @ourcms/cli)
  content/                            JSON/MDX written by the adapter (read by Astro at build)
```

The same `src/blocks/*` are imported by **both** Astro pages (build-time render, zero JS; code-split away from public bundles) and the admin SPA (client-only React). No monorepo or workspace wiring required. Monorepo with `apps/web + apps/admin + packages/blocks` is documented as an advanced opt-in for independently-deployed admins.

### 3.3 Why the admin must build inside the user's project

The admin imports the user's React block components to render them in the canvas. Blocks are code, so whoever renders them must compile them. Therefore the admin (and its block registry) is built within the user's project — there is no generic pre-built admin that loads arbitrary user blocks at runtime. The `client:only` route is the simplest realization of this.

## 4. Blocks and schema (hybrid model)

### 4.1 Content fields — inline `useField`

```tsx
// src/blocks/Hero.tsx
export default function Hero({ options }: BlockProps<typeof config>) {
  const headline    = useField({ name: 'headline', type: 'text',
                                  label: 'Section heading', required: true,
                                  placeholder: 'Fill some heading' })
  const subheadline = useField({ name: 'subheadline', type: 'richtext', label: 'Subheading' })
  const bg          = useField({ name: 'background', type: 'image', label: 'Background image' })
  const cta         = useField({ name: 'cta', type: 'link', label: 'Call to action' })

  return (
    <section data-variant={options.variant} data-dark={options.dark}
             style={{ backgroundImage: `url(${bg.src})` }}>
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
  interactive: false,            // → no client:* on the public site; not hydrated in canvas
  options: {
    variant: { type: 'select', label: 'Layout', options: ['centered', 'left'], default: 'centered' },
    dark:    { type: 'boolean', label: 'Dark mode', default: false },
  },
})
```

### 4.3 `useField` behavior by context

| Context | How the block runs | `useField` returns |
|---|---|---|
| Public Astro site | React rendered at build → static HTML, 0 JS | the plain value (spread into the tag) |
| CMS visual editor | React rendered + hydrated inside `EditContext` | value **+** `contentEditable`/`onInput`/`data-field-id` props, and registers the field for the sidebar |
| Interactive on public (opt-in) | React with `client:*` (when `interactive: true`) | the plain value (normal client component) |

The mode switch is just context presence: editor wraps the canvas in `<EditContext>`; the public site has no provider.

### 4.4 Field placement

- **Inline-editable types** (text, richtext): edited in place in the canvas; also visible in the sidebar.
- **Non-inline types** (image, link, select, boolean, number, date, reference, list/group, color): edited in the **sidebar**; selecting the block (or its element) focuses the relevant control.
- **Block options** (from `block.config.ts`): always in the sidebar.

### 4.5 Types & codegen

`@ourcms/cli` produces strongly-typed schemas + a block/schema manifest by combining:
1. **Build-time extraction** of inline `useField` calls (dry render with a recording context, or static analysis), and
2. The static `block.config.ts` files.

Output lands in `ourcms/generated/` (block prop types, `BlockProps<typeof config>`, content/collection types). Field validation uses **Zod**, shared between the runtime and the generated types. The CMS therefore knows a block's options and metadata **without rendering it**; only content-field *discovery* uses extraction.

## 5. Visual editor / canvas

- The canvas is a React block tree **portaled into an `<iframe>`**. Because it is a portal (not a separate React root), context (edit mode, drag state, selection store) flows across the iframe boundary; because it is an iframe, styles are fully isolated in both directions.
- The block package exports a contract the editor consumes:

```ts
export const blocks   = { Hero, Feature, /* ... */ }   // components
export const globalCss = '/path/to/site.css'           // compiled site styles → injected into iframe <head>
export const Shell     = SiteLayout                     // header/footer/body classes/container
```

- The editor injects `globalCss` + the site's fonts into the iframe `<head>` and wraps blocks in `Shell`, achieving **production fidelity with no running site** — so the visual editor works **standalone**.
- Selection/hover overlays render **inside** the iframe (so they track scroll/layout); the editor chrome (sidebar, toolbar) lives in the **parent** document.
- **Gotchas to handle deliberately:** pointer events / `getBoundingClientRect` are relative to the iframe — dnd-kit and overlays must use the iframe's `document`/`window`; fonts must be injected or text metrics drift; contentEditable selection APIs operate on the iframe document.
- **Block CRUD + reorder:** drag-and-drop via dnd-kit. **Undo/redo:** command pattern over a Zustand+Immer store.
- **Richtext:** Tiptap (headless), serialized appropriately per content shape (HTML/JSON for block-pages; MDX-compatible for MDX collections).

## 5.1 Admin UI — ported from Strelka `@strelka/admin-ui` (Emotion → Tailwind)

`@ourcms/admin`'s UI layer is **ported from the existing Strelka admin-ui library**
(`DNepovim/strelka-frontend`, branch `admin`, `libs/admin`). Components are kept **as-is in
structure, behavior, and visual design**; the only systematic change is **replacing Emotion
styled-components with Tailwind utility classes**. The Strelka library is also a strong
validation of this design — its `EditorContext` + `useValue` + `AddFields` pattern is the same
"inline-edit a field → extra fields appear in the sidebar" model we designed independently.

### Adopt vs. adapt

- **Adopt as-is (port to Tailwind):** the components, their markup, interaction, and look.
- **Adapt to our architecture:** Strelka renders the block preview directly in the admin's own
  DOM and binds via Formik paths (`blocks[order].fields.name.value`) against a Firebase backend.
  We keep our **iframe-portal canvas** (§5), our **isomorphic `useField`** (Strelka's `useValue`
  is editor-only; ours also returns plain values on the public Astro site), our **git adapters**
  (§7), and **Model 2 auth** (§8). So the ported `BlockEditorPreview` renders into the iframe
  canvas, and `useField` generalizes `useValue`.

### Component inventory to port

| Strelka component | Role | Notes for port |
|---|---|---|
| `EditorContext` (`useValue`, `EditorProvider`, reducer) | inline-edit registry + sidebar field registration | becomes the basis of `@ourcms/react` `EditContext` + `useField` |
| `BlockEditor` | preview (4fr) + `AddFields` sidebar (1fr) grid | Tailwind grid; preview hosted in iframe canvas |
| `BlockEditorPreview` | renders blocks from `blockDefs` registry, sortable | |
| `BlockSortableWrapper` / `BlockSortableItem` | dnd-kit reorder + per-block controls (move ↑/↓, add ↑/↓, remove) | dnd-kit kept; sensors must use the iframe document (§5 gotchas) |
| `Repeater` / `SortableWrapper` | nested repeatable fields | |
| `AddFields` | renders a focused field's extra inputs in the sidebar | |
| `form/Field`, `TextInput`, `TextAreaInput`, `SelectInput`, `ToggleInput`, `TitleInput`, `EditableUrl` | Formik-bound form inputs | port styling; keep Formik binding; `SelectInput` is currently commented out and must be implemented |
| `Sidebar`, `Navigation`, `UserBox`, `UserPicture` | admin chrome / nav | |
| `Table` (+`HeadCell`/`BodyCell`/`Title`/`Date`/`EmptyCell`) | tanstack-table list views | |
| `ButtonGroup`, `Button`/`ButtonLink`, `SimpleButton` | actions | |
| `Popover` (react-tiny-popover), `Disclosure`, `SiteHeader`, `PageSection` | misc layout/overlay | `Disclosure` already wires dnd-kit `useSortable` |
| `blockDefs` (`Block`, `BlockDef`, `AdminFields`, `GroupDef`/`FieldDef`, `InputDefs`) | block/field definition types | reconcile with our hybrid schema (§4) |

### Design tokens → Tailwind theme

Carry Strelka's `theme.ts` / `global.ts` into `tailwind.config` + a base layer:

- **Font:** `"Noto Sans Mono", monospace` (body default).
- **Border:** `1px solid #ccc` (the ubiquitous flat border — map to a `border-default` token).
- **Colors:** `brand #ccc`, `backgroundGray #eee`, `text #000`, `danger #f00`, `bodyBackground #f8f8f8`, `green #93b685`.
- **Surfaces:** white cards on `#f8f8f8` body; `4px` radius on the editor preview; `circled` buttons fully rounded.
- **Motion:** `~300ms ease-in-out` transitions (sidebar collapse, disclosure, toggle).

### Dependencies retained from Strelka (replacing Emotion with Tailwind)

`@dnd-kit/core` · `@dnd-kit/sortable` · `@dnd-kit/modifiers` · `@dnd-kit/utilities` · `@headlessui/react`
· `@tanstack/react-table` · `formik` · `react-textarea-autosize` · `use-editable` · `react-tiny-popover`
· `react-toggle` (or reimplement with Tailwind) · `react-icons` · `webalize` · `uuid` · `lodash`.
Removed: `@emotion/react`, `@emotion/styled`, `@emotion/is-prop-valid`, `@remix-run/react`
(routing is admin-SPA-specific, not Remix).

## 6. Content model

Two content shapes, both mapping to git files (Astro-content-collections friendly):

- **Block-pages** → JSON: an ordered list of block instances (`{ block: 'hero', id, fields, options }`). Edited in the visual editor.
- **Collections** (blog posts, authors, …) → **MDX or JSON** with frontmatter, schema-defined, form-edited. A block-list can also appear as a *field type* inside a collection document (so the visual editor can edit a blocks-field within a structured document).

The `draft` flag lives in content and excludes entries from production builds until toggled.

## 7. Git & adapters

- **Adapter interface** (`@ourcms/core`): `list`, `read`, `write`, `delete`, `uploadMedia` (exact surface defined in the adapter spec). Designed for **direct commit + optional drafts**; no branch/PR semantics in v1.
- **GitHub adapter** (`@ourcms/adapter-github`) is **server-backed**, with two halves:
  - *Client half* (in the admin): calls backend endpoints (`save`, `list`, `read`, `upload`).
  - *Server half* (in `@ourcms/server`, mounted in Astro API routes): validates the session, then uses the **GitHub App** installation token to commit. Commits are authored with the editor's name/email so history attributes the human, while the App is the committer.
- **Write path:** admin (browser) → `/api/cms/save` → session check → GitHub App commit.
- **Media:** pluggable media store; default commits binaries to a configured repo path via the adapter. External stores (S3/Cloudinary) implement the same interface.

## 8. Auth (Model 2, Tier 1 default)

Two distinct concerns, deliberately separated:

- **(A) Authentication into the admin** — *who is this editor?* → a logged-in session.
- **(B) Authorization to the GitHub API** — *is this commit allowed?* → handled by the GitHub App server-side. **The browser never holds a GitHub token.**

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

1. **Core/Schema architect** — `@ourcms/core`, schema + Zod validation, `@ourcms/cli` codegen (dry-render + config extraction), adapter interface, `@ourcms/adapter-github` + `@ourcms/server` (GitHub App, Tier 1 auth).
2. **Editor/DX engineer** — `@ourcms/react` runtime (`useField`/`useBlock`, `EditContext`, generalizing Strelka's `useValue`), iframe canvas host, in-place editing, dnd-kit reorder, sidebar, Tiptap richtext. **Owns the Strelka `admin-ui` → Tailwind port** (§5.1).
3. **Integration & docs** — `@ourcms/admin` assembly, the end-to-end contract, example Astro site, generated-types glue, tests, and DX documentation.

## 11. Suggested build order (sub-projects, each its own spec → plan → implementation)

1. **Core + schema + codegen** (`core`, `cli`) — the typed foundation everything else reads.
2. **React runtime + standalone canvas** (`react`) — `useField`, EditContext, iframe portal; provable with a no-server demo.
3. **Admin shell** (`admin`) — block CRUD/reorder, sidebar, richtext, undo/redo, wired to the runtime.
4. **GitHub adapter + server + Tier 1 auth** (`adapter-github`, `server`) — persistence and login.
5. **Astro integration + example site** — build-time render, `/admin` route, API routes, end-to-end.
6. **(Later)** Tier 2 auth, additional adapters/media stores, additional editor runtimes.

## 12. Open items deferred to per-package specs

- Exact adapter method signatures and content-file layout conventions.
- `useField` field-type catalog and per-type return shapes.
- Codegen mechanism detail: dry-render vs static analysis (and empty-state handling).
- Richtext serialization formats per content shape (block-page JSON vs MDX collections).
- Allowlist format and session/token lifetimes for Tier 1 auth.
- Media path conventions and large-binary handling on GitHub.
- Reconciling Strelka's `blockDefs`/`AdminFields` types with our hybrid schema (§4), and how Formik form state coexists with (eventual) command-pattern undo/redo.
- Whether to keep `react-toggle` / `react-tiny-popover` or reimplement them with Tailwind + Headless UI during the port.
