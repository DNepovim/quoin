import { useField } from '@quoin/react'
import type { BlockProps } from '@quoin/react'

/** Example block: a hero with inline-editable text + an `align` option. */
export function Hero({ options }: BlockProps) {
  const headline = useField({
    name: 'headline',
    type: 'text',
    default: 'A new hero',
    placeholder: 'Headline',
  })
  // no placeholder declared — falls back to a stand-in derived from the name
  const subtitle = useField({ name: 'subtitle', type: 'text' })
  const align = typeof options.align === 'string' ? options.align : 'center'
  return (
    <section
      style={{
        background: '#eef2ec',
        borderRadius: 8,
        padding: '3rem 1.5rem',
        textAlign: align as 'left' | 'center' | 'right',
      }}
    >
      <h1
        ref={headline.ref}
        data-quoin-field={headline['data-quoin-field']}
        style={{ margin: 0, fontSize: '2.5rem' }}
      >
        {headline.children}
      </h1>
      <p
        ref={subtitle.ref}
        data-quoin-field={subtitle['data-quoin-field']}
        style={{ marginTop: '0.75rem', fontSize: '1.25rem', color: '#556' }}
      >
        {subtitle.children}
      </p>
    </section>
  )
}
