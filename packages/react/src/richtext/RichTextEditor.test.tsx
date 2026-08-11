import { render } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createEditorStore, type EditorStore } from '../store/editor'
import { markdownToDoc, markdownToJSON } from './markdown'
import { RichTextEditor } from './RichTextEditor'

// Boundary-mock @tiptap/react: Tiptap/ProseMirror is unreliable in jsdom, so we
// verify OUR wiring deterministically. Real editor keystroke behaviour is
// browser/manual. @tiptap/starter-kit is deliberately NOT mocked — the schema
// and the Markdown conversion are exercised for real.
interface Options {
  content?: unknown
  extensions?: Array<{ name: string; config?: Record<string, unknown> }>
  onUpdate?: (p: { editor: typeof fakeEditor }) => void
}
let lastOptions: Options | null = null

const fakeEditor = {
  isFocused: false,
  state: { doc: markdownToDoc(''), selection: { from: 0, to: 0 } },
  commands: { setContent: vi.fn(), setTextSelection: vi.fn() },
  // The node-handle hook listens on the editor's DOM for hover.
  view: { dom: document.createElement('div'), posAtCoords: vi.fn(() => null), nodeDOM: vi.fn() },
}

vi.mock('@tiptap/react', () => ({
  useEditor: (options: Options) => {
    lastOptions = options
    return fakeEditor
  },
  // The bubble positions itself with tippy against a live selection, which
  // jsdom cannot provide; placement is browser-verified (spec §8).
  BubbleMenu: () => null,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  EditorContent: ({ editor, ...rest }: { editor: unknown }) => (
    <div data-testid="editor-content" {...rest} />
  ),
}))

/** Runs the keyboard shortcut the editor registered under `key`. */
function shortcut(key: string): boolean | undefined {
  const ext = lastOptions?.extensions?.find((e) => e.name === 'quoinHistoryKeymap')
  const shortcuts = (
    ext?.config?.addKeyboardShortcuts as (() => Record<string, () => boolean>) | undefined
  )?.()
  return shortcuts?.[key]?.()
}

let store: EditorStore

beforeEach(() => {
  lastOptions = null
  store = createEditorStore()
  fakeEditor.isFocused = false
  fakeEditor.state = { doc: markdownToDoc(''), selection: { from: 0, to: 0 } }
  fakeEditor.commands.setContent.mockClear()
  fakeEditor.commands.setTextSelection.mockClear()
})

