import type { KnipConfig } from 'knip'

const config: KnipConfig = {
  workspaces: {
    '.': {
      entry: ['eslint.config.js', 'prettier.config.js', 'knip.config.ts'],
      project: ['*.{js,ts}'],
      // Same plugins live in root devDeps for workspace hoisting; they are
      // string-referenced inside prettier-config and cannot be traced here.
      ignoreDependencies: [
        '@ianvs/prettier-plugin-sort-imports',
        'prettier-plugin-astro',
        'prettier-plugin-tailwindcss',
      ],
    },
    'packages/*': {
      entry: ['src/index.ts', 'tsup.config.ts'],
      project: ['src/**/*.{ts,tsx}'],
    },
    'apps/*': {
      entry: ['src/main.tsx', 'vite.config.ts'],
      project: ['src/**/*.{ts,tsx}'],
    },
    'packages/admin': {
      entry: ['src/index.ts', 'src/styles.css', 'tsup.config.ts'],
      project: ['src/**/*.{ts,tsx}'],
    },
    'packages/config/eslint-config': {
      entry: ['index.js'],
      project: ['index.js'],
    },
    'packages/config/prettier-config': {
      entry: ['index.js'],
      project: ['index.js'],
      // Plugins are referenced as strings in the Prettier config, which Knip
      // cannot trace; declare them as used.
      ignoreDependencies: [
        '@ianvs/prettier-plugin-sort-imports',
        'prettier-plugin-astro',
        'prettier-plugin-tailwindcss',
      ],
    },
    'packages/config/tsconfig': {
      entry: [],
      project: [],
    },
  },
  // The `react` export in eslint-config intentionally mirrors `base` as a
  // forward stub — hooks rules will be layered on in a later milestone.
  // Suppress the duplicate-exports finding for that file only.
  ignoreIssues: {
    'packages/config/eslint-config/index.js': ['duplicates'],
  },
}

export default config
