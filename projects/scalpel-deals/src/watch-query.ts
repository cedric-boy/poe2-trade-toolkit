import type { Watch } from './types'
import type { SearchItem } from './host-trade'

export function watchToSearchItem(watch: Watch): SearchItem {
  const rarity = watch.rarity === 'Any' ? 'Rare' : watch.rarity
  const unique = watch.rarity === 'Unique'
  const mods = watch.mods.map((m) => m.text).filter((t) => t.trim())
  return {
    name: unique ? watch.itemName.trim() : '',
    baseType: watch.baseType.trim(),
    itemClass: watch.itemClass.trim() || undefined,
    rarity,
    statPriority: mods.length > 0 ? mods : undefined,
    similarItems: !watch.baseType.trim() && Boolean(watch.itemClass.trim()),
    upgradeSearch: mods.length > 0,
    listedTime: watch.listedTime.trim() || undefined,
  }
}
