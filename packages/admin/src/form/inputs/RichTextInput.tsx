import { RichTextEditor } from '@quoin/react'
import type { ReactNode } from 'react'
import type { BuiltinInputProps } from './builtins'

export function RichTextInput({ value, onChange, def }: BuiltinInputProps): ReactNode {
  return (
    <RichTextEditor
      value={typeof value === 'string' ? value : ''}
      onChange={onChange}
      fieldId={def.name}
    />
  )
}
