import type { DocumentData, FieldDef } from '@quoin/core'
import { createStore } from 'zustand/vanilla'
import { getPath, setPath } from '../utils/path'

export type FieldInput = FieldDef & { name: string }

export interface DocState {
  collection: string
  slug?: string
  locale?: string
  data: DocumentData
  baseData: DocumentData
}

/**
 * Producer-defined data carried alongside a command. Opaque to the store: the
 * richtext editor puts its selection here so the caret can be restored, and the
 * store never inspects it — which keeps ProseMirror types out of this module.
 */
export interface CommandMeta {
  before?: unknown
  after?: unknown
}

export interface SetValueOpts {
  /**
   * Edits sharing a tag, a path and an idle gap collapse into one undo entry.
   * Leave unset for anything that should always be undoable on its own, such as
   * a formatting command or a plain field edit.
   */
  coalesce?: string
  meta?: CommandMeta
}

interface Command {
  key: string
  path: string
  prev: unknown
  next: unknown
  at: number
  coalesce?: string
  meta?: CommandMeta
}

/** How long a typing run stays open before the next edit starts a new entry. */
const COALESCE_MS = 500

export interface EditorState {
  documents: Record<string, DocState>
  newKeys: string[]
  deletedKeys: string[]
  history: Command[]
  cursor: number
  /**
   * The meta of the command undo/redo just applied — `meta.before` after an
   * undo, `meta.after` after a redo, cleared by the next edit. A field reads it
   * to restore its selection when a store-driven value lands.
   */
  lastAppliedMeta: unknown
  fields: Record<string, FieldInput[]>
  open: (key: string, doc: DocState) => void
  createDoc: (key: string, doc: DocState) => void
  markDeleted: (key: string) => void
  getValue: (key: string, path: string) => unknown
  setValue: (key: string, path: string, value: unknown, opts?: SetValueOpts) => void
  isDirty: (key: string) => boolean
  pendingKeys: () => string[]
  discard: (key: string) => void
  markCommitted: (keys: string[]) => void
  undo: () => void
  redo: () => void
  canUndo: () => boolean
  canRedo: () => boolean
  registerField: (blockId: string, def: FieldInput) => void
  unregisterField: (blockId: string, name: string) => void
  getFields: (blockId: string) => FieldInput[]
}

export type EditorStore = ReturnType<typeof createEditorStore>

export function createEditorStore() {
  return createStore<EditorState>((set, get) => ({
    documents: {},
    newKeys: [],
    deletedKeys: [],
    history: [],
    cursor: -1,
    lastAppliedMeta: undefined,
    fields: {},

    open: (key, doc) => set((s) => ({ documents: { ...s.documents, [key]: doc } })),

    createDoc: (key, doc) =>
      set((s) => ({
        documents: { ...s.documents, [key]: doc },
        newKeys: s.newKeys.includes(key) ? s.newKeys : [...s.newKeys, key],
      })),

    markDeleted: (key) =>
      set((s) => ({
        deletedKeys: s.deletedKeys.includes(key) ? s.deletedKeys : [...s.deletedKeys, key],
      })),

    getValue: (key, path) => {
      const doc = get().documents[key]
      return doc ? getPath(doc.data, path) : undefined
    },

    setValue: (key, path, value, opts = {}) => {
      const s = get()
      const doc = s.documents[key]
      if (!doc) return
      const at = Date.now()

      // Only the entry the cursor sits on can absorb a further edit. After an
      // undo the cursor has moved back, so a new edit truncates as usual.
      const tip = s.cursor === s.history.length - 1 ? s.history[s.cursor] : undefined
      const mergeable =
        opts.coalesce !== undefined &&
        tip !== undefined &&
        tip.coalesce === opts.coalesce &&
        tip.key === key &&
        tip.path === path &&
        at - tip.at < COALESCE_MS

      // Merging rewrites the tip's `next` while keeping its `prev` and its
      // `before` meta, so one undo returns to the state — and the caret —
      // from before the whole run.
      const command: Command = mergeable
        ? { ...tip, next: value, at, meta: { ...tip.meta, after: opts.meta?.after } }
        : { key, path, prev: getPath(doc.data, path), next: value, at, ...opts }

      const history = mergeable
        ? [...s.history.slice(0, s.cursor), command]
        : [...s.history.slice(0, s.cursor + 1), command]

      set({
        documents: { ...s.documents, [key]: { ...doc, data: setPath(doc.data, path, value) } },
        history,
        cursor: history.length - 1,
        lastAppliedMeta: undefined,
      })
    },

    isDirty: (key) => {
      const s = get()
      const doc = s.documents[key]
      if (!doc) return false
      if (s.newKeys.includes(key) || s.deletedKeys.includes(key)) return true
      return JSON.stringify(doc.data) !== JSON.stringify(doc.baseData)
    },

    pendingKeys: () => {
      const s = get()
      return Object.keys(s.documents).filter((k) => s.isDirty(k))
    },

    discard: (key) =>
      set((s) => {
        const doc = s.documents[key]
        if (!doc) return s
        if (s.newKeys.includes(key) || s.deletedKeys.includes(key)) {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { [key]: _removed, ...rest } = s.documents
          return {
            documents: rest,
            newKeys: s.newKeys.filter((k) => k !== key),
            deletedKeys: s.deletedKeys.filter((k) => k !== key),
          }
        }
        return { documents: { ...s.documents, [key]: { ...doc, data: doc.baseData } } }
      }),

    markCommitted: (keys) =>
      set((s) => {
        const documents = { ...s.documents }
        for (const key of keys) {
          if (s.deletedKeys.includes(key)) {
            delete documents[key]
          } else {
            const doc = documents[key]
            if (doc) documents[key] = { ...doc, baseData: doc.data }
          }
        }
        return {
          documents,
          newKeys: s.newKeys.filter((k) => !keys.includes(k)),
          deletedKeys: s.deletedKeys.filter((k) => !keys.includes(k)),
        }
      }),

    undo: () => {
      const s = get()
      if (s.cursor < 0) return
      const cmd = s.history[s.cursor]!
      const doc = s.documents[cmd.key]
      set({
        cursor: s.cursor - 1,
        lastAppliedMeta: cmd.meta?.before,
        documents: doc
          ? { ...s.documents, [cmd.key]: { ...doc, data: setPath(doc.data, cmd.path, cmd.prev) } }
          : s.documents,
      })
    },

    redo: () => {
      const s = get()
      if (s.cursor >= s.history.length - 1) return
      const cmd = s.history[s.cursor + 1]!
      const doc = s.documents[cmd.key]
      set({
        cursor: s.cursor + 1,
        lastAppliedMeta: cmd.meta?.after,
        documents: doc
          ? { ...s.documents, [cmd.key]: { ...doc, data: setPath(doc.data, cmd.path, cmd.next) } }
          : s.documents,
      })
    },

    canUndo: () => get().cursor >= 0,
    canRedo: () => get().cursor < get().history.length - 1,

    registerField: (blockId, def) =>
      set((s) => {
        const existing = s.fields[blockId] ?? []
        if (existing.some((f) => f.name === def.name)) return s
        return { fields: { ...s.fields, [blockId]: [...existing, def] } }
      }),

    unregisterField: (blockId, name) =>
      set((s) => ({
        fields: {
          ...s.fields,
          [blockId]: (s.fields[blockId] ?? []).filter((f) => f.name !== name),
        },
      })),

    getFields: (blockId) => get().fields[blockId] ?? [],
  }))
}
