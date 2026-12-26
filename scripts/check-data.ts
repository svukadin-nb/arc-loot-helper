/**
 * Checks that the pulled loot data is complete and usable before it is
 * committed: run after `npm run extract:loot` and `npm run download:thumbs`.
 *
 * Usage:
 *   npm run check:data
 *   npm run check:data -- --baseline old-loot.csv   # also compare with the previous data
 *
 * With --baseline, the check fails if the number of items, recyclable items or
 * craftable items drops by more than 10%, which would mean the wiki pull lost
 * data without the extractor noticing (e.g. a page that loaded only partly).
 */
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { parseCsv } from '../src/lib/csv.ts'
import { THUMB_DIR, thumbFileName } from '../src/lib/thumbs.ts'

const CSV_PATH = 'data/loot.csv'
const META_PATH = 'data/loot.meta.json'
const MAX_DROP = 0.1

const COLUMNS = [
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
]

type Row = Record<string, string>

const ENTRY = /^\d+× .+$/
const entries = (text: string) => (text ? text.split('; ') : [])
const entryName = (entry: string) => entry.slice(entry.indexOf('× ') + 2)

function counts(rows: Row[]) {
  return {
    items: rows.length,
    // Data from before weights were pulled has no weight column: counts as 0.
    withWeight: rows.filter((r) => (r.weight ?? '') !== '').length,
    recyclable: rows.filter((r) => r.recyclable === 'true').length,
    // Data from before recipes were pulled has no crafted_from column: counts as 0.
    craftable: rows.filter((r) => (r.crafted_from ?? '') !== '').length,
  }
}

async function main() {
  const { values } = parseArgs({ options: { baseline: { type: 'string' } } })
  const problems: string[] = []
  const problem = (message: string) => problems.push(message)

  const rows = parseCsv(await readFile(CSV_PATH, 'utf8'))
  const names = new Set(rows.map((r) => r.name))

  const header = Object.keys(rows[0] ?? {})
  if (header.join(',') !== COLUMNS.join(',')) {
    problem(`Columns changed: ${header.join(', ')}`)
  }
  if (names.size !== rows.length) problem('Duplicate item names')

  // Whole-dataset checks first, so a long list of per-item problems can't hide them.
  const meta = JSON.parse(await readFile(META_PATH, 'utf8'))
  if (meta.items !== rows.length) problem(`${META_PATH} says ${meta.items} items, CSV has ${rows.length}`)
  if (Number.isNaN(Date.parse(meta.pulledAt))) problem(`${META_PATH} has no valid pulledAt`)

  const now = counts(rows)
  let comparison = ''
  if (values.baseline) {
    const before = counts(parseCsv(await readFile(values.baseline, 'utf8')))
    for (const key of Object.keys(now) as (keyof typeof now)[]) {
      if (now[key] < before[key] * (1 - MAX_DROP)) {
        problem(`${key} dropped from ${before[key]} to ${now[key]} (more than ${MAX_DROP * 100}%)`)
      }
    }
    comparison =
      ` (before: ${before.items} items, ${before.recyclable} recyclable, ` +
      `${before.craftable} craftable, ${before.withWeight} with weight)`
  }

  for (const r of rows) {
    const at = (field: string) => `${r.name}: ${field}`
    if (!r.name) problem('Item without a name')
    if (!r.wiki_url.startsWith('https://')) problem(at('bad wiki_url'))
    if (!r.image_url) problem(at('no image_url'))
    else if (!existsSync(join('public', THUMB_DIR, thumbFileName(r.image_url)))) {
      problem(at('thumbnail missing (run npm run download:thumbs)'))
    }
    if (r.weight !== '' && !/^\d+(\.\d+)?$/.test(r.weight)) problem(at(`bad weight "${r.weight}"`))
    if (r.recyclable !== 'true' && r.recyclable !== 'false') problem(at('bad recyclable'))
    if (r.recyclable === 'true' && !r.recycles_to) problem(at('recyclable but no outputs'))

    for (const field of ['recycles_to', 'uses_workshop', 'uses_quests', 'uses_projects']) {
      for (const e of entries(r[field])) if (!ENTRY.test(e)) problem(at(`bad ${field} "${e}"`))
    }
    // Recycle value is computed from the outputs' prices, so every output must be an item.
    for (const e of entries(r.recycles_to)) {
      if (!names.has(entryName(e))) problem(at(`recycles into unknown item "${entryName(e)}"`))
    }

    const recipes = r.crafted_from ? r.crafted_from.split(' | ') : []
    const qtys = r.crafted_qty ? r.crafted_qty.split(' | ') : []
    if (recipes.length !== qtys.length) problem(at('crafted_from and crafted_qty disagree'))
    for (const recipe of recipes) {
      for (const e of entries(recipe)) if (!ENTRY.test(e)) problem(at(`bad crafted_from "${e}"`))
    }
    for (const q of qtys) if (!/^[1-9]\d*$/.test(q)) problem(at(`bad crafted_qty "${q}"`))
  }

  console.log(
    `${now.items} items, ${now.recyclable} recyclable, ${now.craftable} craftable, ` +
      `${now.withWeight} with weight${comparison}; ` +
      `pulled ${meta.pulledAt} from wiki revision ${meta.revisionId ?? 'unknown'}`,
  )
  if (problems.length > 0) {
    const shown = problems.slice(0, 50)
    console.error(`Data check failed (${problems.length} problems):\n  ${shown.join('\n  ')}`)
    process.exit(1)
  }
  console.log('Data check passed')
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
