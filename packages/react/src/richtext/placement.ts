export interface MenuPlacement {
  above: boolean
  /** Offset from the top of the viewport, when placed below the anchor. */
  top?: number
  /** Offset from the bottom of the viewport, when placed above the anchor. */
  bottom?: number
  /** Offset from the left of the viewport, clamped to keep the menu on screen. */
  left: number
  /** Height cap, so the menu scrolls internally instead of overflowing. */
  maxHeight: number
}

interface Anchor {
  top: number
  bottom: number
  left: number
}

interface MenuSize {
  height: number
  width: number
}

interface Viewport {
  height: number
  width: number
}

interface PlaceMenuOpts {
  gap?: number
  cap?: number
}

const GAP = 4
const CAP = 288

/**
 * Positions a floating menu against an anchor, keeping it inside the viewport.
 *
 * The viewport is the editor's *own* document — inside the canvas that is the
 * iframe, which clips its overflow, so anything hanging outside is genuinely
 * cut off rather than merely scrolled past. Both axes matter: a menu anchored to
 * a handle in the right-hand gutter overflows sideways just as readily as one
 * opened on the last line overflows downwards.
 *
 * When placed above, the result anchors by the menu's bottom edge, so its height
 * never has to be known in advance and cannot cause a second reflow.
 */
export function placeMenu(
  anchor: Anchor,
  size: MenuSize,
  viewport: Viewport,
  opts: PlaceMenuOpts = {},
): MenuPlacement {
  const gap = opts.gap ?? GAP
  const cap = opts.cap ?? CAP

  const spaceBelow = viewport.height - anchor.bottom - gap
  const spaceAbove = anchor.top - gap
  const wanted = Math.min(size.height, cap)

  // Only flip when flipping actually helps: if it fits below, stay below.
  const above = wanted > spaceBelow && spaceAbove > spaceBelow
  const available = Math.max(above ? spaceAbove : spaceBelow, 0)

  // Slide back into view rather than flipping horizontally — a menu that jumps
  // to the other side of its anchor is harder to follow than one that shifts.
  const left = Math.max(gap, Math.min(anchor.left, viewport.width - size.width - gap))

  return {
    above,
    left,
    maxHeight: Math.min(cap, available),
    ...(above ? { bottom: viewport.height - anchor.top + gap } : { top: anchor.bottom + gap }),
  }
}
