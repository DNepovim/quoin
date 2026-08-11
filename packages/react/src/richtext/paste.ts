import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { markdownToDoc } from './markdown'

/** Elements whose content must not survive as text. */
const DROP_ELEMENTS = new Set([
  'script',
  'style',
  'meta',
  'link',
  'noscript',
  'iframe',
  'object',
  'embed',
  'title',
])

/** Presentational attributes stripped from every surviving element. */
const DROP_ATTRIBUTES = new Set([
  'style',
  'class',
  'id',
  'width',
  'height',
  'align',
  'bgcolor',
  'color',
  'face',
  'size',
  'lang',
  'dir',
])

/**
 * Removes presentation from pasted HTML, keeping structure.
 *
 * The bounded schema already discards nodes and marks it does not model, but it
 * ignores unknown *attributes on known nodes* — and it would happily turn the
 * text inside a pasted `<style>` block into a paragraph. Both need this pass.
 */
export function sanitizePastedHtml(html: string): string {
  const container = document.createElement('div')
  // Assigning innerHTML on a detached element parses without executing scripts
  // or fetching subresources.
  container.innerHTML = html

  for (const element of [...container.querySelectorAll('*')]) {
    if (DROP_ELEMENTS.has(element.tagName.toLowerCase())) {
      element.remove()
      continue
    }
    for (const attribute of [...element.attributes]) {
      const name = attribute.name.toLowerCase()
      if (DROP_ATTRIBUTES.has(name) || name.startsWith('data-') || name.startsWith('on')) {
        element.removeAttribute(attribute.name)
      }
    }
  }

  return container.innerHTML
}

/**
 * Block-level Markdown only: a leading heading, list marker, quote or fence.
 *
 * Deliberately not matching inline punctuation — prose full of `*` and `_` is
 * far more common than pasted inline Markdown, and reinterpreting it would
 * corrupt ordinary text.
 */
const BLOCK_MARKDOWN = /^[ \t]{0,3}(#{1,6} |[-*+] |\d+\. |> |```)/m

export function looksLikeMarkdown(text: string): boolean {
  return BLOCK_MARKDOWN.test(text)
}

/**
 * Paste behaviour: sanitise HTML, parse pasted Markdown, and honour
 * `Mod-Shift-v` as the plain-text escape hatch.
 */
export function pasteHandling() {
  // Per-editor, because the extension list is rebuilt for each editor instance.
  let plainTextOnly = false

  return Extension.create({
    name: 'quoinPaste',

    addKeyboardShortcuts() {
      return {
        'Mod-Shift-v': () => {
          // The browser still delivers the paste; this only tells the handler
          // below to skip Markdown parsing for it.
          plainTextOnly = true
          setTimeout(() => {
            plainTextOnly = false
          }, 0)
          return false
        },
      }
    },

    addProseMirrorPlugins() {
      return [
        new Plugin({
          key: new PluginKey('quoinPaste'),
          props: {
            transformPastedHTML: (html) => sanitizePastedHtml(html),

            handlePaste: (view, event) => {
              if (plainTextOnly) return false
              const clipboard = event.clipboardData
              if (!clipboard) return false

              // Only when there is no HTML flavour — otherwise the source app
              // has already expressed the structure and we should use that.
              if (clipboard.getData('text/html')) return false

              const text = clipboard.getData('text/plain')
              if (!text || !looksLikeMarkdown(text)) return false

              const doc = markdownToDoc(text)
              view.dispatch(view.state.tr.replaceSelection(doc.slice(0)))
              return true
            },
          },
        }),
      ]
    },
  })
}
