import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { CanvasStylesProvider, useCanvasStyles } from './CanvasStylesContext'

afterEach(cleanup)

function Probe() {
  const styles = useCanvasStyles()
  return <span data-testid="probe">{styles.join(',')}</span>
}

describe('CanvasStylesContext', () => {
  it('provides the stylesheet hrefs', () => {
    render(
      <CanvasStylesProvider styles={['/site.css', '/fonts.css']}>
        <Probe />
      </CanvasStylesProvider>,
    )
    expect(screen.getByTestId('probe')).toHaveTextContent('/site.css,/fonts.css')
  })

  it('defaults to empty with no provider', () => {
    render(<Probe />)
    expect(screen.getByTestId('probe')).toHaveTextContent('')
  })
})
