/** The parts of a field definition that decide what an empty field shows. */
export interface PlaceholderSource {
  placeholder?: string
  label?: string
  name?: string
}

/** "heroHeadline" / "hero_headline" / "hero-headline" → "Hero headline". */
function humanize(name: string): string {
  const words = name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .toLowerCase()
  return words ? words[0]!.toUpperCase() + words.slice(1) : ''
}

/**
 * Text to show for an empty field: the definition's own `placeholder`, else a
 * stand-in derived from its label or name, so an unfilled field is never invisible.
 */
export function fieldPlaceholder(def: PlaceholderSource): string {
  if (def.placeholder) return def.placeholder
  if (def.label) return def.label
  return def.name ? humanize(def.name) : ''
}
