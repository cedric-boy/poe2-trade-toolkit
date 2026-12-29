import type { ScalpelPluginContext } from '@scalpelpoe/plugin-sdk'

export type SearchItem = {
  name: string
  baseType: string
  itemClass?: string
  rarity: string
  notes?: string
  statPriority?: string[]
  similarItems?: boolean
  upgradeSearch?: boolean
  statKinds?: string[]
  listedTime?: string
}

export type ListingRow = {
  id: string
  name: string
  baseType: string
  priceAmount: number | null
  priceCurrency: string | null
  priceDivine: number | null
  account: string
  online: boolean
  explicitMods: string[]
  implicitMods: string[]
  whisper?: string
}

export type ScanResult = {
  url: string
  queryId: string
  total: number
  listings: ListingRow[]
  pricesDivine: number[]
}

export type HostTrade = {
  openSearch(item: SearchItem): Promise<{ url: string; queryId: string; total: number }>
  priceCheck(item: SearchItem): Promise<{
    url: string
    queryId: string
    total: number
    pricesDivine: number[]
    cheapestDivine: number | null
    estimateDivine: number | null
    pricedCount: number
  }>
  scanListings?(item: SearchItem): Promise<ScanResult>
  getAuth(): Promise<{ loggedIn: boolean }>
  login(): Promise<void>
}

export type HostCtx = ScalpelPluginContext & { trade: HostTrade }

export function hostTrade(ctx: ScalpelPluginContext): HostTrade {
  const trade = (ctx as HostCtx).trade
  if (!trade || typeof trade.priceCheck !== 'function') {
    throw new Error('This Scalpel build has no plugin trade API. Update the host.')
  }
  return trade
}
