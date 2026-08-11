export interface MenuPlacement {
  above: boolean
  /** Offset from the top of the viewport, when placed below the caret. */
  top?: number
  /** Offset from the bottom of the viewport, when placed above the caret. */
  bottom?: number
  /** Height cap, so the menu scrolls internally instead of overflowing. */
  maxHeight: number
}

interface PlaceMenuOpts {
  gap?: number
  cap?: number
}

const GAP = 4
const CAP = 288

/**
 * Decides which side of the caret a floating menu goes.
 *
 * `viewportHeight` is the height of the editor's *own* document — inside the
 * canvas that is the iframe, which clips its overflow, so a menu running past
 * the bottom is genuinely cut off rather than merely scrolled past.
 *
 * When placed above, the result anchors by the menu's bottom edge, so its
 * height never has to be known in advance and cannot cause a second reflow.
 */
export function placeMenu(
  caret: { top: number; bottom: number },
  menuHeight: number,
  viewportHeight: number,
  opts: PlaceMenuOpts = {},
): MenuPlacement {
  const gap = opts.gap ?? GAP
  const cap = opts.cap ?? CAP

  const spaceBelow = viewportHeight - caret.bottom - gap
  const spaceAbove = caret.top - gap
  const wanted = Math.min(menuHeight, cap)

  // Only flip when flipping actually helps: if it fits below, stay below.
  const above = wanted > spaceBelow && spaceAbove > spaceBelow
  const available = Math.max(above ? spaceAbove : spaceBelow, 0)

  return above
    ? { above, bottom: viewportHeight - caret.top + gap, maxHeight: Math.min(cap, available) }
    : { above, top: caret.bottom + gap, maxHeight: Math.min(cap, available) }
}