describe('RichTextEditor', () => {
  it('initialises the editor by parsing the Markdown value', () => {
    const { getByTestId } = render(
      <RichTextEditor value="hello **world**" onChange={() => {}} fieldId="d:b:body" />,
    )
    expect(lastOptions?.content).toEqual(markdownToJSON('hello **world**'))
    const content = getByTestId('editor-content')
    expect(content).toBeInTheDocument()
    expect(content.getAttribute('data-quoin-field')).toBe('d:b:body')
  })

  it('calls onChange with Markdown, not HTML, on update', () => {
    const onChange = vi.fn()
    render(<RichTextEditor value="" onChange={onChange} />)
    fakeEditor.state = { doc: markdownToDoc('## Edited'), selection: { from: 1, to: 1 } }
    lastOptions?.onUpdate?.({ editor: fakeEditor })
    expect(onChange).toHaveBeenCalledWith('## Edited', expect.anything())
  })

  it('tags updates so a typing run collapses into one undo entry', () => {
    const onChange = vi.fn()
    render(<RichTextEditor value="" onChange={onChange} fieldId="d:b:body" />)
    fakeEditor.state = { doc: markdownToDoc('a'), selection: { from: 1, to: 1 } }
    lastOptions?.onUpdate?.({ editor: fakeEditor })
    expect(onChange.mock.calls[0]?.[1]).toMatchObject({ coalesce: 'd:b:body' })
  })

  it('records the selection either side of the edit', () => {
    const onChange = vi.fn()
    render(<RichTextEditor value="" onChange={onChange} />)
    fakeEditor.state = { doc: markdownToDoc('abc'), selection: { from: 3, to: 3 } }
    lastOptions?.onUpdate?.({ editor: fakeEditor })
    expect(onChange.mock.calls[0]?.[1]?.meta?.after).toEqual({ from: 3, to: 3 })
  })

  it('does not re-apply its own emitted value', () => {
    // Without this the editor would reset its own document — and the caret —
    // on every keystroke as the value round-trips through the store.
    const onChange = vi.fn()
    const { rerender } = render(<RichTextEditor value="old" onChange={onChange} />)
    fakeEditor.state = { doc: markdownToDoc('new'), selection: { from: 1, to: 1 } }
    lastOptions?.onUpdate?.({ editor: fakeEditor })
    rerender(<RichTextEditor value="new" onChange={onChange} />)
    expect(fakeEditor.commands.setContent).not.toHaveBeenCalled()
  })

  it('applies a store-driven change even while focused', () => {
    // THE case for store-owned history: undo fires while the user is typing, so
    // the old `!editor.isFocused` guard would swallow exactly the update it
    // exists to deliver.
    fakeEditor.isFocused = true
    fakeEditor.state = { doc: markdownToDoc('typed'), selection: { from: 1, to: 1 } }
    const { rerender } = render(<RichTextEditor value="typed" onChange={() => {}} />)
    rerender(<RichTextEditor value="undone" onChange={() => {}} />)
    expect(fakeEditor.commands.setContent).toHaveBeenCalledWith(markdownToJSON('undone'), false)
  })

  it('never emits an update when applying a store-driven change', () => {
    // The `false` matters: emitting here would push the undo result straight
    // back onto the stack as a fresh edit.
    const { rerender } = render(<RichTextEditor value="a" onChange={() => {}} />)
    fakeEditor.state = { doc: markdownToDoc('a'), selection: { from: 1, to: 1 } }
    rerender(<RichTextEditor value="b" onChange={() => {}} />)
    expect(fakeEditor.commands.setContent.mock.calls[0]?.[1]).toBe(false)
  })

  it('restores the selection carried by the applied command', () => {
    store.setState({ lastAppliedMeta: { from: 2, to: 4 } })
    const { rerender } = render(<RichTextEditor value="a" onChange={() => {}} store={store} />)
    fakeEditor.state = { doc: markdownToDoc('some longer text'), selection: { from: 1, to: 1 } }
    rerender(<RichTextEditor value="some longer text" onChange={() => {}} store={store} />)
    expect(fakeEditor.commands.setTextSelection).toHaveBeenCalledWith({ from: 2, to: 4 })
  })

  it('clamps a restored selection to the new document', () => {
    // The store holds whole values rather than steps, so an offset can outlive
    // the text it pointed at. Clamping beats throwing.
    store.setState({ lastAppliedMeta: { from: 900, to: 900 } })
    const { rerender } = render(<RichTextEditor value="a" onChange={() => {}} store={store} />)
    fakeEditor.state = { doc: markdownToDoc('short'), selection: { from: 1, to: 1 } }
    rerender(<RichTextEditor value="short" onChange={() => {}} store={store} />)
    const call = fakeEditor.commands.setTextSelection.mock.calls[0]?.[0]
    expect(call.from).toBeLessThanOrEqual(markdownToDoc('short').content.size)
  })

  it('installs the paste handling', () => {
    render(<RichTextEditor value="" onChange={() => {}} />)
    expect(lastOptions?.extensions?.map((e) => e.name)).toContain('quoinPaste')
  })

  it('installs the slash menu and keyboard reordering', () => {
    render(<RichTextEditor value="" onChange={() => {}} />)
    const names = lastOptions?.extensions?.map((e) => e.name)
    expect(names).toContain('quoinSlash')
    expect(names).toContain('quoinReorder')
  })

  it('routes undo and redo to the store', () => {
    const undo = vi.fn()
    const redo = vi.fn()
    store.setState({ undo, redo })
    render(<RichTextEditor value="" onChange={() => {}} store={store} />)
    expect(shortcut('Mod-z')).toBe(true)
    expect(shortcut('Mod-Shift-z')).toBe(true)
    expect(shortcut('Mod-y')).toBe(true)
    expect(undo).toHaveBeenCalledTimes(1)
    expect(redo).toHaveBeenCalledTimes(2)
  })

  it('claims the undo keys so the browser does not run its own', () => {
    // ProseMirror's history is disabled, which does NOT leave Mod-z unhandled —
    // it lets it reach the browser's native contenteditable undo, which rewrites
    // the DOM behind ProseMirror's back. Returning true is what preempts it.
    store.setState({ undo: vi.fn(), redo: vi.fn() })
    render(<RichTextEditor value="" onChange={() => {}} store={store} />)
    expect(shortcut('Mod-z')).toBe(true)
  })
})
