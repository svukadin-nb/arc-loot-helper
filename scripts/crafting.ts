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
 * so this reads the pages' wikitext (see wikitext.ts) instead of scraping
 * every rendered page.
 */
import { stripComments, templateParams, templates } from './wikitext.ts'

export interface Entry {
  name: string
  quantity: number
}

export interface Recipe {
  ingredients: Entry[]
  /** How many items one craft makes. */
  quantity: number
}

/** Text of the "Required Materials to Craft" section, or null if the page has none. */
function craftSection(wikitext: string): string | null {
  const text = stripComments(wikitext) // commented-out templates don't count
  const heading = text.match(/^==\s*Required Materials to Craft\s*==\s*$/im)
  if (!heading) return null
  const start = heading.index! + heading[0].length
  const next = text.slice(start).search(/^==[^=]/m) // next level-2 heading
  return next < 0 ? text.slice(start) : text.slice(start, start + next)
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
