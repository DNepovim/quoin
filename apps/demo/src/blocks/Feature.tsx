import { useField } from '@quoin/react'

/** Example block: a feature with an inline-editable title + description. */
export function Feature() {
  const title = useField({ name: 'title', type: 'text' })
  const description = useField({ name: 'description', type: 'text' })
  return (
    <section style={{ border: '1px solid #dde', borderRadius: 8, padding: '1.5rem' }}>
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
