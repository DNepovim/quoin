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
