import { useField } from '@quoin/react'
import type { BlockProps } from '@quoin/react'

/** Example block: a feature with inline-editable text + an `emphasis` option. */
export function Feature({ options }: BlockProps) {
  const title = useField({ name: 'title', type: 'text', placeholder: 'Feature title' })
  const description = useField({
    name: 'description',
    type: 'text',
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
      <p
        ref={description.ref}
        data-quoin-field={description['data-quoin-field']}
        style={{ marginTop: '0.5rem', color: '#556' }}
      >
        {description.children}
      </p>
    </section>
  )
}
