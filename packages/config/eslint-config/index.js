import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import prettier from 'eslint-config-prettier'

export const base = tseslint.config(
  { ignores: ['**/dist/**', '**/node_modules/**', '**/.turbo/**', '**/.astro/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  prettier,
)

// `react` currently equals `base`; React/hooks rules are layered on when
// @quoin/react is implemented in a later plan.
export const react = base

export default base
