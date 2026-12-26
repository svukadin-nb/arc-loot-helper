/**
 * Values from the infobox at the top of an item's wiki page, e.g.
 *
 *   {{Infobox item
 *   | weight    = 0.2
 *   | stacksize = 5
 *   ...
 *   }}
 *
 * Item types use different infoboxes ("Infobox item", "Infobox_blueprint",
 * "Infobox mod", ...); all of them have these fields.
 */
import { stripComments, templateParams, templates } from './wikitext.ts'

export interface ItemInfo {
  /** As the wiki states it, e.g. "0.2"; null if the page gives none. */
  weight: string | null
  stackSize: number | null
}

export function parseInfobox(wikitext: string): ItemInfo {
  const [body] = templates(stripComments(wikitext), 'Infobox[ _][^|}\\n]*')
  if (body === undefined) throw new Error('No infobox on the page')
  const params = templateParams(body)

  const weight = params.weight ?? ''
  if (weight !== '' && !/^\d+(\.\d+)?$/.test(weight)) {
    throw new Error(`Can't read weight "${weight}"`)
  }
  const stack = params.stacksize ?? ''
  if (stack !== '' && !/^\d+$/.test(stack)) throw new Error(`Can't read stack size "${stack}"`)

  return {
    weight: weight === '' ? null : weight,
    stackSize: stack === '' ? null : Number(stack),
  }
}
