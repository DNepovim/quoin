---
'@quoin/react': patch
'@quoin/admin': patch
---

canvas: reworked the block editing chrome.

- Block controls moved from an unstyled row above each block to a rail on its left, styled to match the admin (white fill, square corners, app border, collapsed borders so the group reads as one toolbar): move up / drag handle / move down at the top, a red-bordered remove at the bottom.
- Only the selected block shows its controls. `BlockCanvas` takes `selectedIndex`/`onSelect`, clicking a block on the canvas selects it, and selection follows the block through moves, inserts and removals. The admin's blocks field shares that selection with the block options sidebar.
- The "Add <type>" palette under the editor is gone. Blocks are now inserted from two round "+" controls centred on the selected block's top and bottom edges, each opening a menu of the available block types; an empty canvas offers a single centred control. `BlockCanvas`'s `makeDefaultBlock` is replaced by `makeBlock(name)` plus an optional `blockTypes` list.

Control styles are inlined because the canvas iframe carries the site CSS, not the admin's.
