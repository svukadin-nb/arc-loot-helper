/**
 * Crafting recipes from the "Required Materials to Craft" section of each
 * item's wiki page.
 *
 * That section is built from {{Crafting}} templates, e.g.
 *
 *   == Required Materials to Craft ==
 *   {{Crafting
 *    | ingredients = 3 Chemicals + 3 Plastic Parts
 *    | qty = 25          (optional: how many one craft makes)
 *    | station = Medical Lab 1
 *   }}
 *
 * so this reads the pages' wikitext through the MediaWiki API (50 pages per
 * request) instead of downloading and scraping every rendered page.
 */

export interface Entry {
  name: string
  quantity: number
}

export interface Recipe {
  ingredients: Entry[]
  /** How many items one craft makes. */
  quantity: number
}

const API_URL = 'https://arcraiders.wiki/w/api.php'
const USER_AGENT = 'arc-loot-helper-extractor/0.1'
const BATCH_SIZE = 50 // the API's limit on titles per query
const DELAY_MS = 1000

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

interface ApiResponse {
  query?: {
    normalized?: { from: string; to: string }[]
    redirects?: { from: string; to: string }[]
    pages: {
      title: string
      missing?: boolean
      revisions?: { slots: { main: { content: string } } }[]
    }[]
  }
  error?: { info: string }
}

/** Wikitext of each page, keyed by the title asked for (following redirects). */
export async function fetchWikitext(titles: string[]): Promise<Map<string, string>> {
  const result = new Map<string, string>()
  for (let i = 0; i < titles.length; i += BATCH_SIZE) {
    const batch = titles.slice(i, i + BATCH_SIZE)
    const params = new URLSearchParams({
      action: 'query',
      prop: 'revisions',
      rvprop: 'content',
      rvslots: 'main',
      redirects: '1',
      format: 'json',
      formatversion: '2',
      titles: batch.join('|'),
    })
    const res = await fetch(`${API_URL}?${params}`, { headers: { 'User-Agent': USER_AGENT } })
    if (!res.ok) throw new Error(`Wiki API -> HTTP ${res.status}`)
    const data = (await res.json()) as ApiResponse
    if (data.error || !data.query) throw new Error(`Wiki API error: ${data.error?.info}`)

    // The API answers under the final title: follow normalisation and redirects back.
    const resolve = new Map<string, string>()
    for (const { from, to } of data.query.normalized ?? []) resolve.set(from, to)
    for (const { from, to } of data.query.redirects ?? []) resolve.set(from, to)
    const finalTitle = (title: string) => {
      let t = title
      for (let hops = 0; resolve.has(t) && hops < 5; hops++) t = resolve.get(t)!
      return t
    }
    const content = new Map(
      data.query.pages
        .filter((p) => !p.missing && p.revisions)
        .map((p) => [p.title, p.revisions![0].slots.main.content]),
    )
    for (const title of batch) {
      const text = content.get(finalTitle(title))
      if (text === undefined) throw new Error(`Wiki page not found: ${title}`)
      result.set(title, text)
    }
    if (i + BATCH_SIZE < titles.length) await sleep(DELAY_MS)
  }
  return result
}

/** Text of the "Required Materials to Craft" section, or null if the page has none. */
function craftSection(wikitext: string): string | null {
  const text = wikitext.replace(/<!--[\s\S]*?-->/g, '') // commented-out templates don't count
  const heading = text.match(/^==\s*Required Materials to Craft\s*==\s*$/im)
  if (!heading) return null
  const start = heading.index! + heading[0].length
  const next = text.slice(start).search(/^==[^=]/m) // next level-2 heading
  return next < 0 ? text.slice(start) : text.slice(start, start + next)
}

/** The body of every {{name ...}} template in text, handling nested {{ }}. */
function templates(text: string, name: string): string[] {
  const bodies: string[] = []
  const open = new RegExp(`\\{\\{\\s*${name}\\s*(?=[|}])`, 'gi')
  for (let m = open.exec(text); m; m = open.exec(text)) {
    let depth = 1
    let i = m.index + m[0].length
    const bodyStart = i
    while (i < text.length && depth > 0) {
      if (text.startsWith('{{', i)) {
        depth++
        i += 2
      } else if (text.startsWith('}}', i)) {
        depth--
        i += 2
      } else {
        i++
      }
    }
    if (depth > 0) throw new Error(`Unclosed {{${name}}} template`)
    bodies.push(text.slice(bodyStart, i - 2))
    open.lastIndex = i
  }
  return bodies
}

/** "| key = value | key2 = value2" -> { key: 'value', key2: 'value2' } (keys lowercased). */
function templateParams(body: string): Record<string, string> {
  const params: Record<string, string> = {}
  for (const part of body.split('|').slice(1)) {
    const eq = part.indexOf('=')
    if (eq < 0) continue
    params[part.slice(0, eq).trim().toLowerCase()] = part.slice(eq + 1).trim()
  }
  return params
}

/**
 * "3 Chemicals + 3 Plastic Parts" -> entries. Placeholders for unknown
 * ingredients ("? ?") are dropped and reported through onUnknown.
 */
function parseIngredients(text: string, onUnknown: () => void): Entry[] {
  const entries: Entry[] = []
  for (const raw of text.split('+')) {
    const part = raw.replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1').trim() // [[A|B]] -> B
    if (!part) continue
    if (part.includes('?')) {
      onUnknown()
      continue
    }
    const m = part.match(/^(\d+)\s*×?\s+(.+)$/)
    if (!m) throw new Error(`Can't read ingredient "${part}" in "${text}"`)
    entries.push({ quantity: Number(m[1]), name: m[2].trim() })
  }
  return entries
}

/**
 * Recipes on an item's page. Recipes with the same ingredients and output
 * (the same craft at a different station) are listed once.
 */
export function parseRecipes(wikitext: string, onWarning: (message: string) => void): Recipe[] {
  const section = craftSection(wikitext)
  if (!section) return []

  const recipes: Recipe[] = []
  const seen = new Set<string>()
  for (const body of templates(section, 'Crafting')) {
    const params = templateParams(body)
    const ingredients = parseIngredients(params.ingredients ?? '', () =>
      onWarning(`unknown ingredient left out of "${params.ingredients}"`),
    )
    if (ingredients.length === 0) continue
    const qty = params.qty ? Number(params.qty) : 1
    if (!Number.isInteger(qty) || qty < 1) throw new Error(`Bad crafting qty "${params.qty}"`)

    const recipe = { ingredients, quantity: qty }
    const key = JSON.stringify(recipe)
    if (!seen.has(key)) {
      seen.add(key)
      recipes.push(recipe)
    }
  }
  return recipes
}
