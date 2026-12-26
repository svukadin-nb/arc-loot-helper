import lootCsv from '../../data/loot.csv?raw'
import lootMetaJson from '../../data/loot.meta.json'
import { parseCsv } from '../lib/csv.ts'
import { THUMB_DIR, thumbFileName } from '../lib/thumbs.ts'

export interface Entry {
  name: string
  quantity: number
}

export interface Recipe {
  ingredients: Entry[]
  /** How many items one craft makes. */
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
  /** Weight as a number, for sorting; null if the wiki gives none. */
  weight: number | null
  /** Weight as the wiki writes it, e.g. "0.2" or "1.0". */
  weightText: string
  recyclable: boolean
  recyclesTo: Entry[]
  /** Sum of each recycling output's quantity × its sell price. */
  recycleValue: number | null
  /** Crafting recipes; more than one when the wiki lists alternatives. Empty if not craftable. */
  craftedFrom: Recipe[]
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

/**
 * crafted_from "1× Durable Cloth; 1× Great Mullein | 14× Fabric; 1× Great Mullein"
 * with crafted_qty "1 | 1" -> one Recipe per alternative.
 */
function parseRecipes(craftedFrom: string, craftedQty: string): Recipe[] {
  if (!craftedFrom) return []
  const ingredients = craftedFrom.split(' | ')
  const quantities = craftedQty.split(' | ')
  if (quantities.length !== ingredients.length) {
    throw new Error(`crafted_qty "${craftedQty}" doesn't match crafted_from "${craftedFrom}"`)
  }
  return ingredients.map((text, i) => ({
    ingredients: parseEntries(text),
    quantity: Number(quantities[i]),
  }))
}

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
      weight: r.weight === '' ? null : Number(r.weight),
      weightText: r.weight,
      recyclable: r.recyclable === 'true',
      recyclesTo,
      recycleValue,
      craftedFrom: parseRecipes(r.crafted_from, r.crafted_qty),
      usesWorkshop: parseEntries(r.uses_workshop),
      usesQuests: parseEntries(r.uses_quests),
      usesProjects: parseEntries(r.uses_projects),
    }
  })
}

export const lootItems: LootItem[] = load()

const thumbByName = new Map(lootItems.map((i) => [i.name, i.thumbUrl]))

/**
 * Thumbnail of the item with this name, e.g. for an ingredient or recycling
 * output. Undefined for things that aren't items (e.g. Research Points).
 */
export const thumbForName = (name: string) => thumbByName.get(name)

/** When and from where data/loot.csv was pulled (written by scripts/extract-loot.ts). */
export interface LootMeta {
  /** The wiki page the data comes from. */
  source: string
  pulledAt: Date
  /** The wiki page revision the data was taken from, if known. */
  revisionId: number | null
  /** Link to exactly that revision of the page, if known. */
  revisionUrl: string | null
}

export const lootMeta: LootMeta = {
  source: lootMetaJson.source,
  pulledAt: new Date(lootMetaJson.pulledAt),
  revisionId: lootMetaJson.revisionId,
  revisionUrl:
    lootMetaJson.revisionId == null
      ? null
      : `${new URL(lootMetaJson.source).origin}/w/index.php?oldid=${lootMetaJson.revisionId}`,
}
