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
import * as Popover from '@radix-ui/react-popover'
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { ConfigIcon } from '../icons/ConfigIcon'
import type { EditorStore } from '../store/editor'
import { BlockRenderer } from './BlockRenderer'
import type { BlockInstance, BlockRegistry } from './types'
import { useBlockList } from './useBlockList'

/** One entry of the insert menu opened from the round "+" controls. */
export interface BlockTypeOption {
  name: string
  label?: string
  /** Short glyph identifying the type, shown to the right of the label. */
  icon?: string
}

export interface BlockCanvasProps {
  store: EditorStore
  docKey: string
  mode: 'edit' | 'public'
  registry: BlockRegistry
  blocksPath: string
  /** Factory for a block of the type picked in an insert menu. Omit to hide the insert controls. */
  makeBlock?: (name: string) => BlockInstance
  /** Types offered by the insert menus. Defaults to the registry's keys, unlabelled. */
  blockTypes?: BlockTypeOption[]
  /** Index of the block whose controls are shown; null hides every block's controls. */
  selectedIndex?: number | null
  /** Called when the canvas changes the selection (click, reorder, insert, remove). */
  onSelect?: (index: number | null) => void
}

interface SortableBlockProps {
  instance: BlockInstance
  index: number
  total: number
  controls: boolean
  selected: boolean
  types: BlockTypeOption[]
  canInsert: boolean
  onSelect: () => void
  onMoveUp: () => void
  onMoveDown: () => void
  onInsert: (at: number, name: string) => void
  onRemove: () => void
  children: React.ReactNode
  dragRef: (node: HTMLElement | null) => void
}

// The canvas renders inside a style-isolated iframe carrying the *site* CSS, so admin
// classes are unavailable here — the control chrome is inlined with the admin tokens.
const BORDER = '#cccccc'
const DESTRUCTIVE = '#ff0000'
const MONO = "'Noto Sans Mono', ui-monospace, monospace"
/** Lifts the controls off the page they sit on top of, without softening the square chrome. */
const CONTROL_SHADOW = '0 1px 2px rgba(0, 0, 0, 0.12)'
/** Matches the frame's resize timing so the canvas moves at one speed. */
const REORDER_TRANSITION = { duration: 0.2, ease: 'easeInOut' } as const
const MENU_SHADOW = '0 2px 8px rgba(0, 0, 0, 0.15)'

/** Full-height rail: move toolbar pinned to the top, destructive actions to the bottom. */
const CONTROL_COLUMN: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'space-between',
  alignItems: 'start',
  height: '100%',
}

/** Buttons stack with collapsed borders (see `stacked`) so a group reads as one toolbar. */
const TOOLBAR: React.CSSProperties = { display: 'flex', flexDirection: 'column' }

const RAIL_PLACEHOLDER: React.CSSProperties = { width: '1.75rem' }

const CONTROL_BUTTON: React.CSSProperties = {
  width: '1.75rem',
  height: '1.75rem',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 0,
  background: '#ffffff',
  color: '#000000',
  border: `1px solid ${BORDER}`,
  borderRadius: 0,
  font: 'inherit',
  fontFamily: MONO,
  fontSize: '0.875rem',
  lineHeight: 1,
  cursor: 'pointer',
  boxShadow: CONTROL_SHADOW,
}

interface ControlStyleOptions {
  disabled?: boolean
  /** Pull up onto the previous button's border so the shared edge is a single line. */
  stacked?: boolean
  destructive?: boolean
}

function controlStyle({ disabled, stacked, destructive }: ControlStyleOptions = {}) {
  return {
    ...CONTROL_BUTTON,
    ...(disabled && { color: BORDER, cursor: 'default' }),
    ...(stacked && { marginTop: '-1px' }),
    ...(destructive && { color: DESTRUCTIVE, borderColor: DESTRUCTIVE }),
  } satisfies React.CSSProperties
}

function TrashIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      aria-hidden="true"
    >
      <path d="M2.5 4h11M6.5 4V2.5h3V4M4 4l.6 9.5h6.8L12 4M6.5 6.5v5M9.5 6.5v5" />
    </svg>
  )
}

/**
 * Straddles the selected block's top or bottom edge; `standalone` is the empty-canvas case.
 * Offsets are half the button (0.75rem) rather than a translate, because a transformed
 * ancestor would make the menu's `position: fixed` backdrop resolve against it.
 */
