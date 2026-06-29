import { render, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CanvasFrame } from './CanvasFrame'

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
