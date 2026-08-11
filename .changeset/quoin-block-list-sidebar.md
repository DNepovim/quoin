---
'@quoin/core': minor
'@quoin/react': minor
'@quoin/admin': minor
---

blocks: the editor's block list becomes a proper navigator.

- The whole list sidebar collapses to an icon rail, giving the canvas the space back.
- Picking a block in the list scrolls it into view on the canvas. Scrolling hangs off selection in `BlockCanvas`, so clicking a block directly and picking it from the list both land in the same place.
- A block's options now open as an accordion under its own row, animated with `motion`, with a caret on the right that turns as the panel opens. Selecting a row is what expands it, and clicking an open row collapses and deselects.
- Block types carry an icon — `BlockConfig.icon` names a Phosphor icon from the admin's built-in set (`CONFIG_ICONS` in `@quoin/react`, rendered by `ConfigIcon`) — shown to the left of the name in both the list and the insert menu, and the only thing shown when the sidebar is collapsed. Unknown or absent names render a neutral default. The name is a string rather than a component so block configs stay serializable and React-free, and the same value works inside the style-isolated canvas iframe.
- The admin's icons are now Phosphor throughout; `lucide-react` is dropped.