const INSERT_ANCHOR: Record<'top' | 'bottom' | 'standalone', React.CSSProperties> = {
  top: { position: 'absolute', top: '-0.75rem', left: 'calc(50% - 0.75rem)' },
  bottom: { position: 'absolute', top: 'calc(100% - 0.75rem)', left: 'calc(50% - 0.75rem)' },
  standalone: { display: 'flex', justifyContent: 'center' },
}

const INSERT_BUTTON: React.CSSProperties = {
  width: '1.5rem',
  height: '1.5rem',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 0,
  background: '#ffffff',
  color: '#000000',
  border: `1px solid ${BORDER}`,
  borderRadius: '50%',
  font: 'inherit',
  fontFamily: MONO,
  fontSize: '0.875rem',
  lineHeight: 1,
  cursor: 'pointer',
  boxShadow: CONTROL_SHADOW,
}

const INSERT_MENU: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  minWidth: '8rem',
  background: '#ffffff',
  border: `1px solid ${BORDER}`,
  borderRadius: 0,
  boxShadow: MENU_SHADOW,
  zIndex: 3,
}

const INSERT_MENU_ITEM: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.5rem',
  padding: '0.25rem 0.5rem',
  textAlign: 'left',
  background: '#ffffff',
  color: '#000000',
  border: 0,
  font: 'inherit',
  fontFamily: MONO,
  fontSize: '0.8125rem',
  lineHeight: 1.6,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
}

interface InsertControlProps {
  /** Index the picked block is inserted at. */
  at: number
  placement: 'top' | 'bottom' | 'standalone'
  label: string
  types: BlockTypeOption[]
  onPick: (at: number, name: string) => void
}

function InsertControl({ at, placement, label, types, onPick }: InsertControlProps) {
  const [open, setOpen] = useState(false)

  return (
    <div
      style={{ ...INSERT_ANCHOR[placement], zIndex: 2 }}
      // the control sits inside the block's click-to-select area; its own clicks are not selections
      onClick={(e) => e.stopPropagation()}
    >
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          aria-label={label}
          style={{ ...INSERT_BUTTON, zIndex: 3, position: 'relative' }}
        >
          +
        </Popover.Trigger>
        {/*
         * Not portalled: the default container is the *outer* document, but this
         * tree lives in the canvas iframe, whose coordinate space the anchor is
         * measured in. Kept in place, Radix flips and shifts against the frame's
         * own viewport — which is what makes the last block's menu open upward.
         */}
        <Popover.Content
          role="menu"
          aria-label={label}
          side="bottom"
          align="center"
          sideOffset={4}
          collisionPadding={4}
          style={INSERT_MENU}
        >
          {types.map((t) => (
            <button
              key={t.name}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                onPick(at, t.name)
              }}
              style={INSERT_MENU_ITEM}
            >
              <ConfigIcon name={t.icon} />
              <span>{t.label ?? t.name}</span>
            </button>
          ))}
        </Popover.Content>
      </Popover.Root>
    </div>
  )
}

