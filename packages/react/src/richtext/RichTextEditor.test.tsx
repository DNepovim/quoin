import { render } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RichTextEditor } from './RichTextEditor'

// Boundary-mock @tiptap/react: Tiptap/ProseMirror is unreliable in jsdom, so we
// verify OUR wiring (content init, onUpdate→onChange, getHTML) deterministically.
// Real editor keystroke behavior is browser/manual.
let lastOptions: {
  content?: string
  onUpdate?: (p: { editor: { getHTML: () => string } }) => void
} | null = null
const fakeEditor = {
  getHTML: vi.fn(() => '<p>edited</p>'),
  isFocused: false,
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
vi.mock('@tiptap/starter-kit', () => ({ default: {} }))

beforeEach(() => {
  lastOptions = null
  fakeEditor.isFocused = false
  fakeEditor.commands.setContent.mockClear()
})

describe('RichTextEditor', () => {
  it('initializes the editor content from value and renders EditorContent', () => {
    const { getByTestId } = render(
      <RichTextEditor value="<p>hello</p>" onChange={() => {}} fieldId="d:b:body" />,
    )
    expect(lastOptions?.content).toBe('<p>hello</p>')
    const content = getByTestId('editor-content')
    expect(content).toBeInTheDocument()
    expect(content.getAttribute('data-quoin-field')).toBe('d:b:body')
  })

  it('calls onChange with editor HTML on update', () => {
    const onChange = vi.fn()
    render(<RichTextEditor value="<p>hello</p>" onChange={onChange} />)
    // simulate a Tiptap update
    lastOptions?.onUpdate?.({ editor: fakeEditor })
    expect(onChange).toHaveBeenCalledWith('<p>edited</p>')
  })

  it('syncs external value into the editor when not focused', () => {
    fakeEditor.getHTML.mockReturnValueOnce('<p>old</p>')
    fakeEditor.isFocused = false
    render(<RichTextEditor value="<p>new</p>" onChange={() => {}} />)
    expect(fakeEditor.commands.setContent).toHaveBeenCalledWith('<p>new</p>', false)
  })
})
