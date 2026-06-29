import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { restrictToVerticalAxis } from '@dnd-kit/modifiers'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { EditorStore } from '../store/editor'
import { BlockRenderer } from './BlockRenderer'
import type { BlockInstance, BlockRegistry } from './types'
import { useBlockList } from './useBlockList'

export interface BlockCanvasProps {
  store: EditorStore
  docKey: string
  mode: 'edit' | 'public'
  registry: BlockRegistry
  blocksPath: string
  /** Factory for the block inserted by the "add below" control. */
  makeDefaultBlock?: () => BlockInstance
}

interface SortableBlockProps {
  instance: BlockInstance
  index: number
  total: number
  controls: boolean
  onMoveUp: () => void
  onMoveDown: () => void
  onAddBelow: () => void
  onRemove: () => void
  children: React.ReactNode
  dragRef: (node: HTMLElement | null) => void
}

function SortableBlock(props: SortableBlockProps) {
  const sortable = useSortable({ id: props.instance.id })
  const style = {
    transform: CSS.Transform.toString(sortable.transform),
    transition: sortable.transition,
  }
  return (
    <div ref={sortable.setNodeRef} style={style} data-testid={`block-${props.instance.id}`}>
      {props.controls && (
        <div role="group" aria-label={`Block ${props.instance.id} controls`}>
          <button
            type="button"
            aria-label="Move up"
            disabled={props.index === 0}
            onClick={props.onMoveUp}
          >
            ↑
          </button>
          <button
            type="button"
            aria-label="Move down"
            disabled={props.index === props.total - 1}
            onClick={props.onMoveDown}
          >
            ↓
          </button>
          <button type="button" aria-label="Add below" onClick={props.onAddBelow}>
            +
          </button>
          <button type="button" aria-label="Remove" onClick={props.onRemove}>
            ✕
          </button>
          <button
            type="button"
            aria-label="Drag"
            ref={sortable.setActivatorNodeRef}
            {...sortable.attributes}
            {...sortable.listeners}
          >
            ⠿
          </button>
        </div>
      )}
      {props.children}
    </div>
  )
}

export function BlockCanvas({
  store,
  docKey,
  mode,
  registry,
  blocksPath,
  makeDefaultBlock,
}: BlockCanvasProps) {
  const { blocks, move, insert, remove } = useBlockList(store, docKey, blocksPath)
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const from = blocks.findIndex((x) => x.id === active.id)
    const to = blocks.findIndex((x) => x.id === over.id)
    if (from !== -1 && to !== -1) move(from, to)
  }

  const controls = mode === 'edit'

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis]}
      onDragEnd={onDragEnd}
    >
      <SortableContext items={blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
        {blocks.map((instance, index) => (
          <SortableBlock
            key={instance.id}
            instance={instance}
            index={index}
            total={blocks.length}
            controls={controls}
            onMoveUp={() => move(index, index - 1)}
            onMoveDown={() => move(index, index + 1)}
            onAddBelow={() => makeDefaultBlock && insert(index + 1, makeDefaultBlock())}
            onRemove={() => remove(index)}
            dragRef={() => {}}
          >
            <BlockRenderer
              instance={instance}
              index={index}
              blocksPath={blocksPath}
              registry={registry}
              store={store}
              docKey={docKey}
              mode={mode}
            />
          </SortableBlock>
        ))}
      </SortableContext>
    </DndContext>
  )
}
