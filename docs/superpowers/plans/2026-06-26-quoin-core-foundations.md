# @quoin/core Foundations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the React-free data layer of `@quoin/core` — the field/collection schema types, value validation, content (de)serialization, content-file path mapping, the adapter + auth contracts, and an in-memory adapter — as the typed foundation every other Quoin package consumes.

**Architecture:** Pure TypeScript + Zod, no React, no I/O beyond the adapter abstraction. Everything is unit-testable in isolation. Field definitions compile to Zod schemas (one builder), documents validate and (de)serialize to JSON or MDX, and collections map to file paths per the spec's storage table. The adapter contract is a batch `commit(changeset)` so a single Publish flushes the whole working set as one commit.

**Tech Stack:** TypeScript 5.9, **Zod 4**, `gray-matter` (MDX frontmatter), tsup (ESM build), Vitest 3.

**Spec:** `docs/superpowers/specs/2026-06-23-git-cms-visual-editor-design.md` (§4 schema, §6/§6.1 content model, §6.3 validation, §7 adapters).

## Global Constraints

- **Package:** `@quoin/core`, ESM only, built with tsup; the skeleton (`packages/core`) already exists from the scaffold plan.
- **No React, no Node-only APIs in the public surface.** Pure functions + types; the only I/O is via the `Adapter` interface (implementations live elsewhere; the in-memory one here is pure).
- **Validation:** Zod 4 (`zod@^4`). Field definitions build Zod schemas; documents validate against them.
- **Field types (built-in):** `text`, `textarea`, `richtext`, `code`, `number`, `boolean`, `select`, `multiselect`, `date`, `image`, `file`, `link`, `color`, `reference`, `list`, `group`, `json`, `blocks`. Custom inputs are referenced by string `type`.
- **Path mapping (spec §6), `path` default `content/<name>`, `<ext>` from `format` (`json`→`.json`, `mdx`→`.mdx`):**
  - single, no i18n: `<path>.<ext>` · single, i18n: `<path>/<locale>.<ext>`
  - multiple, no i18n: `<path>/<slug>.<ext>` · multiple, i18n: `<path>/<locale>/<slug>.<ext>`
- **Adapter:** read side `list`/`read`; write side a single batch `commit(changeset)`.
- **Commits:** Conventional Commits (commitlint is active from the scaffold). Use `feat(core):` / `test(core):` etc.
- **Out of scope:** `defineInput` component contract and `pages` (React — `@quoin/react`/`@quoin/admin`); the CLI codegen and inline-`useField` extraction; the GitHub adapter; auth implementations (only the `AuthProvider` _type_ is here).

## File structure

```
packages/core/src/
  fields/types.ts        FieldDef discriminated union + common props
  fields/schema.ts       buildFieldSchema(fieldDef) -> ZodType
  collections/types.ts   CollectionDef, QuoinConfig, BlockConfig, defineConfig, defineBlockConfig
  collections/path.ts    resolveContentPath(name, def, opts)
  content/serialize.ts   serializeDocument / parseDocument (json + mdx)
  validate.ts            validateDocument(collectionDef, data)
  adapter/types.ts       ChangeOp, Changeset, Adapter, AuthProvider
  adapter/memory.ts      createMemoryAdapter()
  index.ts               public barrel
```

---

### Task 1: Add dependencies and remove the placeholder export

**Files:**

- Modify: `packages/core/package.json` (add `zod`, `gray-matter`)
- Modify: `packages/core/src/index.ts` (drop the `version` stub; it returns in Task 9)
- Modify: `packages/core/src/index.test.ts` (delete — replaced by module-level tests)

**Interfaces:**

- Consumes: the existing skeleton (Task 4 of the scaffold plan).
- Produces: `@quoin/core` depends on `zod@^4` and `gray-matter@^4`.

- [ ] **Step 1: Add dependencies to `packages/core/package.json`**

Add a `dependencies` block:

```json
"dependencies": {
  "gray-matter": "^4.0.3",
  "zod": "^4.0.0"
}
```

- [ ] **Step 2: Remove the skeleton smoke test**

Delete `packages/core/src/index.test.ts` (its behavior is superseded by per-module tests).

