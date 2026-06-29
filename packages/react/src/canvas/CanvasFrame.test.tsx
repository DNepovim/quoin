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
})
