import lootCsv from '../../data/loot.csv?raw'
import { parseCsv } from '../lib/csv.ts'
import { THUMB_DIR, thumbFileName } from '../lib/thumbs.ts'

export interface Entry {
  name: string
  quantity: number
}

export interface LootItem {
  name: string
  wikiUrl: string
  imageUrl: string
  thumbUrl: string
  rarity: string
  /** 1 (Common) to 5 (Legendary); null when the wiki gives no rank. */
  rarityRank: number | null
  category: string
  sellPrice: number | null
  stackSize: number | null
  recyclable: boolean
  recyclesTo: Entry[]
  /** Sum of each recycling output's quantity × its sell price. */
  recycleValue: number | null
  /** recycleValue / sellPrice, e.g. 0.4 = recycling yields 40% of the sell price. */
  recycleRatio: number | null
  usesWorkshop: Entry[]
  usesQuests: Entry[]
  usesProjects: Entry[]
}

/** "4× Metal Parts; 6× Wires" -> [{ quantity: 4, name: 'Metal Parts' }, ...] */
function parseEntries(text: string): Entry[] {
  if (!text) return []
  return text.split('; ').map((part) => {
    const m = part.match(/^(\d+)× (.+)$/)
    if (!m) throw new Error(`Bad list entry in loot.csv: "${part}"`)
    return { quantity: Number(m[1]), name: m[2] }
  })
}

const intOrNull = (text: string) => (text === '' ? null : Number(text))

/** Thumbnail saved in public/thumbs/ by `npm run download:thumbs`. */
const thumbnail = (imageUrl: string) =>
  `${import.meta.env.BASE_URL}${THUMB_DIR}/${thumbFileName(imageUrl)}`

function load(): LootItem[] {
  const rows = parseCsv(lootCsv)
  const priceByName = new Map(rows.map((r) => [r.name, intOrNull(r.sell_price)]))

  return rows.map((r) => {
    const sellPrice = intOrNull(r.sell_price)
    const recyclesTo = parseEntries(r.recycles_to)

    let recycleValue: number | null = null
    if (recyclesTo.length > 0) {
      const prices = recyclesTo.map((e) => priceByName.get(e.name))
      if (prices.every((p) => p != null)) {
        recycleValue = recyclesTo.reduce((sum, e, i) => sum + e.quantity * prices[i]!, 0)
      }
    }

    return {
      name: r.name,
      wikiUrl: r.wiki_url,
      imageUrl: r.image_url,
      thumbUrl: thumbnail(r.image_url),
      rarity: r.rarity,
      rarityRank: intOrNull(r.rarity_rank),
      category: r.category,
      sellPrice,
      stackSize: intOrNull(r.stack_size),
      recyclable: r.recyclable === 'true',
      recyclesTo,
      recycleValue,
      recycleRatio: recycleValue != null && sellPrice ? recycleValue / sellPrice : null,
      usesWorkshop: parseEntries(r.uses_workshop),
      usesQuests: parseEntries(r.uses_quests),
      usesProjects: parseEntries(r.uses_projects),
    }
  })
}

export const lootItems: LootItem[] = load()
