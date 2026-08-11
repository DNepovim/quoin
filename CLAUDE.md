# Quoin

## UI conventions

### Animate every visual change

Anything that appears, disappears, or moves in the UI must be animated. A state
change that snaps is a bug, not a shortcut. This covers, at minimum:

- Panels, menus, popovers and accordions opening and closing
- Rows, blocks and list items being added, removed or reordered
- Containers resizing because their content changed
- Chevrons, carets and toggles that indicate a direction — turn them, don't swap them

Use **`motion`** (Framer Motion's successor, already a dependency of
`@quoin/admin` and `@quoin/react`). Reach for `AnimatePresence` whenever an
element leaves the tree, so its exit is animated rather than an instant unmount.

Keep the timing consistent so the admin reads as one system:

- `0.2s` `easeInOut` for panels, containers and anything resizing
- `0.15s` `easeInOut` for small indicator movements such as a caret turning
- `0.3s` `easeInOut` for the app sidebar collapsing

Always respect `prefers-reduced-motion` — `motion` exposes it as `useReducedMotion`.

Prefer a **CSS transition** over `motion` in one case: when the animated value is
layout-critical and derived from a measurement, such as the canvas frame's height.
Keeping the measured value in `style` means the element always carries its true
size, and an interrupted tween cannot strand it at a half-finished height (a
backgrounded tab throttles `requestAnimationFrame`, which pauses JS-driven
animation mid-flight). `motion` remains the default everywhere else.
