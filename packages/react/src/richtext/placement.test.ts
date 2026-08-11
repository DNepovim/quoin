import { describe, expect, it } from 'vitest'
import { placeMenu } from './placement'

const caret = { top: 100, bottom: 120 }

describe('placeMenu', () => {
  it('sits below the caret when there is room', () => {
    const p = placeMenu(caret, 200, 800)
    expect(p.above).toBe(false)
    expect(p.top).toBe(124)
    expect(p.bottom).toBeUndefined()
  })

  it('flips above when the menu would overflow the bottom', () => {
    // The canvas frame clips its overflow, so a menu that runs past the bottom
    // is not merely off-screen — part of it is invisible.
    const p = placeMenu({ top: 600, bottom: 620 }, 200, 700)
    expect(p.above).toBe(true)
    // Anchored by its bottom edge, so the height never enters the calculation.
    expect(p.bottom).toBe(700 - 600 + 4)
    expect(p.top).toBeUndefined()
  })

  it('stays below when it fits exactly', () => {
    const p = placeMenu({ top: 100, bottom: 120 }, 176, 300)
    expect(p.above).toBe(false)
  })

  it('picks the roomier side when it fits neither', () => {
    const belowIsBigger = placeMenu({ top: 50, bottom: 60 }, 900, 400)
    expect(belowIsBigger.above).toBe(false)

    const aboveIsBigger = placeMenu({ top: 340, bottom: 350 }, 900, 400)
    expect(aboveIsBigger.above).toBe(true)
  })

  it('caps the height to the space on the chosen side', () => {
    // Only 196px above and almost nothing below, so the space is the binding
    // constraint rather than the overall cap.
    const p = placeMenu({ top: 200, bottom: 690 }, 500, 700)
    expect(p.above).toBe(true)
    expect(p.maxHeight).toBe(196)
  })

  it('never exceeds the overall cap', () => {
    const p = placeMenu(caret, 5000, 5000, { cap: 288 })
    expect(p.maxHeight).toBe(288)
  })

  it('never returns a negative height', () => {
    // A caret below the viewport (mid-scroll) must not produce a broken style.
    const p = placeMenu({ top: 900, bottom: 920 }, 200, 800)
    expect(p.maxHeight).toBeGreaterThanOrEqual(0)
  })

  it('honours a custom gap', () => {
    const p = placeMenu(caret, 100, 800, { gap: 12 })
    expect(p.top).toBe(132)
  })
})