- [ ] **Step 3: Empty the entry barrel (temporarily)**

Replace `packages/core/src/index.ts` with:

```ts
export {}
```

- [ ] **Step 4: Install**

Run: `pnpm install`
Expected: `zod` and `gray-matter` resolved under `@quoin/core`.

- [ ] **Step 5: Commit**

```bash
git add packages/core/package.json packages/core/src pnpm-lock.yaml
git commit -m "chore(core): add zod + gray-matter, clear skeleton stub"
```

---

### Task 2: Field definition types

**Files:**

- Create: `packages/core/src/fields/types.ts`

**Interfaces:**

- Consumes: `zod`.
- Produces: `FieldDef` (discriminated union), `BaseFieldDef`, and each per-type interface. Later tasks switch on `def.type`.

- [ ] **Step 1: Create `packages/core/src/fields/types.ts`**

```ts
import type { ZodType } from 'zod'

/** Props shared by every field definition. */
export interface BaseFieldDef {
  label?: string
  required?: boolean
  description?: string
  placeholder?: string
  default?: unknown
  /** Optional extra Zod validation, intersected with the type's base schema. */
  validate?: ZodType
  /** Conditional visibility, evaluated against the whole document. */
  showIf?: (doc: Record<string, unknown>) => boolean
}

export interface StringFieldDef extends BaseFieldDef {
  type: 'text' | 'textarea' | 'richtext' | 'code'
}
export interface NumberFieldDef extends BaseFieldDef {
  type: 'number'
}
export interface BooleanFieldDef extends BaseFieldDef {
  type: 'boolean'
}
export interface DateFieldDef extends BaseFieldDef {
  type: 'date'
}
export interface SelectOption {
  value: string
  label: string
}
export interface SelectFieldDef extends BaseFieldDef {
  type: 'select' | 'multiselect'
  options: ReadonlyArray<string | SelectOption>
}
export interface MediaFieldDef extends BaseFieldDef {
  type: 'image' | 'file'
}
export interface LinkFieldDef extends BaseFieldDef {
  type: 'link'
}
export interface ColorFieldDef extends BaseFieldDef {
  type: 'color'
}
export interface ReferenceFieldDef extends BaseFieldDef {
  type: 'reference'
  collection: string
  multiple?: boolean
}
export interface ListFieldDef extends BaseFieldDef {
  type: 'list'
  of: FieldDef
}
export interface GroupFieldDef extends BaseFieldDef {
  type: 'group'
  fields: Record<string, FieldDef>
}
export interface JsonFieldDef extends BaseFieldDef {
  type: 'json'
}
export interface BlocksFieldDef extends BaseFieldDef {
  type: 'blocks'
}
/** A custom-input field referenced by its registered name. */
export interface CustomFieldDef extends BaseFieldDef {
  type: `custom:${string}`
}

export type FieldDef =
  | StringFieldDef
  | NumberFieldDef
  | BooleanFieldDef
  | DateFieldDef
  | SelectFieldDef
  | MediaFieldDef
  | LinkFieldDef
  | ColorFieldDef
  | ReferenceFieldDef
  | ListFieldDef
  | GroupFieldDef
  | JsonFieldDef
  | BlocksFieldDef
  | CustomFieldDef
```

- [ ] **Step 2: Typecheck the new module**

Run: `pnpm --filter @quoin/core exec tsc --noEmit`
Expected: exits 0 (types compile; the recursive `FieldDef` references in `ListFieldDef`/`GroupFieldDef` resolve).

- [ ] **Step 3: Commit**

```bash
git add packages/core/src/fields/types.ts
git commit -m "feat(core): add field definition types"
```

---

### Task 3: Field → Zod schema builder

**Files:**

- Create: `packages/core/src/fields/schema.ts`
- Test: `packages/core/src/fields/schema.test.ts`

**Interfaces:**

- Consumes: `FieldDef` (Task 2), `zod`.
- Produces: `buildFieldSchema(def: FieldDef): ZodType` — base schema per type, with `required` (else `.optional()`), `default`, and an intersected custom `validate`. Used by `validateDocument` (Task 6).

- [ ] **Step 1: Write the failing test**

