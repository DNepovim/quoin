import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { ThemeProvider, useTheme } from './ThemeProvider'

function Toggle() {
  const { theme, toggle } = useTheme()
  return (
    <button onClick={toggle} data-testid="t">
      {theme}
    </button>
  )
}

describe('ThemeProvider / useTheme', () => {
  beforeEach(() => localStorage.clear())

  it('defaults to light and toggles to dark, adding .dark to the shell root', () => {
    const { container } = render(
      <ThemeProvider>
        <Toggle />
      </ThemeProvider>,
    )
    const root = container.querySelector('.quoin-admin') as HTMLElement
    expect(root.classList.contains('dark')).toBe(false)
    expect(screen.getByTestId('t')).toHaveTextContent('light')

    fireEvent.click(screen.getByTestId('t'))
    expect(root.classList.contains('dark')).toBe(true)
    expect(screen.getByTestId('t')).toHaveTextContent('dark')
    // does NOT touch the global document element
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })

  it('persists the choice to localStorage and restores it', () => {
    localStorage.setItem('quoin-admin-theme', 'dark')
    const { container } = render(
      <ThemeProvider>
        <Toggle />
      </ThemeProvider>,
    )
    expect(
      (container.querySelector('.quoin-admin') as HTMLElement).classList.contains('dark'),
    ).toBe(true)
  })
})
