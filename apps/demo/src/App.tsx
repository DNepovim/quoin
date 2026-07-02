import { AdminApp } from '@quoin/admin'
import type { BlockRegistry } from '@quoin/react'
import { Feature } from './blocks/Feature'
import { Hero } from './blocks/Hero'
import { createLocalStorageAdapter } from './localStorageAdapter'
import { config } from './quoin.config'

const registry: BlockRegistry = { hero: Hero, feature: Feature }

const adapter = createLocalStorageAdapter({
  'content/home.json': `${JSON.stringify(
    {
      title: 'Welcome to Quoin',
      tagline: 'A git-based CMS with a visual editor.',
      body: [
        {
          block: 'hero',
          id: 'hero-1',
          fields: {
            headline: 'Build content visually',
            subtitle: 'Edit inline on the canvas, publish to git.',
          },
          options: {},
        },
        {
          block: 'feature',
          id: 'feature-1',
          fields: {
            title: 'Everything is a field',
            description: 'The visual editor is just one field type among many.',
          },
          options: {},
        },
      ],
    },
    null,
    2,
  )}\n`,
  'content/posts/hello-world.json': `${JSON.stringify(
    {
      title: 'Hello World',
      date: '2026-07-01',
      draft: false,
      category: 'news',
      body: '<p>The first post, edited in the admin.</p>',
    },
    null,
    2,
  )}\n`,
})

export function App() {
  return (
    <AdminApp config={config} adapter={adapter} blocks={registry} canvasStyles={['/site.css']} />
  )
}
