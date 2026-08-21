export { AppShell } from './shell/AppShell'
export type { AppShellProps } from './shell/AppShell'
export { Sidebar, SIDEBAR_COLLAPSED, SIDEBAR_EXPANDED } from './shell/Sidebar'
export type { SidebarItem, SidebarProps } from './shell/Sidebar'
export { ThemeProvider, useTheme } from './theme/ThemeProvider'
export type { Theme } from './theme/ThemeProvider'
export { cn } from './lib/cn'

// Admin app + navigation
export { AdminApp } from './AdminApp'
export type { AdminAppProps } from './AdminApp'
export { buildAdminNav } from './nav/buildAdminNav'
export type { AdminNavItem } from './nav/buildAdminNav'
export { useAdminRouter } from './nav/useAdminRouter'
export type { AdminRoute, AdminRouter } from './nav/useAdminRouter'
export { ViewRouter } from './views/ViewRouter'
export type { ViewRouterProps } from './views/ViewRouter'

// Document form
export { AdminStoreProvider, useEditorStore } from './store/AdminStoreContext'
export type { AdminStoreProviderProps } from './store/AdminStoreContext'
export { DocumentForm } from './form/DocumentForm'
export type { DocumentFormProps } from './form/DocumentForm'
export { Field } from './form/Field'
export type { FieldProps } from './form/Field'
export { resolveInput } from './form/resolveInput'
export type { ResolvedInput } from './form/resolveInput'
export { validateField } from './form/validateField'
export {
  BUILTIN_INPUTS,
  TextInput,
  TextareaInput,
  NumberInput,
  BooleanInput,
  SelectInput,
  DateInput,
} from './form/inputs/builtins'
export type { BuiltinInputProps, BuiltinInputComponent } from './form/inputs/builtins'
export { RichTextInput } from './form/inputs/RichTextInput'

// Data layer
export { AdapterProvider, useAdapter } from './data/AdapterContext'
export type { AdapterProviderProps } from './data/AdapterContext'
export { collectionListDir, slugFromFilePath } from './data/paths'
export { useDocument } from './data/useDocument'
export type { DocumentLoad } from './data/useDocument'
export { useCollectionItems } from './data/useCollectionItems'
export type { CollectionItem, ItemsLoad } from './data/useCollectionItems'
export { DocumentEditor } from './views/DocumentEditor'
export type { DocumentEditorProps } from './views/DocumentEditor'
export { ListView } from './views/ListView'
export type { ListViewProps } from './views/ListView'

// Publish (working set → adapter commit)
export { PublishBar } from './PublishBar'
export type { PublishBarProps } from './PublishBar'
export { usePublish } from './data/usePublish'
export type { PublishApi, PublishStatus } from './data/usePublish'
export { buildChangeset } from './data/buildChangeset'
export { validatePending } from './data/validatePending'
export type { InvalidDocument } from './data/validatePending'

// Blocks (visual editor field)
export { BlockRegistryProvider, useBlockRegistry } from './blocks/BlockRegistryContext'
export type { BlockRegistryProviderProps } from './blocks/BlockRegistryContext'
export { BlocksInput } from './form/inputs/BlocksInput'
export { BrowserChrome } from './blocks/BrowserChrome'
export type { BrowserChromeProps } from './blocks/BrowserChrome'

// Canvas styles
export { CanvasStylesProvider, useCanvasStyles } from './blocks/CanvasStylesContext'
export type { CanvasStylesProviderProps } from './blocks/CanvasStylesContext'

// Block options sidebar
export { BlockConfigProvider, useBlockConfigs } from './blocks/BlockConfigContext'
export type { BlockConfigProviderProps } from './blocks/BlockConfigContext'
export { BlockOptionsSidebar } from './blocks/BlockOptionsSidebar'
export type { BlockOptionsSidebarProps } from './blocks/BlockOptionsSidebar'

// Create/duplicate items
export { slugify, uniqueSlug } from './data/slug'
export { createItem, duplicateItem, itemDocKey, deleteItem, docStateKey } from './data/itemActions'
export { useCollectionEntries } from './data/useCollectionEntries'
export type { CollectionEntry, EntriesLoad } from './data/useCollectionEntries'
