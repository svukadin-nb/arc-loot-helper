/**
 * Item thumbnails. Shared by the app and scripts/download-thumbs.ts so both
 * agree on where each item's thumbnail lives.
 */

export const THUMB_DIR = 'thumbs'
const THUMB_SIZE = 75

/**
 * Local file name for an item image, e.g.
 * https://arcraiders.wiki/w/images/7/71/Leviathan%27s_Crown_Ship_Model.png
 *   -> Leviathan_s_Crown_Ship_Model.webp
 */
export function thumbFileName(imageUrl: string): string {
  const file = decodeURIComponent(imageUrl.slice(imageUrl.lastIndexOf('/') + 1))
  const base = file.replace(/\.[^.]+$/, '')
  return `${base.replace(/[^A-Za-z0-9._-]/g, '_')}.webp`
}

/**
 * Thumbnail the wiki already serves for an image, e.g.
 * /w/images/5/50/X.png -> /w/images/thumb/5/50/X.png/75px-X.png.webp
 */
export function wikiThumbUrl(imageUrl: string): string {
  const m = imageUrl.match(/^(.*\/w\/images)\/(.+\/([^/]+))$/)
  if (!m) throw new Error(`Not a wiki image URL: ${imageUrl}`)
  return `${m[1]}/thumb/${m[2]}/${THUMB_SIZE}px-${m[3]}.webp`
}
