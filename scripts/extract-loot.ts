/**
 * Extracts the loot table from the ARC Raiders wiki into a CSV file, adding
 * each item's crafting recipe (crafting.ts) and weight (infobox.ts) from its
 * own wiki page.
 *
 * Usage:
 *   npm run extract:loot                      # fetch the live wiki page
 *   npm run extract:loot -- --html page.html  # parse a saved copy of the Loot page
 *                                             # (item pages still come from the live wiki)
 *   npm run extract:loot -- --out other.csv   # write somewhere else
 *
 * Also writes data/loot.meta.json, which records when and from which wiki
 * revision the data was pulled; the app shows this as the last update date.
 *
 * List-valued columns use "; " between entries and "N× Name" for each entry,
 * e.g. recycles_to = "4× Metal Parts; 6× Wires". An item with alternative
 * recipes lists them separated by " | " in crafted_from, with the matching
 * output quantities in crafted_qty.
 */
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'
import * as cheerio from 'cheerio'
import type { Cheerio } from 'cheerio'
import type { AnyNode } from 'domhandler'
import { parseRecipes, type Entry, type Recipe } from './crafting.ts'
import { parseInfobox } from './infobox.ts'
import { fetchWikitext } from './wikitext.ts'

const WIKI_ORIGIN = 'https://arcraiders.wiki'
const PAGE_URL = `${WIKI_ORIGIN}/wiki/Loot`
const DEFAULT_OUT = 'data/loot.csv'

const EXPECTED_HEADERS = [
  'Image',
  'Item',
  'Rarity',
  'Recycles To',
  'Sell Price',
  'Stack Size',
  'Category',
  'Uses',
]

const USE_GROUPS = ['Workshop', 'Quests', 'Projects'] as const
type UseGroup = (typeof USE_GROUPS)[number]

interface LootItem {
  name: string
  wikiUrl: string
  imageUrl: string
  rarity: string
  rarityRank: number | null
  category: string
  sellPrice: number | null
  stackSize: number | null
  /** As the wiki states it, e.g. "0.2". */
  weight: string | null
  recyclable: boolean
  recyclesTo: Entry[]
  uses: Record<UseGroup, Entry[]>
  craftedFrom: Recipe[]
}

const CSV_COLUMNS = [
  'name',
  'wiki_url',
  'image_url',
  'rarity',
  'rarity_rank',
  'category',
  'sell_price',
  'stack_size',
  'weight',
  'recyclable',
  'recycles_to',
  'crafted_from',
  'crafted_qty',
  'uses_workshop',
  'uses_quests',
  'uses_projects',
] as const

const clean = (s: string) => s.replace(/\s+/g, ' ').trim()

const absolute = (href: string | undefined) =>
  href ? new URL(href, WIKI_ORIGIN).href : ''

/** "7,000" -> 7000; "", "N/A" -> null */
function parseIntOrNull(text: string): number | null {
  const digits = text.replace(/,/g, '').trim()
  return /^\d+$/.test(digits) ? Number(digits) : null
}

/** Recycles To cell: each link is preceded by a "N× " text node. */
function parseRecycles($: cheerio.CheerioAPI, td: Cheerio<AnyNode>): Entry[] {
  return td
    .find('a')
    .toArray()
    .map((a) => {
      const prev = a.prev
      const prevText = prev && prev.type === 'text' ? prev.data : ''
      const qty = prevText.match(/(\d+)\s*×\s*$/)
      if (!qty) {
        throw new Error(`No quantity before "${$(a).text()}" in Recycles To`)
      }
      return { name: clean($(a).text()), quantity: Number(qty[1]) }
    })
}

/** Uses cell: <b>Group</b><div><a>Target</a> (N×) ...</div>, repeated. */
function parseUses(
  $: cheerio.CheerioAPI,
  td: Cheerio<AnyNode>,
): Record<UseGroup, Entry[]> {
  const uses: Record<UseGroup, Entry[]> = { Workshop: [], Quests: [], Projects: [] }
  td.find('b').each((_, b) => {
    const group = clean($(b).text())
    if (!USE_GROUPS.includes(group as UseGroup)) {
      throw new Error(`Unknown Uses group "${group}"`)
    }
    $(b)
      .next('div')
      .find('a')
      .each((_, a) => {
        const next = a.next
        const nextText = next && next.type === 'text' ? next.data : ''
        const qty = nextText.match(/^\s*\((\d+)\s*×\)/)
        if (!qty) {
          throw new Error(`No quantity after "${$(a).text()}" in Uses`)
        }
        uses[group as UseGroup].push({
          name: clean($(a).text()),
          quantity: Number(qty[1]),
        })
      })
  })
  return uses
}

