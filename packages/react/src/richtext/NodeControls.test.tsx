import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NodeControls } from './NodeControls'
import type { HoveredNode } from './useNodeHandle'

afterEach(cleanup)

const hovered: HoveredNode = {
  nodePos: 0,
  pos: 1,
  rect: { top: 20, left: 40 } as DOMRect,
  editorRect: { left: 40 } as DOMRect,
}

/** An editor whose DOM lives in a separate document, as the canvas iframe does. */
function editorInFrame() {
  const frame = document.createElement('iframe')
  document.body.appendChild(frame)
  const inner = frame.contentDocument!.createElement('div')
  frame.contentDocument!.body.appendChild(inner)
  return {
    frame,
    editor: { view: { dom: inner, dragging: null } },
  }
}

const mount = (editor: unknown, open: boolean, onOpenChange = vi.fn()) => {
  render(
    <NodeControls
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      editor={editor as any}
      hovered={hovered}
      open={open}
      onOpenChange={onOpenChange}
      onRun={vi.fn()}
      onKeepAlive={vi.fn()}
    />,
  )
  return onOpenChange
}

describe('NodeControls', () => {
  it('renders the handle', () => {
    const { editor, frame } = editorInFrame()
    mount(editor, false)
    expect(screen.getByRole('button', { name: 'Block options' })).toBeInTheDocument()
    frame.remove()
  })

  it('marks the handle as draggable, so a block can be reordered by dragging', () => {
    const { editor, frame } = editorInFrame()
    mount(editor, false)
    expect(screen.getByRole('button', { name: 'Block options' })).toHaveAttribute('draggable')
    frame.remove()
  })

  it('closes when the surrounding document is clicked', () => {
    // Radix binds its own dismiss listener to the document its content lives in
    // — the iframe — so a click out in the admin never reaches it.
    const { editor, frame } = editorInFrame()
    const onOpenChange = mount(editor, true)
    fireEvent.pointerDown(document.body)
    expect(onOpenChange).toHaveBeenCalledWith(false)
    frame.remove()
  })

  it('does not listen on the outer document while closed', () => {
    const { editor, frame } = editorInFrame()
    const onOpenChange = mount(editor, false)
    fireEvent.pointerDown(document.body)
    expect(onOpenChange).not.toHaveBeenCalled()
    frame.remove()
  })

  it('leaves dismissal to Radix when the editor shares the page document', () => {
    // Handling it here as well would close the menu on the very click that
    // opened it.
    const inner = document.createElement('div')
    document.body.appendChild(inner)
    const onOpenChange = mount({ view: { dom: inner, dragging: null } }, true)
    fireEvent.pointerDown(document.body)
    expect(onOpenChange).not.toHaveBeenCalled()
    inner.remove()
  })
})
