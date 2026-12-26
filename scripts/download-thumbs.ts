/**
 * Downloads the 75px thumbnail of every item in data/loot.csv from the
 * ARC Raiders wiki into public/thumbs/, so the app doesn't load images
 * from the wiki at runtime.
 *
 * Usage:
 *   npm run download:thumbs             # fetch only thumbnails not yet saved
 *   npm run download:thumbs -- --force  # re-download all of them
 *   npm run download:thumbs -- --prune  # also delete thumbnails no item uses
 */
import { existsSync } from 'node:fs'
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { parseCsv } from '../src/lib/csv.ts'
import { THUMB_DIR, thumbFileName, wikiThumbUrl } from '../src/lib/thumbs.ts'

const CSV_PATH = 'data/loot.csv'
const OUT_DIR = join('public', THUMB_DIR)
// The wiki rate-limits bursts (HTTP 429), so fetch one at a time with a pause.
const DELAY_MS = 300
const MAX_RETRIES = 5

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function download(url: string, dest: string): Promise<void> {
  let res: Response
  for (let attempt = 0; ; attempt++) {
    res = await fetch(url, { headers: { 'User-Agent': 'arc-loot-helper-thumbs/0.1' } })
    if (res.status !== 429 || attempt === MAX_RETRIES) break
    // Wait as long as the server asks, or back off 5s, 10s, 20s, ...
    const retryAfter = Number(res.headers.get('retry-after'))
    const wait = retryAfter > 0 ? retryAfter * 1000 : 5000 * 2 ** attempt
    console.log(`  rate limited, waiting ${Math.round(wait / 1000)}s`)
    await sleep(wait)
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const type = res.headers.get('content-type') ?? ''
  if (!type.startsWith('image/')) throw new Error(`not an image (${type})`)
  await writeFile(dest, new Uint8Array(await res.arrayBuffer()))
}

async function main() {
  const { values } = parseArgs({
    options: {
      force: { type: 'boolean', default: false },
      prune: { type: 'boolean', default: false },
    },
  })

  const rows = parseCsv(await readFile(CSV_PATH, 'utf8'))
  // Several items share one image (e.g. every Blueprint), so dedupe by file.
  const files = new Map<string, string>()
  for (const { name, image_url } of rows) {
    if (!image_url) {
      console.warn(`No image for ${name}`)
      continue
    }
    const file = thumbFileName(image_url)
    const url = wikiThumbUrl(image_url)
    const existing = files.get(file)
    if (existing && existing !== url) {
      throw new Error(`Two different images map to ${file}:\n  ${existing}\n  ${url}`)
    }
    files.set(file, url)
  }

  await mkdir(OUT_DIR, { recursive: true })
  const todo = [...files].filter(([file]) => values.force || !existsSync(join(OUT_DIR, file)))

  const failed: string[] = []
  for (const [i, [file, url]] of todo.entries()) {
    try {
      await download(url, join(OUT_DIR, file))
    } catch (err) {
      failed.push(`${file}: ${err instanceof Error ? err.message : err} (${url})`)
    }
    if ((i + 1) % 50 === 0) console.log(`  ${i + 1}/${todo.length}`)
    await sleep(DELAY_MS)
  }

  let pruned = 0
  if (values.prune) {
    for (const file of await readdir(OUT_DIR)) {
      if (!files.has(file)) {
        await rm(join(OUT_DIR, file))
        pruned++
      }
    }
  }

  console.log(
    `${files.size} thumbnails for ${rows.length} items: ` +
      `${todo.length - failed.length} downloaded, ${files.size - todo.length} already present` +
      (values.prune ? `, ${pruned} unused removed` : '') +
      `, ${failed.length} failed`,
  )
  if (failed.length > 0) {
    console.error(`Failed:\n  ${failed.join('\n  ')}`)
    process.exit(1)
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
