/**
 * Extracts the loot table from the ARC Raiders wiki into a CSV file.
 *
 * Usage:
 *   npm run extract:loot                      # fetch the live wiki page
 *   npm run extract:loot -- --html page.html  # parse a saved copy instead
 *   npm run extract:loot -- --out other.csv   # write somewhere else
 *
 * List-valued columns use "; " between entries and "N× Name" for each entry,
 * e.g. recycles_to = "4× Metal Parts; 6× Wires".
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'
import * as cheerio from 'cheerio'
import type { Cheerio } from 'cheerio'
import type { AnyNode } from 'domhandler'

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

interface Entry {
  name: string
  quantity: number
}

interface LootItem {
  name: string
  wikiUrl: string
  imageUrl: string
  rarity: string
  rarityRank: number | null
  category: string
  sellPrice: number | null
  stackSize: number | null
  recyclable: boolean
  recyclesTo: Entry[]
  uses: Record<UseGroup, Entry[]>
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
  'recyclable',
  'recycles_to',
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
      recyclable,
      recyclesTo: recyclable ? parseRecycles($, cell(3)) : [],
      uses: parseUses($, cell(7)),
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
    item.recyclable,
    formatEntries(item.recyclesTo),
    formatEntries(item.uses.Workshop),
    formatEntries(item.uses.Quests),
    formatEntries(item.uses.Projects),
  ])
  return [CSV_COLUMNS, ...rows].map((r) => r.map(csvField).join(',')).join('\n') + '\n'
}

async function loadHtml(htmlPath: string | undefined): Promise<string> {
  if (htmlPath) return readFile(htmlPath, 'utf8')
  const res = await fetch(PAGE_URL, {
    headers: { 'User-Agent': 'arc-loot-helper-extractor/0.1' },
  })
  if (!res.ok) throw new Error(`GET ${PAGE_URL} -> HTTP ${res.status}`)
  return res.text()
}

async function main() {
  const { values } = parseArgs({
    options: {
      html: { type: 'string' },
      out: { type: 'string', default: DEFAULT_OUT },
    },
  })
  const out = values.out ?? DEFAULT_OUT

  const items = parseLootTable(await loadHtml(values.html))
  await mkdir(dirname(out), { recursive: true })
  await writeFile(out, toCsv(items), 'utf8')

  const recyclable = items.filter((i) => i.recyclable).length
  console.log(
    `Wrote ${items.length} items (${recyclable} recyclable) to ${out} from ${values.html ?? PAGE_URL}`,
  )
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
