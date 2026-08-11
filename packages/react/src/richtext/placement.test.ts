import { describe, expect, it } from 'vitest'
import { placeMenu } from './placement'

const anchor = { top: 100, bottom: 120, left: 50 }
const size = { height: 200, width: 192 }
const viewport = { height: 800, width: 900 }

describe('placeMenu — vertical', () => {
  it('sits below the anchor when there is room', () => {
    const p = placeMenu(anchor, size, viewport)
    expect(p.above).toBe(false)
    expect(p.top).toBe(124)
    expect(p.bottom).toBeUndefined()
  })

  it('flips above when the menu would overflow the bottom', () => {
    // The canvas frame clips its overflow, so a menu running past the bottom is
    // not merely off-screen — part of it is invisible.
    const p = placeMenu({ ...anchor, top: 600, bottom: 620 }, size, { height: 700, width: 900 })
    expect(p.above).toBe(true)
    // Anchored by its bottom edge, so the height never enters the calculation.
    expect(p.bottom).toBe(700 - 600 + 4)
    expect(p.top).toBeUndefined()
  })

  it('stays below when it fits exactly', () => {
    const p = placeMenu(anchor, { ...size, height: 176 }, { height: 300, width: 900 })
    expect(p.above).toBe(false)
  })

  it('picks the roomier side when it fits neither', () => {
    const below = placeMenu(
      { ...anchor, top: 50, bottom: 60 },
      { ...size, height: 900 },
      { height: 400, width: 900 },
    )
    expect(below.above).toBe(false)

    const above = placeMenu(
      { ...anchor, top: 340, bottom: 350 },
      { ...size, height: 900 },
      { height: 400, width: 900 },
    )
    expect(above.above).toBe(true)
  })

  it('caps the height to the space on the chosen side', () => {
    const p = placeMenu(
      { ...anchor, top: 200, bottom: 690 },
      { ...size, height: 500 },
      { height: 700, width: 900 },
    )
    expect(p.above).toBe(true)
    expect(p.maxHeight).toBe(196)
  })

  it('never exceeds the overall cap', () => {
    const p = placeMenu(
      anchor,
      { height: 5000, width: 192 },
      { height: 5000, width: 900 },
      { cap: 288 },
    )
    expect(p.maxHeight).toBe(288)
  })

  it('never returns a negative height', () => {
    const p = placeMenu({ ...anchor, top: 900, bottom: 920 }, size, viewport)
    expect(p.maxHeight).toBeGreaterThanOrEqual(0)
  })
})

describe('placeMenu — horizontal', () => {
  it('keeps the anchor position when the menu fits', () => {
    expect(placeMenu(anchor, size, viewport).left).toBe(50)
  })

  it('slides back in when the menu would overflow the right edge', () => {
    // A menu hanging off a gutter handle is the case that made most of the node
    // menu invisible: it fitted vertically and overflowed sideways.
    const p = placeMenu(
      { ...anchor, left: 818 },
      { height: 200, width: 192 },
      { height: 800, width: 861 },
    )
    expect(p.left).toBe(861 - 192 - 4)
    expect(p.left + 192).toBeLessThanOrEqual(861)
  })

  it('slides back in when the anchor is off the left edge', () => {
    const p = placeMenu({ ...anchor, left: -40 }, size, viewport)
    expect(p.left).toBe(4)
  })

  it('prefers the left edge when the menu is wider than the viewport', () => {
    const p = placeMenu(
      { ...anchor, left: 10 },
      { height: 100, width: 2000 },
      { height: 800, width: 500 },
    )
    expect(p.left).toBe(4)
  })
})