`packages/core/src/fields/schema.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { buildFieldSchema } from './schema'

describe('buildFieldSchema', () => {
  it('required text rejects missing, accepts a string', () => {
    const s = buildFieldSchema({ type: 'text', required: true })
    expect(s.safeParse('hi').success).toBe(true)
    expect(s.safeParse(undefined).success).toBe(false)
  })

  it('optional by default', () => {
    const s = buildFieldSchema({ type: 'text' })
    expect(s.safeParse(undefined).success).toBe(true)
  })

  it('select restricts to options', () => {
    const s = buildFieldSchema({
      type: 'select',
      required: true,
      options: ['a', { value: 'b', label: 'B' }],
    })
    expect(s.safeParse('a').success).toBe(true)
    expect(s.safeParse('b').success).toBe(true)
    expect(s.safeParse('c').success).toBe(false)
  })

  it('image expects a media object with src', () => {
    const s = buildFieldSchema({ type: 'image', required: true })
    expect(s.safeParse({ src: '/a.png', alt: 'x' }).success).toBe(true)
    expect(s.safeParse({ alt: 'x' }).success).toBe(false)
  })

  it('reference single is a string, multiple is an array', () => {
    expect(
      buildFieldSchema({ type: 'reference', collection: 'a', required: true }).safeParse('id')
        .success,
    ).toBe(true)
    expect(
      buildFieldSchema({
        type: 'reference',
        collection: 'a',
        multiple: true,
        required: true,
      }).safeParse(['x', 'y']).success,
    ).toBe(true)
  })

  it('list validates each item against `of`', () => {
    const s = buildFieldSchema({ type: 'list', required: true, of: { type: 'number' } })
    expect(s.safeParse([1, 2]).success).toBe(true)
    expect(s.safeParse([1, 'x']).success).toBe(false)
  })

  it('group validates nested fields', () => {
    const s = buildFieldSchema({
      type: 'group',
      required: true,
      fields: { n: { type: 'number', required: true } },
    })
    expect(s.safeParse({ n: 3 }).success).toBe(true)
    expect(s.safeParse({ n: 'x' }).success).toBe(false)
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @quoin/core test`
Expected: FAIL — cannot find module `./schema`.

- [ ] **Step 3: Implement `packages/core/src/fields/schema.ts`**

```ts
import { z, type ZodType } from 'zod'
import type { FieldDef, SelectFieldDef } from './types'

const mediaSchema = z.object({
  src: z.string(),
  alt: z.string().optional(),
  width: z.number().optional(),
  height: z.number().optional(),
})

const linkSchema = z.object({
  href: z.string(),
  label: z.string().optional(),
})

function selectValues(def: SelectFieldDef): [string, ...string[]] {
  const values = def.options.map((o) => (typeof o === 'string' ? o : o.value))
  return values as [string, ...string[]]
}

/** Base schema for a field type, before required/default/custom-validate are applied. */
function baseSchema(def: FieldDef): ZodType {
  switch (def.type) {
    case 'text':
    case 'textarea':
    case 'richtext':
    case 'code':
    case 'color':
      return z.string()
    case 'number':
      return z.number()
    case 'boolean':
      return z.boolean()
    case 'date':
      return z.string() // ISO 8601 string
    case 'select':
      return z.enum(selectValues(def))
    case 'multiselect':
      return z.array(z.enum(selectValues(def)))
    case 'image':
    case 'file':
      return mediaSchema
    case 'link':
      return linkSchema
    case 'reference':
      return def.multiple ? z.array(z.string()) : z.string()
    case 'list':
      return z.array(buildFieldSchema(def.of))
    case 'group': {
      const shape: Record<string, ZodType> = {}
      for (const [key, field] of Object.entries(def.fields)) {
        shape[key] = buildFieldSchema(field)
      }
      return z.object(shape)
    }
    case 'json':
      return z.unknown()
    case 'blocks':
      // Block instances: { block, id, fields, options }. Detailed per-block
      // validation happens in the runtime; here we accept structured entries.
      return z.array(
        z.object({
          block: z.string(),
          id: z.string(),
          fields: z.record(z.string(), z.unknown()).optional(),
          options: z.record(z.string(), z.unknown()).optional(),
        }),
      )
    default:
      // custom:<name> — opaque at the core level; the custom input validates in the runtime.
      return z.unknown()
  }
}

/** Build a Zod schema for a field definition, applying required/default/custom validate. */
export function buildFieldSchema(def: FieldDef): ZodType {
  let schema = baseSchema(def)
  if (def.validate) schema = z.intersection(schema, def.validate)
  if (!def.required) schema = schema.optional()
  if (def.default !== undefined) schema = schema.default(def.default)
  return schema
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm --filter @quoin/core test`
Expected: PASS (all cases in `schema.test.ts`).

