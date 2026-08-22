import { AdminApp } from '@quoin/admin'
import { defineBlockConfig } from '@quoin/core'
import type { BlockConfig } from '@quoin/core'
import type { BlockRegistry } from '@quoin/react'
import { useMemo, useState } from 'react'
import { Feature } from './blocks/Feature'
import { Hero } from './blocks/Hero'
import { ConnectPanel } from './ConnectPanel'
import {
  clearConnection,
  loadConnection,
  resolveAdapter,
  saveConnection,
  type GitHubConnection,
} from './githubConnection'
import { config } from './quoin.config'

const registry: BlockRegistry = { hero: Hero, feature: Feature }

const blockConfigs: Record<string, BlockConfig> = {
  hero: defineBlockConfig({
    name: 'hero',
    label: 'Hero',
    icon: 'Layout',
    options: {
      align: {
        type: 'select',
        label: 'Alignment',
        options: ['left', 'center', 'right'],
        default: 'center',
      },
    },
  }),
  feature: defineBlockConfig({
    name: 'feature',
    label: 'Feature',
    icon: 'Cards',
    options: { emphasis: { type: 'boolean', label: 'Emphasized' } },
  }),
}

const seed: Record<string, string> = {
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
            description:
              'The visual editor is just **one field type** among many.\n\n- edit inline on the canvas\n- stored as Markdown, so a diff reads as prose',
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
      excerpt: 'A short, *emphasised* summary — one paragraph only.',
      body: 'The first post, edited in the **admin**.\n\n- richtext is stored as Markdown\n- so a diff shows the prose, not tags',
    },
    null,
    2,
  )}\n`,
}

export function App() {
  const [connection, setConnection] = useState<GitHubConnection | null>(() => loadConnection())
  const adapter = useMemo(() => resolveAdapter(connection, seed), [connection])
  // Remount the admin (fresh working set) when the backend changes.
  const adminKey = connection
    ? `${connection.owner}/${connection.repo}@${connection.branch}`
    : 'local'

  return (
    <>
      <ConnectPanel
        connection={connection}
        onConnect={(c) => {
          saveConnection(c)
          setConnection(c)
        }}
        onDisconnect={() => {
          clearConnection()
          setConnection(null)
        }}
      />
      <AdminApp
        key={adminKey}
        config={config}
        adapter={adapter}
        blocks={registry}
        blockConfigs={blockConfigs}
        canvasStyles={['/site.css']}
      />
    </>
  )
}
