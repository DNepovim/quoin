import { render } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { markdownToDoc, markdownToJSON } from './markdown'
import { RichTextEditor } from './RichTextEditor'

// Boundary-mock @tiptap/react: Tiptap/ProseMirror is unreliable in jsdom, so we
// verify OUR wiring deterministically. Real editor keystroke behaviour is
// browser/manual. Note that @tiptap/starter-kit is deliberately NOT mocked —
// the schema and the Markdown conversion are exercised for real.
let lastOptions: {
  content?: unknown
  onUpdate?: (p: { editor: typeof fakeEditor }) => void
} | null = null

const fakeEditor = {
  isFocused: false,
  state: { doc: markdownToDoc('') },
  commands: { setContent: vi.fn() },
}

vi.mock('@tiptap/react', () => ({
  useEditor: (options: typeof lastOptions) => {
    lastOptions = options
    return fakeEditor
  },
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  EditorContent: ({ editor, ...rest }: { editor: unknown }) => (
    <div data-testid="editor-content" {...rest} />
  ),
}))

beforeEach(() => {
  lastOptions = null
  fakeEditor.isFocused = false
  fakeEditor.state = { doc: markdownToDoc('') }
  fakeEditor.commands.setContent.mockClear()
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
    fakeEditor.state = { doc: markdownToDoc('## Edited\n\nwith *emphasis*') }
    lastOptions?.onUpdate?.({ editor: fakeEditor })
    expect(onChange).toHaveBeenCalledWith('## Edited\n\nwith *emphasis*')
  })

  it('syncs an external value into the editor when not focused', () => {
    fakeEditor.state = { doc: markdownToDoc('old') }
    render(<RichTextEditor value="new" onChange={() => {}} />)
    expect(fakeEditor.commands.setContent).toHaveBeenCalledWith(markdownToJSON('new'), false)
  })

  it('does not sync when the editor already holds the value', () => {
    // Re-parsing on every render would reset the document — and with it the
    // caret — on each keystroke.
    fakeEditor.state = { doc: markdownToDoc('same') }
    render(<RichTextEditor value="same" onChange={() => {}} />)
    expect(fakeEditor.commands.setContent).not.toHaveBeenCalled()
  })
})