function parseLootTable(html: string): LootItem[] {
  const $ = cheerio.load(html)
  const tables = $('table.wikitable.sortable')
  if (tables.length !== 1) {
    throw new Error(`Expected 1 loot table, found ${tables.length}`)
  }
  const table = tables.first()

  const headers = table
    .find('tr')
    .first()
    .find('th')
    .toArray()
    .map((th) => clean($(th).text()))
  if (headers.join('|') !== EXPECTED_HEADERS.join('|')) {
    throw new Error(
      `Table headers changed.\n  expected: ${EXPECTED_HEADERS.join(', ')}\n  found:    ${headers.join(', ')}`,
    )
  }

  const items: LootItem[] = []
  table.find('tr').each((rowIndex, tr) => {
    const tds = $(tr).children('td')
    if (tds.length === 0) return // header row
    if (tds.length !== EXPECTED_HEADERS.length) {
      throw new Error(`Row ${rowIndex} has ${tds.length} cells`)
    }
    const cell = (i: number) => tds.eq(i)

    const nameLink = cell(1).find('a').first()
    const name = clean(nameLink.text())
    if (!name) throw new Error(`Row ${rowIndex} has no item name`)

    const rarityRank = cell(2).attr('data-sort-value')
    const recyclesText = clean(cell(3).text())
    const recyclable = recyclesText !== 'Cannot be recycled'
    // The price cell also holds a <style> tag, so read only the price span.
    const priceText = clean(cell(4).find('.template-price').text() || cell(4).text())

    items.push({
      name,
      wikiUrl: absolute(nameLink.attr('href')),
      imageUrl: absolute(cell(0).find('a.mw-file-source').attr('href')),
      rarity: clean(cell(2).text()),
      // The wiki sorts unranked rarities (blank, "Amplified") as 0.
      rarityRank: rarityRank && rarityRank !== '0' ? Number(rarityRank) : null,
      category: clean(cell(6).text()),
      sellPrice: parseIntOrNull(priceText),
      stackSize: parseIntOrNull(clean(cell(5).text())),
      weight: null, // filled in from the item's own page
      recyclable,
      recyclesTo: recyclable ? parseRecycles($, cell(3)) : [],
      uses: parseUses($, cell(7)),
      craftedFrom: [], // filled in from the item's own page
    })
  })
  return items
}

const formatEntries = (entries: Entry[]) =>
  entries.map((e) => `${e.quantity}× ${e.name}`).join('; ')

function csvField(value: string | number | boolean | null): string {
  const s = value === null ? '' : String(value)
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function toCsv(items: LootItem[]): string {
  const rows = items.map((item) => [
    item.name,
    item.wikiUrl,
    item.imageUrl,
    item.rarity,
    item.rarityRank,
    item.category,
    item.sellPrice,
    item.stackSize,
    item.weight,
    item.recyclable,
    formatEntries(item.recyclesTo),
    item.craftedFrom.map((r) => formatEntries(r.ingredients)).join(' | '),
    item.craftedFrom.map((r) => r.quantity).join(' | '),
    formatEntries(item.uses.Workshop),
    formatEntries(item.uses.Quests),
    formatEntries(item.uses.Projects),
  ])
  return [CSV_COLUMNS, ...rows].map((r) => r.map(csvField).join(',')).join('\n') + '\n'
}

/** The page HTML, and when it was fetched (for a saved copy, when that file was saved). */
async function loadHtml(htmlPath: string | undefined): Promise<{ html: string; pulledAt: Date }> {
  if (htmlPath) {
    return { html: await readFile(htmlPath, 'utf8'), pulledAt: (await stat(htmlPath)).mtime }
  }
  const res = await fetch(PAGE_URL, {
    headers: { 'User-Agent': 'arc-loot-helper-extractor/0.1' },
  })
  if (!res.ok) throw new Error(`GET ${PAGE_URL} -> HTTP ${res.status}`)
  return { html: await res.text(), pulledAt: new Date() }
}

/** MediaWiki's id of the page revision the HTML shows, or null if not found. */
function revisionId(html: string): number | null {
  const m = html.match(/"wgRevisionId":(\d+)/)
  return m ? Number(m[1]) : null
}

async function main() {
  const { values } = parseArgs({
    options: {
      html: { type: 'string' },
      out: { type: 'string', default: DEFAULT_OUT },
    },
  })
  const out = values.out ?? DEFAULT_OUT

  const { html, pulledAt } = await loadHtml(values.html)
  const items = parseLootTable(html)

  // Page title from the item's link, e.g. /wiki/Adrenaline_Shot -> "Adrenaline Shot".
  const title = (item: LootItem) =>
    decodeURIComponent(new URL(item.wikiUrl).pathname.replace(/^\/wiki\//, '')).replace(/_/g, ' ')
  console.log(`Reading recipes and weights from ${items.length} item pages…`)
  const pages = await fetchWikitext(items.map(title))
  for (const item of items) {
    const page = pages.get(title(item))!
    const warn = (warning: string) => console.warn(`  ${item.name}: ${warning}`)
    try {
      item.craftedFrom = parseRecipes(page, warn)
      const info = parseInfobox(page)
      item.weight = info.weight
      if (info.stackSize != null && item.stackSize != null && info.stackSize !== item.stackSize) {
        warn(`stack size is ${item.stackSize} in the loot table but ${info.stackSize} on its page`)
      }
    } catch (err) {
      throw new Error(`${item.name}: ${err instanceof Error ? err.message : err}`)
    }
  }

  await mkdir(dirname(out), { recursive: true })
  await writeFile(out, toCsv(items), 'utf8')

  const metaOut = out.replace(/\.csv$/, '') + '.meta.json'
  const meta = {
    source: PAGE_URL,
    pulledAt: pulledAt.toISOString(),
    revisionId: revisionId(html),
    items: items.length,
  }
  await writeFile(metaOut, JSON.stringify(meta, null, 2) + '\n', 'utf8')

  const recyclable = items.filter((i) => i.recyclable).length
  const craftable = items.filter((i) => i.craftedFrom.length > 0).length
  console.log(
    `Wrote ${items.length} items (${recyclable} recyclable, ${craftable} craftable) to ${out} and ${metaOut} ` +
      `from ${values.html ?? PAGE_URL} (revision ${meta.revisionId ?? 'unknown'})`,
  )
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
