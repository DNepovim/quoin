---
'@quoin/core': minor
'@quoin/react': minor
'@quoin/admin': minor
---

admin: collections can declare an `icon` in the config, shown beside their name in the nav sidebar (and alone when it is collapsed). It names an icon from the same built-in Phosphor set as block types, so `BlockTypeIcon`/`BLOCK_ICONS` are renamed `ConfigIcon`/`CONFIG_ICONS` and the set gains collection-shaped icons (House, Newspaper, Files, FolderSimple, Tag, Gear).

The sidebar also gains a "Quoin" wordmark at the top, abbreviated to "Q" when collapsed, and clickable items across the admin now show a pointer cursor.
