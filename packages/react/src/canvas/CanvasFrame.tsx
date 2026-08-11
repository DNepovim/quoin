import { useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { injectStyles } from './head'

/** Matches the admin's panel timing so the whole UI moves at one speed. */
const FRAME_TRANSITION_MS = 200

export interface CanvasFrameProps {
  /** Stylesheet hrefs (site CSS + fonts) injected into the iframe head for production fidelity. */
  styles?: string[]
  title?: string
  /** Floor for the measured height, so an empty canvas stays targetable. */
  minHeight?: number
  children: ReactNode
}

/**
 * Height of the rendered content, measured from the content wrapper rather than
 * from the body or documentElement. A src-less iframe's document is in quirks
 * mode, where the body IS the scrolling element and its `scrollHeight` is floored
 * at the viewport — so measuring it lets the frame grow but never shrink again.
 */
function measure(content: HTMLElement): number {
  const doc = content.ownerDocument
  const view = doc.defaultView
  if (!view) return 0
  const style = view.getComputedStyle(doc.body)
  const below = parseFloat(style.paddingBottom || '0') + parseFloat(style.marginBottom || '0')
  // rect.top already accounts for the body's top margin and padding
  return content.getBoundingClientRect().bottom + view.scrollY + below
}

/**
 * Hosts the block tree inside a style-isolated iframe; children render via portal
 * into the iframe body. The frame grows to fit its content rather than scrolling,
 * so the canvas reads as part of the page and only the page scrolls.
 */
export function CanvasFrame({
  styles = [],
  title = 'Quoin canvas',
  minHeight = 96,
  children,
}: CanvasFrameProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const contentRef = useRef<HTMLDivElement | null>(null)
  const [body, setBody] = useState<HTMLElement | null>(null)
  const [height, setHeight] = useState(minHeight)
  const reduceMotion = useReducedMotion()

  // Stable key derived from content so the effect only re-fires when the actual
  // hrefs change, not on every render when the parent passes an inline array literal.
  const stylesKey = styles.join('\n')

  useEffect(() => {
    const doc = iframeRef.current?.contentDocument
    if (!doc) return
    const injected = injectStyles(doc, styles)
    setBody(doc.body)
    return () => {
      injected.forEach((link) => link.remove())
    }
  }, [stylesKey]) // dep is the content key, not the array identity

  // Track the content's height so the frame grows on insert and shrinks on remove.
  useEffect(() => {
    const el = contentRef.current
    if (!el) return
    const view = el.ownerDocument.defaultView
    const sync = () => setHeight(Math.max(minHeight, measure(el)))
    sync()
    if (!view || typeof view.ResizeObserver !== 'function') return
    const observer = new view.ResizeObserver(sync)
    observer.observe(el)
    return () => observer.disconnect()
  }, [body, minHeight, children])

  return (
    <>
      {/*
       * Animated in both directions: adding a block grows the frame, removing one
       * collapses it. A CSS transition rather than `motion` here, because the
       * measured height is layout-critical — keeping it in `style` means the frame
       * is never stranded at a half-finished value if the tween is interrupted
       * (a backgrounded tab throttles rAF), and the browser interpolates from there.
       */}
      <iframe
        ref={iframeRef}
        title={title}
        data-quoin-canvas=""
        scrolling="no"
        style={{
          width: '100%',
          height,
          display: 'block',
          border: 0,
          overflow: 'hidden',
          transition: reduceMotion ? undefined : `height ${FRAME_TRANSITION_MS}ms ease-in-out`,
        }}
      />
      {body
        ? createPortal(
            <div ref={contentRef} data-quoin-canvas-content="">
              {children}
            </div>,
            body,
          )
        : null}
    </>
  )
}