- [ ] **Step 5: Commit**

```bash
git add packages/core/src/fields/schema.ts packages/core/src/fields/schema.test.ts
git commit -m "feat(core): build Zod schemas from field definitions"
```

---

### Task 4: Collection, config, and block-config types

**Files:**

- Create: `packages/core/src/collections/types.ts`

**Interfaces:**

- Consumes: `FieldDef` (Task 2).
- Produces: `SingleCollectionDef`, `MultipleCollectionDef`, `CollectionDef`, `QuoinConfig`, `BlockConfig`, and the identity helpers `defineConfig` / `defineBlockConfig`. `resolveContentPath` (Task 5) and `validateDocument` (Task 6) consume `CollectionDef`.

- [ ] **Step 1: Create `packages/core/src/collections/types.ts`**

```ts
import type { FieldDef } from '../fields/types'

export type ContentFormat = 'json' | 'mdx'

interface BaseCollectionDef {
  label: string
  /** Base path; default `content/<collectionName>`. */
  path?: string
  format?: ContentFormat
  /** Document-per-locale storage when true. */
  i18n?: boolean
  fields: Record<string, FieldDef>
}

export interface SingleCollectionDef extends BaseCollectionDef {
  type: 'single'
}

export interface ListViewDef {
  columns?: string[]
  search?: string[]
  /** Field name; prefix with `-` for descending (e.g. `-date`). */
  sort?: string
}

export interface MultipleCollectionDef extends BaseCollectionDef {
  type: 'multiple'
  /** Which field the filename slug derives from. */
  slug: { from: string }
  list?: ListViewDef
}

export type CollectionDef = SingleCollectionDef | MultipleCollectionDef

/** Opaque at the core (React-free) level; refined by @quoin/react. */
export interface InputDef {
  name: string
  defaultValue?: unknown
}

export interface QuoinConfig {
  collections: Record<string, CollectionDef>
  inputs?: InputDef[]
  locales?: string[]
  defaultLocale?: string
}

export interface BlockConfig {
  name: string
  label: string
  category?: string
  /** Whether the block needs client hydration (gets a client:* directive). */
  interactive?: boolean
  options?: Record<string, FieldDef>
}

/** Typed identity helper for `quoin.config.ts`. */
export function defineConfig(config: QuoinConfig): QuoinConfig {
  return config
}

/** Typed identity helper for `block.config.ts`. */
export function defineBlockConfig(config: BlockConfig): BlockConfig {
  return config
}
```

- [ ] **Step 2: Typecheck**

Run: `pnpm --filter @quoin/core exec tsc --noEmit`
Expected: exits 0.

- [ ] **Step 3: Commit**

```bash
git add packages/core/src/collections/types.ts
git commit -m "feat(core): add collection/config/block-config types"
```

---

### Task 5: Content-file path mapping

**Files:**

- Create: `packages/core/src/collections/path.ts`
- Test: `packages/core/src/collections/path.test.ts`

**Interfaces:**

- Consumes: `CollectionDef` (Task 4).
- Produces: `resolveContentPath(name, def, opts?)` implementing the spec §6 table.

- [ ] **Step 1: Write the failing test**