function SortableBlock(props: SortableBlockProps) {
  const sortable = useSortable({ id: props.instance.id })
  const rowRef = useRef<HTMLElement | null>(null)
  const reduceMotion = useReducedMotion()
  const { selected } = props

  // Selection is the single route to a block — clicking it on the canvas, or
  // picking it in the host's list — so scrolling here covers both.
  useEffect(() => {
    const el = rowRef.current
    if (!selected || !el || typeof el.scrollIntoView !== 'function') return
    const scroll = () => el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })

    // A newly inserted block selects itself before the frame has resized around
    // it. Scrolling now would aim at a frame that is still too short and land
    // short of the block, so wait for the resize to land first.
    const view = el.ownerDocument.defaultView
    if (!view?.requestAnimationFrame) return scroll()
    let pending = view.requestAnimationFrame(() => {
      pending = view.requestAnimationFrame(scroll)
    })
    return () => view.cancelAnimationFrame(pending)
  }, [selected])

  const style: React.CSSProperties = {
    // Translate only. `CSS.Transform` would also emit the scaleX/scaleY that the
    // vertical strategy derives from the size difference between the dragged
    // block and the one it displaces — which stretches the block and its content
    // mid-drag instead of just moving it.
    transform: CSS.Translate.toString(sortable.transform),
    transition: sortable.transition,
    display: 'grid',
    gridTemplateColumns: props.controls ? 'auto minmax(0, 1fr)' : 'minmax(0, 1fr)',
    gap: '0.75rem',
    alignItems: 'stretch',
    // scrollIntoView stops flush against the edge otherwise, clipping the insert
    // controls that straddle the block's top and bottom borders
    scrollMarginTop: '1.25rem',
    scrollMarginBottom: '1.25rem',
  }
  const isFirst = props.index === 0
  const isLast = props.index === props.total - 1
  return (
    <motion.div
      ref={(node) => {
        sortable.setNodeRef(node)
        rowRef.current = node
      }}
      /*
       * While a drag is in progress dnd-kit owns the transform and animates the
       * displaced rows itself, so layout projection is switched off to stop the
       * two fighting over the same property. Outside a drag it is on, which is
       * what animates a reorder driven by the move up/down buttons.
       */
      layout={!sortable.isSorting && !reduceMotion}
      transition={REORDER_TRANSITION}
      style={style}
      data-quoin-block={props.instance.id}
      data-testid={`block-${props.instance.id}`}
    >
      {/* The rail is reserved for every block in edit mode so selecting one does not shift the canvas. */}
      {props.controls && !props.selected && <div style={RAIL_PLACEHOLDER} />}
      {props.controls && props.selected && (
        <div role="group" aria-label={`Block ${props.instance.id} controls`} style={CONTROL_COLUMN}>
          <div style={TOOLBAR}>
            <button
              type="button"
              aria-label="Move up"
              disabled={isFirst}
              onClick={props.onMoveUp}
              style={controlStyle({ disabled: isFirst })}
            >
              ↑
            </button>
            <button
              type="button"
              aria-label="Drag"
              ref={sortable.setActivatorNodeRef}
              {...sortable.attributes}
              {...sortable.listeners}
              style={{ ...controlStyle({ stacked: true }), cursor: 'grab' }}
            >
              ⠿
            </button>
            <button
              type="button"
              aria-label="Move down"
              disabled={isLast}
              onClick={props.onMoveDown}
              style={controlStyle({ disabled: isLast, stacked: true })}
            >
              ↓
            </button>
          </div>
          <button
            type="button"
            aria-label="Remove"
            onClick={props.onRemove}
            style={controlStyle({ destructive: true })}
          >
            <TrashIcon />
          </button>
        </div>
      )}
      {/* Selecting from the content only — a control's own click must not re-select
          the block it just moved, removed, or inserted after. */}
      <div
        style={{ minWidth: 0, position: 'relative' }}
        onClick={props.controls ? props.onSelect : undefined}
      >
        {props.children}
        {props.selected && props.canInsert && (
          <>
            <InsertControl
              at={props.index}
              placement="top"
              label="Add block above"
              types={props.types}
              onPick={props.onInsert}
            />
            <InsertControl
              at={props.index + 1}
              placement="bottom"
              label="Add block below"
              types={props.types}
              onPick={props.onInsert}
            />
          </>
        )}
      </div>
    </motion.div>
  )
}

export function BlockCanvas({
  store,
  docKey,
  mode,
  registry,
  blocksPath,
  makeBlock,
  blockTypes,
  selectedIndex = null,
  onSelect,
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
    if (from === -1 || to === -1) return
    move(from, to)
    // selection is positional, so it has to travel with the block that just moved
    if (selectedIndex === from) onSelect?.(to)
  }

  const controls = mode === 'edit'
  const types = blockTypes ?? Object.keys(registry).map((name) => ({ name }))
  const canInsert = controls && makeBlock !== undefined && types.length > 0

  const onInsert = (at: number, name: string) => {
    if (!makeBlock) return
    insert(at, makeBlock(name))
    onSelect?.(at)
  }

  // With no blocks there is no selected block to hang the edge controls off.
  if (blocks.length === 0) {
    return canInsert ? (
      <InsertControl
        at={0}
        placement="standalone"
        label="Add block"
        types={types}
        onPick={onInsert}
      />
    ) : null
  }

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
            selected={index === selectedIndex}
            types={types}
            canInsert={canInsert}
            onSelect={() => onSelect?.(index)}
            onMoveUp={() => {
              move(index, index - 1)
              onSelect?.(index - 1)
            }}
            onMoveDown={() => {
              move(index, index + 1)
              onSelect?.(index + 1)
            }}
            onInsert={onInsert}
            onRemove={() => {
              remove(index)
              onSelect?.(null)
            }}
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
