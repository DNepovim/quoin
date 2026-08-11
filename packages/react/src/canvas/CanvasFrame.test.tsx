import { render, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CanvasFrame } from './CanvasFrame'

describe('CanvasFrame sizing', () => {
  it('never scrolls internally — it grows to its content instead', async () => {
    const { container } = render(
      <CanvasFrame>
        <p>hi</p>
      </CanvasFrame>,
    )
    const iframe = container.querySelector('iframe[data-quoin-canvas]') as HTMLIFrameElement
    await waitFor(() => expect(iframe.contentDocument?.body).toBeTruthy())
    expect(iframe.getAttribute('scrolling')).toBe('no')
    expect(iframe.style.overflow).toBe('hidden')
  })

  it('transitions between heights rather than snapping', async () => {
    const { container } = render(
      <CanvasFrame>
        <p>hi</p>
      </CanvasFrame>,
    )
    const iframe = container.querySelector('iframe[data-quoin-canvas]') as HTMLIFrameElement
    await waitFor(() => expect(iframe.contentDocument?.body).toBeTruthy())
    // a CSS transition, so the measured height stays authoritative in the style
    // attribute and an interrupted tween cannot strand the frame mid-collapse
    expect(iframe.style.transition).toBe('height 200ms ease-in-out')
  })

  it('falls back to the minimum height when the content measures smaller', async () => {
    const { container } = render(
      <CanvasFrame minHeight={200}>
        <p>hi</p>
      </CanvasFrame>,
    )
    const iframe = container.querySelector('iframe[data-quoin-canvas]') as HTMLIFrameElement
    // jsdom lays nothing out, so every measurement is 0 — the floor is what shows
    await waitFor(() => expect(iframe.style.height).toBe('200px'))
  })

  it('re-measures when the content changes, and can shrink again', async () => {
    const { container, rerender } = render(
      <CanvasFrame minHeight={10}>
        <p>hi</p>
      </CanvasFrame>,
    )
    const iframe = container.querySelector('iframe[data-quoin-canvas]') as HTMLIFrameElement
    await waitFor(() => expect(iframe.contentDocument?.body).toBeTruthy())

    // the frame measures its content wrapper, not the body — a src-less iframe is
    // in quirks mode, where body.scrollHeight is floored at the viewport height
    const content = iframe.contentDocument!.querySelector(
      '[data-quoin-canvas-content]',
    ) as HTMLElement
    const rect = vi.spyOn(content, 'getBoundingClientRect')

    rect.mockReturnValue({ bottom: 640 } as DOMRect)
    rerender(
      <CanvasFrame minHeight={10}>
        <p>hi</p>
        <p>and more</p>
      </CanvasFrame>,
    )
    // 640 to the content's bottom edge plus jsdom's default 8px body bottom margin
    await waitFor(() => expect(iframe.style.height).toBe('648px'))

    rect.mockReturnValue({ bottom: 120 } as DOMRect)
    rerender(
      <CanvasFrame minHeight={10}>
        <p>hi</p>
      </CanvasFrame>,
    )
    await waitFor(() => expect(iframe.style.height).toBe('128px'))
  })
})

describe('CanvasFrame', () => {
  it('renders an iframe and injects styles into its head', async () => {
    const { container } = render(
      <CanvasFrame styles={['/site.css']}>
        <p data-testid="child">hi</p>
      </CanvasFrame>,
    )
    const iframe = container.querySelector('iframe[data-quoin-canvas]') as HTMLIFrameElement
    expect(iframe).toBeTruthy()
    await waitFor(() => {
      const doc = iframe.contentDocument!
      expect(doc.head.querySelector('link[rel="stylesheet"][href="/site.css"]')).toBeTruthy()
    })
  })

  it('does not accumulate duplicate stylesheet links when rerendered with a fresh array of the same content', async () => {
    const { container, rerender } = render(
      <CanvasFrame styles={['/site.css']}>
        <p>hi</p>
      </CanvasFrame>,
    )
    const iframe = container.querySelector('iframe[data-quoin-canvas]') as HTMLIFrameElement

    // Wait for the initial link to be injected.
    await waitFor(() => {
      const doc = iframe.contentDocument!
      expect(doc.head.querySelector('link[rel="stylesheet"][href="/site.css"]')).toBeTruthy()
    })

    // Rerender with a fresh array literal of identical content (simulates inline prop).
    rerender(
      <CanvasFrame styles={['/site.css']}>
        <p>hi</p>
      </CanvasFrame>,
    )

    // Give any spurious effect a chance to run.
    await waitFor(() => {
      const doc = iframe.contentDocument!
      const links = doc.head.querySelectorAll('link[rel="stylesheet"][href="/site.css"]')
      expect(links).toHaveLength(1)
    })
  })
})