`packages/core/src/collections/path.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { resolveContentPath } from './path'
import type { CollectionDef } from './types'

const single: CollectionDef = { type: 'single', label: 'Home', fields: {} }
const multiple: CollectionDef = {
  type: 'multiple',
  label: 'Blog',
  slug: { from: 'title' },
  fields: {},
}

describe('resolveContentPath', () => {
  it('single, default path + json', () => {
    expect(resolveContentPath('home', single)).toBe('content/home.json')
  })

  it('single, custom path + mdx', () => {
    expect(resolveContentPath('home', { ...single, path: 'src/content/home', format: 'mdx' })).toBe(
      'src/content/home.mdx',
    )
  })

  it('single, i18n', () => {
    expect(resolveContentPath('home', { ...single, i18n: true }, { locale: 'cs' })).toBe(
      'content/home/cs.json',
    )
  })

  it('multiple, default', () => {
    expect(resolveContentPath('blog', multiple, { slug: 'hello' })).toBe('content/blog/hello.json')
  })

  it('multiple, custom path + mdx + i18n', () => {
    expect(
      resolveContentPath(
        'blog',
        { ...multiple, path: 'src/content/blog', format: 'mdx', i18n: true },
        {
          slug: 'hello',
          locale: 'en',
        },
      ),
    ).toBe('src/content/blog/en/hello.mdx')
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @quoin/core test -- path`
Expected: FAIL — cannot find module `./path`.

- [ ] **Step 3: Implement `packages/core/src/collections/path.ts`**

```ts
import type { CollectionDef } from './types'

export interface PathOpts {
  slug?: string
  locale?: string
}

/** Resolve the on-disk path for a collection document (spec §6). */
export function resolveContentPath(name: string, def: CollectionDef, opts: PathOpts = {}): string {
  const base = def.path ?? `content/${name}`
  const ext = def.format === 'mdx' ? 'mdx' : 'json'

  if (def.type === 'single') {
    return def.i18n && opts.locale ? `${base}/${opts.locale}.${ext}` : `${base}.${ext}`
  }

  const slug = opts.slug ?? ''
  return def.i18n && opts.locale
    ? `${base}/${opts.locale}/${slug}.${ext}`
    : `${base}/${slug}.${ext}`
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm --filter @quoin/core test -- path`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/core/src/collections/path.ts packages/core/src/collections/path.test.ts
git commit -m "feat(core): resolve content-file paths per collection config"
```

---

### Task 6: Document validation

**Files:**

- Create: `packages/core/src/validate.ts`
- Test: `packages/core/src/validate.test.ts`

**Interfaces:**

- Consumes: `CollectionDef` (Task 4), `buildFieldSchema` (Task 3).
- Produces: `validateDocument(def, data): ValidationResult` — `{ ok: true } | { ok: false, errors: FieldError[] }`, with `errors` keyed by field path. Used by the admin's §6.3 publish gate.

- [ ] **Step 1: Write the failing test**

`packages/core/src/validate.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import type { CollectionDef } from './collections/types'
import { validateDocument } from './validate'

const posts: CollectionDef = {
  type: 'multiple',
  label: 'Blog',
  slug: { from: 'title' },
  fields: {
    title: { type: 'text', required: true },
    views: { type: 'number' },
  },
}

