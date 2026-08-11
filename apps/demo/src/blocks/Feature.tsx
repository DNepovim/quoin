import { RichText, useField } from '@quoin/react'
import type { BlockProps } from '@quoin/react'

/** Example block: a plain-text title plus a richtext body, and an `emphasis` option. */
export function Feature({ options }: BlockProps) {
  const title = useField({ name: 'title', type: 'text', placeholder: 'Feature title' })
  // Richtext is not inline-editable like `text` — it needs a managed editor, so
  // it renders through <RichText> rather than spreading onto an element.
  const description = useField({
    name: 'description',
    type: 'richtext',
    placeholder: 'Describe the feature',
  })
  const emphasis = options.emphasis === true
  return (
    <section
      style={{
        border: `${emphasis ? 3 : 1}px solid ${emphasis ? '#93b685' : '#dde'}`,
        borderRadius: 8,
        padding: '1.5rem',
      }}
    >
      <h2
        ref={title.ref}
        data-quoin-field={title['data-quoin-field']}
        style={{ margin: 0, fontSize: '1.5rem' }}
      >
        {title.children}
      </h2>
      <div style={{ marginTop: '0.5rem', color: '#556' }}>
        <RichText field={description} />
      </div>
    </section>
  )
}
