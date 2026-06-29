import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { injectStyles } from './head'

export interface CanvasFrameProps {
  /** Stylesheet hrefs (site CSS + fonts) injected into the iframe head for production fidelity. */
  styles?: string[]
  title?: string
  children: ReactNode
}

/** Hosts the block tree inside a style-isolated iframe; children render via portal into the iframe body. */
export function CanvasFrame({ styles = [], title = 'Quoin canvas', children }: CanvasFrameProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [body, setBody] = useState<HTMLElement | null>(null)

  useEffect(() => {
    const doc = iframeRef.current?.contentDocument
    if (!doc) return
    injectStyles(doc, styles)
    setBody(doc.body)
  }, [styles])

  return (
    <>
      <iframe
        ref={iframeRef}
        title={title}
        data-quoin-canvas=""
        style={{ width: '100%', height: '100%', border: 0 }}
      />
      {body ? createPortal(children, body) : null}
    </>
  )
}
