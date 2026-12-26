/**
 * The table's filters and sort order, saved in localStorage so they survive
 * page reloads and coming back to the page later.
 *
 * Saved values are checked against the current data when loaded: after a
 * data update a saved material, category or item may no longer exist, and
 * such a value is dropped rather than leaving the table empty.
 */

export interface SavedFilters {
  search: string
  /** true when the search is an item picked from the list (exact match). */
  searchExact: boolean
  category: string
  rarity: string
  material: string
  ingredient: string
  recyclableOnly: boolean
  sort: { key: string; dir: 'asc' | 'desc' }
}

export const DEFAULT_FILTERS: SavedFilters = {
  search: '',
  searchExact: false,
  category: '',
  rarity: '',
  material: '',
  ingredient: '',
  recyclableOnly: true,
  sort: { key: 'name', dir: 'asc' },
}

const STORAGE_KEY = 'arc-loot-helper:filters'

/** The values each filter can currently take. */
export interface FilterChoices {
  itemNames: string[]
  categories: string[]
  rarities: string[]
  materials: string[]
  ingredients: string[]
  sortKeys: string[]
}

export function loadFilters(choices: FilterChoices): SavedFilters {
  let saved: Partial<Record<keyof SavedFilters, unknown>> = {}
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    if (parsed && typeof parsed === 'object') saved = parsed
  } catch {
    // Unreadable or blocked storage: start from the defaults.
  }

  /** The saved value if it's one of the current choices, else the default ("any"). */
  const oneOf = (value: unknown, allowed: string[], fallback: string) =>
    typeof value === 'string' && allowed.includes(value) ? value : fallback

  const exact = saved.searchExact === true
  let search = typeof saved.search === 'string' ? saved.search : ''
  // A picked item must still exist; typed text is kept as it is.
  if (exact && !choices.itemNames.includes(search)) search = ''

  const sort = saved.sort as Partial<SavedFilters['sort']> | undefined
  const sortKey = oneOf(sort?.key, choices.sortKeys, DEFAULT_FILTERS.sort.key)

  return {
    search,
    searchExact: exact && search !== '',
    category: oneOf(saved.category, choices.categories, ''),
    rarity: oneOf(saved.rarity, choices.rarities, ''),
    material: oneOf(saved.material, choices.materials, ''),
    ingredient: oneOf(saved.ingredient, choices.ingredients, ''),
    recyclableOnly:
      typeof saved.recyclableOnly === 'boolean' ? saved.recyclableOnly : DEFAULT_FILTERS.recyclableOnly,
    sort:
      sortKey === sort?.key && (sort.dir === 'asc' || sort.dir === 'desc')
        ? { key: sortKey, dir: sort.dir }
        : DEFAULT_FILTERS.sort,
  }
}

export function saveFilters(filters: SavedFilters) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filters))
  } catch {
    // Storage can be unavailable (e.g. blocked); filters then last for this visit only.
  }
}