describe('validateDocument', () => {
  it('passes a valid document', () => {
    const result = validateDocument(posts, { title: 'Hello', views: 3 })
    expect(result.ok).toBe(true)
  })

  it('reports the offending field path on failure', () => {
    const result = validateDocument(posts, { views: 'nope' })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      const paths = result.errors.map((e) => e.path)
      expect(paths).toContain('title') // required, missing
      expect(paths).toContain('views') // wrong type
    }
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @quoin/core test -- validate`
Expected: FAIL — cannot find module `./validate`.

- [ ] **Step 3: Implement `packages/core/src/validate.ts`**

```ts
import { z } from 'zod'
import type { CollectionDef } from './collections/types'
import { buildFieldSchema } from './fields/schema'

export interface FieldError {
  path: string
  message: string
}

export type ValidationResult = { ok: true } | { ok: false; errors: FieldError[] }

/** Validate a document's data against its collection's field definitions. */
export function validateDocument(def: CollectionDef, data: unknown): ValidationResult {
  const shape: Record<string, z.ZodType> = {}
  for (const [name, field] of Object.entries(def.fields)) {
    shape[name] = buildFieldSchema(field)
  }
  const result = z.object(shape).safeParse(data)
  if (result.success) return { ok: true }

  const errors: FieldError[] = result.error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }))
  return { ok: false, errors }
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm --filter @quoin/core test -- validate`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/core/src/validate.ts packages/core/src/validate.test.ts
git commit -m "feat(core): validate documents against collection field schemas"
```

---

### Task 7: Content serialization (JSON + MDX)

**Files:**

- Create: `packages/core/src/content/serialize.ts`
- Test: `packages/core/src/content/serialize.test.ts`

**Interfaces:**

- Consumes: `ContentFormat` (Task 4), `gray-matter`.
- Produces: `serializeDocument(data, format, opts?)` and `parseDocument(raw, format, opts?)`. For `mdx`, a designated body key (default `body`) becomes the markdown body; all other keys become YAML frontmatter. JSON round-trips the whole object.

- [ ] **Step 1: Write the failing test**

`packages/core/src/content/serialize.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { parseDocument, serializeDocument } from './serialize'

describe('serializeDocument / parseDocument', () => {
  it('round-trips JSON', () => {
    const data = { title: 'Hi', views: 3, nested: { a: 1 } }
    const raw = serializeDocument(data, 'json')
    expect(JSON.parse(raw)).toEqual(data)
    expect(parseDocument(raw, 'json')).toEqual(data)
  })

  it('serializes MDX with frontmatter + body', () => {
    const data = { title: 'Hi', draft: false, body: '# Heading\n\ntext' }
    const raw = serializeDocument(data, 'mdx')
    expect(raw.startsWith('---')).toBe(true)
    expect(raw).toContain('title: Hi')
    expect(raw).toContain('# Heading')
  })

  it('round-trips MDX (frontmatter fields + body)', () => {
    const data = { title: 'Hi', draft: true, body: 'hello world' }
    const raw = serializeDocument(data, 'mdx')
    expect(parseDocument(raw, 'mdx')).toEqual(data)
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @quoin/core test -- serialize`
Expected: FAIL — cannot find module `./serialize`.

- [ ] **Step 3: Implement `packages/core/src/content/serialize.ts`**

```ts
import matter from 'gray-matter'
import type { ContentFormat } from '../collections/types'

export interface SerializeOpts {
  /** Which key holds the markdown body for MDX (default `body`). */
  bodyKey?: string
}

export type DocumentData = Record<string, unknown>

export function serializeDocument(
  data: DocumentData,
  format: ContentFormat,
  opts: SerializeOpts = {},
): string {
  if (format === 'json') {
    return `${JSON.stringify(data, null, 2)}\n`
  }
  const bodyKey = opts.bodyKey ?? 'body'
  const { [bodyKey]: body, ...frontmatter } = data
  return matter.stringify(typeof body === 'string' ? body : '', frontmatter)
}

export function parseDocument(
  raw: string,
  format: ContentFormat,
  opts: SerializeOpts = {},
): DocumentData {
  if (format === 'json') {
    return JSON.parse(raw) as DocumentData
  }
  const bodyKey = opts.bodyKey ?? 'body'
  const parsed = matter(raw)
  return { ...parsed.data, [bodyKey]: parsed.content.trim() }
}
```

> Note on MDX round-trip: `matter.stringify` appends a trailing newline to the body and frontmatter values are normalized by the YAML serializer. The test data above is chosen to round-trip cleanly (string/boolean values, single-line body). Richer body normalization is handled by the runtime serializer in a later plan; this function is the canonical frontmatter+body split.

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm --filter @quoin/core test -- serialize`
Expected: PASS. If the MDX round-trip fails on a trailing newline, trim the body in `parseDocument` (already done) — re-run.

- [ ] **Step 5: Commit**

```bash
git add packages/core/src/content/serialize.ts packages/core/src/content/serialize.test.ts
git commit -m "feat(core): serialize/parse documents as JSON and MDX"
```

---

### Task 8: Adapter contract + in-memory adapter

**Files:**

- Create: `packages/core/src/adapter/types.ts`
- Create: `packages/core/src/adapter/memory.ts`
- Test: `packages/core/src/adapter/memory.test.ts`

**Interfaces:**

- Consumes: nothing internal.
- Produces: `ChangeOp`, `Changeset`, `Adapter`, `AuthProvider` (types) and `createMemoryAdapter()`. The memory adapter is used by tests and the example-site playground (spec §3.1.2).

- [ ] **Step 1: Create `packages/core/src/adapter/types.ts`**

```ts
/** A single change in a batch commit. */
export type ChangeOp =
  | { op: 'write'; path: string; content: string }
  | { op: 'writeBinary'; path: string; data: Uint8Array }
  | { op: 'delete'; path: string }

export interface Changeset {
  message?: string
  author?: { name: string; email: string }
  changes: ChangeOp[]
}

export interface CommitResult {
  commit: string
}

/** Storage backend. Reads are per-call; writes are a single batch commit. */
export interface Adapter {
  list(dir: string): Promise<string[]>
  read(path: string): Promise<string | null>
  commit(changeset: Changeset): Promise<CommitResult>
}

/** Editor identity provider (implementations live in @quoin/server / Better Auth). */
export interface AuthProvider {
  signIn(): Promise<void>
  getIdentity(): Promise<{ name: string; email: string } | null>
  signOut(): Promise<void>
}
```

- [ ] **Step 2: Write the failing test**

`packages/core/src/adapter/memory.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { createMemoryAdapter } from './memory'

describe('createMemoryAdapter', () => {
  it('commit writes are readable', async () => {
    const a = createMemoryAdapter()
    await a.commit({ changes: [{ op: 'write', path: 'content/a.json', content: '{"x":1}' }] })
    expect(await a.read('content/a.json')).toBe('{"x":1}')
    expect(await a.read('content/missing.json')).toBeNull()
  })

  it('list returns files under a directory prefix', async () => {
    const a = createMemoryAdapter()
    await a.commit({
      changes: [
        { op: 'write', path: 'content/blog/a.json', content: '1' },
        { op: 'write', path: 'content/blog/b.json', content: '2' },
        { op: 'write', path: 'content/home.json', content: '3' },
      ],
    })
    expect((await a.list('content/blog')).sort()).toEqual([
      'content/blog/a.json',
      'content/blog/b.json',
    ])
  })

  it('delete removes a file and each commit returns a distinct id', async () => {
    const a = createMemoryAdapter()
    const first = await a.commit({ changes: [{ op: 'write', path: 'x.json', content: '1' }] })
    const second = await a.commit({ changes: [{ op: 'delete', path: 'x.json' }] })
    expect(await a.read('x.json')).toBeNull()
    expect(first.commit).not.toBe(second.commit)
  })
})
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `pnpm --filter @quoin/core test -- memory`
Expected: FAIL — cannot find module `./memory`.

- [ ] **Step 4: Implement `packages/core/src/adapter/memory.ts`**

```ts
import type { Adapter, Changeset, CommitResult } from './types'

/** A pure in-memory Adapter for tests and the playground. No persistence. */
export function createMemoryAdapter(initial: Record<string, string> = {}): Adapter {
  const files = new Map<string, string>(Object.entries(initial))
  let counter = 0

  return {
    list(dir) {
      const prefix = dir.endsWith('/') ? dir : `${dir}/`
      return Promise.resolve([...files.keys()].filter((p) => p.startsWith(prefix)))
    },
    read(path) {
      return Promise.resolve(files.has(path) ? files.get(path)! : null)
    },
    commit(changeset: Changeset): Promise<CommitResult> {
      for (const change of changeset.changes) {
        if (change.op === 'write') files.set(change.path, change.content)
        else if (change.op === 'writeBinary')
          files.set(change.path, `binary:${change.data.byteLength}`)
        else if (change.op === 'delete') files.delete(change.path)
      }
      counter += 1
      return Promise.resolve({ commit: `mem-${counter}` })
    },
  }
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `pnpm --filter @quoin/core test -- memory`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/core/src/adapter
git commit -m "feat(core): add adapter contract + in-memory adapter"
```

---

### Task 9: Public API barrel + full verification

**Files:**

- Modify: `packages/core/src/index.ts`

**Interfaces:**

- Consumes: every module above.
- Produces: the public `@quoin/core` surface.

- [ ] **Step 1: Write `packages/core/src/index.ts`**

```ts
// Fields
export type {
  BaseFieldDef,
  FieldDef,
  StringFieldDef,
  NumberFieldDef,
  BooleanFieldDef,
  DateFieldDef,
  SelectFieldDef,
  SelectOption,
  MediaFieldDef,
  LinkFieldDef,
  ColorFieldDef,
  ReferenceFieldDef,
  ListFieldDef,
  GroupFieldDef,
  JsonFieldDef,
  BlocksFieldDef,
  CustomFieldDef,
} from './fields/types'
export { buildFieldSchema } from './fields/schema'

// Collections & config
export type {
  ContentFormat,
  SingleCollectionDef,
  MultipleCollectionDef,
  CollectionDef,
  ListViewDef,
  InputDef,
  QuoinConfig,
  BlockConfig,
} from './collections/types'
export { defineConfig, defineBlockConfig } from './collections/types'
export { resolveContentPath, type PathOpts } from './collections/path'

// Validation
export { validateDocument, type ValidationResult, type FieldError } from './validate'

// Content
export {
  serializeDocument,
  parseDocument,
  type DocumentData,
  type SerializeOpts,
} from './content/serialize'

// Adapter & auth
export type { ChangeOp, Changeset, CommitResult, Adapter, AuthProvider } from './adapter/types'
export { createMemoryAdapter } from './adapter/memory'
```

- [ ] **Step 2: Run the full package gate**

Run: `pnpm --filter @quoin/core test && pnpm --filter @quoin/core build && pnpm --filter @quoin/core typecheck && pnpm --filter @quoin/core lint`
Expected: all tests pass; `dist/index.js` + `dist/index.d.ts` produced; typecheck and lint exit 0.

- [ ] **Step 3: Run the workspace check (no regressions)**

Run: `pnpm check`
Expected: PASS across the workspace (build, typecheck, lint, test, format:check, knip). If Knip flags exported types as unused, confirm they are re-exported from `index.ts` (the package entry) — entry exports are not reported.

- [ ] **Step 4: Add a changeset and commit**

```bash
pnpm changeset   # choose @quoin/core, minor; summary: "core foundations: schema, validation, serialization, paths, adapter"
git add packages/core/src/index.ts .changeset
git commit -m "feat(core): expose public API barrel for the data layer"
```

---

## Self-Review

**Spec coverage:**

- Field/collection schema model (§4, §6.1) → Tasks 2, 4. ✓
- Built-in input/field types (§6.1) → Task 2 (`FieldDef` union); custom via `custom:<name>`. ✓ (React `defineInput` component contract is correctly deferred.)
- Validation, Zod-based, field-path errors for the publish gate (§6.3) → Tasks 3, 6. ✓
- Per-collection `path` + `format` and the §6 storage table → Task 5. ✓ (single/multiple × i18n all tested.)
- JSON + MDX (de)serialization (§6) → Task 7. ✓
- Adapter interface with batch `commit(changeset)` (§7) + `AuthProvider` (§8) → Task 8. ✓
- In-memory adapter for the playground/tests (§3.1.2) → Task 8. ✓
- `defineConfig` / `defineBlockConfig` (§4, §6.1) → Task 4. ✓
- Deferred (correctly, with reason): CLI codegen + inline-`useField` extraction (needs `@quoin/react`); `defineInput` component contract + `pages` (React); GitHub adapter + auth implementations. These are named in build-order steps 1–4/6.

**Placeholder scan:** No TBD/TODO. The two explanatory notes (Task 7 MDX normalization; Task 9 Knip entry-exports) give concrete guidance and resolve to actions, not deferrals.

**Type/name consistency:** `FieldDef`/`CollectionDef` flow from Tasks 2/4 into 3/5/6 unchanged. `buildFieldSchema` (Task 3) is consumed by `validateDocument` (Task 6) with the same signature. `ContentFormat` (Task 4) is used by Tasks 5 and 7. `Adapter`/`Changeset` (Task 8) match the spec §7 surface (`list`/`read`/`commit`). All names re-exported in Task 9 exist in their defining modules.
