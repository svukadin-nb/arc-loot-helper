/**
 * Reading item pages' wikitext (the source the wiki renders pages from)
 * through the MediaWiki API, 50 pages per request, and pulling template
 * parameters out of it. Used for crafting recipes (crafting.ts) and the item
 * infobox (infobox.ts).
 */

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

/** Wikitext without <!-- comments -->: commented-out content isn't shown on the page. */
export const stripComments = (wikitext: string) => wikitext.replace(/<!--[\s\S]*?-->/g, '')

/**
 * The body of every template whose name matches namePattern (a regex
 * source, matched case-insensitively), handling nested {{ }}.
 */
export function templates(text: string, namePattern: string): string[] {
  const bodies: string[] = []
  const open = new RegExp(`\\{\\{\\s*(?:${namePattern})\\s*(?=[|}])`, 'gi')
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
    if (depth > 0) throw new Error(`Unclosed {{${m[0].slice(2).trim()}}} template`)
    bodies.push(text.slice(bodyStart, i - 2))
    open.lastIndex = i
  }
  return bodies
}

/**
 * "| key = value | key2 = value2" -> { key: 'value', key2: 'value2' } (keys
 * lowercased). A "|" inside [[link|text]] or a nested {{template|...}} belongs
 * to that, not to the outer template.
 */
export function templateParams(body: string): Record<string, string> {
  const parts: string[] = []
  let depth = 0
  let current = ''
  for (let i = 0; i < body.length; i++) {
    const two = body.slice(i, i + 2)
    if (two === '[[' || two === '{{') {
      depth++
      current += two
      i++
    } else if ((two === ']]' || two === '}}') && depth > 0) {
      depth--
      current += two
      i++
    } else if (body[i] === '|' && depth === 0) {
      parts.push(current)
      current = ''
    } else {
      current += body[i]
    }
  }
  parts.push(current)

  const params: Record<string, string> = {}
  for (const part of parts.slice(1)) {
    const eq = part.indexOf('=')
    if (eq < 0) continue
    params[part.slice(0, eq).trim().toLowerCase()] = part.slice(eq + 1).trim()
  }
  return params
}
