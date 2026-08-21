import { ArrowClockwise, CaretLeft, CaretRight, GlobeSimple } from '@phosphor-icons/react'
import type { ReactNode } from 'react'

export interface BrowserChromeProps {
  /** Route shown in the address bar — the page the canvas below stands in for. */
  path: string
  /** The canvas frame this chrome wraps. */
  children: ReactNode
}

/**
 * A browser window drawn in the admin's own language: squared-off window buttons
 * rather than the usual traffic lights, and flat token colours rather than a
 * gradient titlebar.
 */
function WindowButtons(): ReactNode {
  return (
    <div aria-hidden="true" className="flex items-center gap-1.5">
      <span className="border-border size-2.5 border" />
      <span className="border-border size-2.5 border" />
      <span className="border-border size-2.5 border" />
    </div>
  )
}

/**
 * Frames the block canvas as a browser window, so the editable page reads as the
 * page a visitor will see rather than as another field in the form. The titlebar
 * is decoration — the canvas has no history to go back through and nothing to
 * reload — so everything but the address itself is hidden from assistive tech.
 */
export function BrowserChrome({ path, children }: BrowserChromeProps): ReactNode {
  return (
    <div data-browser-chrome className="border-border bg-card border font-mono">
      <div className="border-border bg-muted flex items-center gap-3 border-b px-3 py-2">
        <WindowButtons />
        <div aria-hidden="true" className="text-border flex items-center gap-1">
          <CaretLeft size={14} weight="bold" />
          <CaretRight size={14} weight="bold" />
          <ArrowClockwise size={13} weight="bold" />
        </div>
        <div className="border-border bg-card flex min-w-0 flex-1 items-center gap-1.5 border px-2 py-0.5 text-xs">
          <GlobeSimple aria-hidden="true" size={12} className="text-border shrink-0" />
          {/* the one part worth reading aloud: which document the canvas is showing */}
          <span className="truncate">{path}</span>
        </div>
      </div>
      {children}
    </div>
  )
}
