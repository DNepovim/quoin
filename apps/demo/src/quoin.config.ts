import { defineConfig } from '@quoin/core'

/** Sample content model driving the demo admin. */
export const config = defineConfig({
  collections: {
    home: {
      type: 'single',
      label: 'Home',
      icon: 'House',
      path: 'content/home',
      fields: {
        title: { type: 'text', label: 'Title', required: true },
        tagline: { type: 'textarea', label: 'Tagline' },
        body: { type: 'blocks', label: 'Page content' },
      },
    },
    posts: {
      type: 'multiple',
      label: 'Blog',
      icon: 'Newspaper',
      path: 'content/posts',
      slug: { from: 'title' },
      list: { columns: ['title', 'date', 'draft'] },
      fields: {
        title: { type: 'text', label: 'Title', required: true },
        date: { type: 'date', label: 'Published' },
        draft: { type: 'boolean', label: 'Draft' },
        category: {
          type: 'select',
          label: 'Category',
          options: ['news', 'guide', 'release'],
        },
        excerpt: {
          type: 'richtext',
          label: 'Excerpt',
          // A single paragraph with emphasis but no blocks — the case plain
          // text cannot do and full richtext overdoes.
          inline: true,
          marks: ['bold', 'italic', 'link'],
        },
        body: { type: 'richtext', label: 'Body' },
      },
    },
  },
})
