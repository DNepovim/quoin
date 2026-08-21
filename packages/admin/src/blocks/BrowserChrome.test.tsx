import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { BrowserChrome } from './BrowserChrome'

afterEach(cleanup)

describe('BrowserChrome', () => {
  it('renders the canvas it frames', () => {
    render(
      <BrowserChrome path="/blog/hello">
        <p>canvas</p>
      </BrowserChrome>,
    )
    expect(screen.getByText('canvas')).toBeInTheDocument()
  })

  it('shows the document route in the address bar', () => {
    render(
      <BrowserChrome path="/blog/hello">
        <p>canvas</p>
      </BrowserChrome>,
    )
    expect(screen.getByText('/blog/hello')).toBeInTheDocument()
  })

  it('keeps the window decoration out of the accessibility tree', () => {
    const { container } = render(
      <BrowserChrome path="/blog/hello">
        <p>canvas</p>
      </BrowserChrome>,
    )
    // the titlebar buttons and nav arrows are drawn, not operable — nothing here
    // is a control, so nothing should be announced or focusable
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(container.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThan(0)
  })
})
