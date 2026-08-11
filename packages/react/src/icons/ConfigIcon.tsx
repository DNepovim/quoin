import {
  Article,
  CalendarBlank,
  Cards,
  ChartBar,
  Code,
  Envelope,
  Files,
  FolderSimple,
  Gear,
  House,
  Image,
  Images,
  Layout,
  ListBullets,
  MapPin,
  Newspaper,
  Question,
  Quotes,
  Rows,
  ShoppingCart,
  Square,
  Table,
  Tag,
  TextAa,
  TextH,
  Users,
  VideoCamera,
  type Icon,
} from '@phosphor-icons/react'

/**
 * The Phosphor icons a config may name in `BlockConfig.icon` or a collection's `icon`.
 *
 * A curated set rather than the whole library: the icons are imported by name so
 * bundlers can drop the rest, and the same map serves the admin chrome and the
 * canvas iframe. Names match https://phosphoricons.com.
 */
export const CONFIG_ICONS = {
  Article,
  CalendarBlank,
  Cards,
  ChartBar,
  Code,
  Envelope,
  Files,
  FolderSimple,
  Gear,
  House,
  Image,
  Images,
  Layout,
  ListBullets,
  MapPin,
  Newspaper,
  Question,
  Quotes,
  Rows,
  ShoppingCart,
  Square,
  Table,
  Tag,
  TextAa,
  TextH,
  Users,
  VideoCamera,
} satisfies Record<string, Icon>

export type ConfigIconName = keyof typeof CONFIG_ICONS

export interface ConfigIconProps {
  /** A name from `CONFIG_ICONS`; anything else (or nothing) renders the neutral default. */
  name?: string
  size?: number
}

/**
 * The icon a config names, in the nav, the block list, the insert menu and the
 * collapsed rail. Wrapped so it is distinguishable from the chrome icons
 * (carets, panel toggles) sitting beside it in the same row.
 */
export function ConfigIcon({ name, size = 16 }: ConfigIconProps) {
  const Resolved = (name && CONFIG_ICONS[name as ConfigIconName]) || Square
  return (
    <span data-quoin-icon="" style={{ display: 'inline-flex' }}>
      <Resolved size={size} aria-hidden="true" />
    </span>
  )
}
