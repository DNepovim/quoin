import { fieldPlaceholder } from '@quoin/core'
import { RichTextEditor } from '@quoin/react'
import type { ReactNode } from 'react'
import { useEditorStore } from '../../store/AdminStoreContext'
import type { BuiltinInputProps } from './builtins'

export function RichTextInput({ value, onChange, def }: BuiltinInputProps): ReactNode {
  // The editor holds no undo stack of its own; the store owns history.
  const store = useEditorStore()
  return (
    <RichTextEditor
      value={typeof value === 'string' ? value : ''}
      onChange={onChange}
      fieldId={def.name}
      placeholder={fieldPlaceholder(def)}
      restrict={
        def.type === 'richtext'
          ? { inline: def.inline, marks: def.marks, nodes: def.nodes }
          : undefined
      }
      store={store}
    />
  )
}
