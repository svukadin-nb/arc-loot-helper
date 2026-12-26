import { useEffect, useMemo, useState } from 'react'
import { lootItems, lootMeta, thumbForName, type LootItem } from './data/loot.ts'
import { LootTable, type Sort, type SortKey } from './components/LootTable.tsx'
import { SORT_OPTIONS } from './components/columns.ts'
import { SettingsBar } from './components/SettingsBar.tsx'
import { FieldSelect } from './components/Field.tsx'
import { Combobox } from './components/Combobox.tsx'
import { DEFAULT_FILTERS, loadFilters, saveFilters } from './lib/savedFilters.ts'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BookOpen,
  ChevronDown,
  Gem,
  Hammer,
  Recycle,
  RotateCcw,
  Search,
  Shapes,
  SlidersHorizontal,
} from 'lucide-react'
import './App.css'

const RARITIES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary']

const CATEGORIES = [...new Set(lootItems.map((i) => i.category))].sort()

const PULLED_DATE = lootMeta.pulledAt.toLocaleDateString('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})
const PULLED_DETAIL =
  `Pulled ${lootMeta.pulledAt.toLocaleString('en-GB')}` +
  (lootMeta.revisionId == null ? '' : ` from wiki revision ${lootMeta.revisionId}`)

const MATERIALS = [
  ...new Set(lootItems.flatMap((i) => i.recyclesTo.map((e) => e.name))),
].sort()

const INGREDIENTS = [
  ...new Set(
    lootItems.flatMap((i) => i.craftedFrom.flatMap((r) => r.ingredients.map((e) => e.name))),
  ),
].sort()

/** Numeric columns start descending (biggest first); text columns ascending. */
const DEFAULT_DIR: Record<SortKey, Sort['dir']> = {
  name: 'asc',
  rarity: 'desc',
  category: 'asc',
  sellPrice: 'desc',
  recycleValue: 'desc',
  stackSize: 'desc',
  weight: 'desc',
}

function sortValue(item: LootItem, key: SortKey): string | number | null {
  switch (key) {
    case 'name':
      return item.name
    case 'rarity':
      return item.rarityRank
    case 'category':
      return item.category
    case 'sellPrice':
      return item.sellPrice
    case 'recycleValue':
      return item.recycleValue
    case 'stackSize':
      return item.stackSize
    case 'weight':
      return item.weight
  }
}

function compare(a: LootItem, b: LootItem, sort: Sort): number {
  const va = sortValue(a, sort.key)
  const vb = sortValue(b, sort.key)
  // Missing values always go last, whichever way the column is sorted.
  if (va == null || vb == null) {
    if (va == null && vb == null) return a.name.localeCompare(b.name)
    return va == null ? 1 : -1
  }
  const diff =
    typeof va === 'number' && typeof vb === 'number'
      ? va - vb
      : String(va).localeCompare(String(vb))
  const directed = sort.dir === 'asc' ? diff : -diff
  return directed || a.name.localeCompare(b.name)
}

/** Filters and sort order saved on an earlier visit, checked against the current data. */
function loadSaved() {
  const saved = loadFilters({
    itemNames: lootItems.map((i) => i.name),
    categories: CATEGORIES,
    rarities: RARITIES,
    materials: MATERIALS,
    ingredients: INGREDIENTS,
    sortKeys: Object.keys(DEFAULT_DIR),
  })
  return { ...saved, sort: saved.sort as Sort } // the key was checked against the sort keys
}

function App() {
  const [saved] = useState(loadSaved)
  const [search, setSearch] = useState(saved.search)
  // true when an item was picked from the list: show exactly that item, not every name containing it.
  const [searchExact, setSearchExact] = useState(saved.searchExact)
  const [category, setCategory] = useState(saved.category)
  const [rarity, setRarity] = useState(saved.rarity)
  const [material, setMaterial] = useState(saved.material)
  const [ingredient, setIngredient] = useState(saved.ingredient)
  const [recyclableOnly, setRecyclableOnly] = useState(saved.recyclableOnly)
  const [sort, setSort] = useState<Sort>(saved.sort)
  // Narrow screens only: the filters other than search are folded away until opened.
  const [filtersOpen, setFiltersOpen] = useState(false)

  useEffect(() => {
    saveFilters({ search, searchExact, category, rarity, material, ingredient, recyclableOnly, sort })
  }, [search, searchExact, category, rarity, material, ingredient, recyclableOnly, sort])

  // Items passing every filter except the search; the search list offers these.
  const filtered = useMemo(
    () =>
      lootItems.filter((item) => {
        if (category && item.category !== category) return false
        if (rarity && item.rarity !== rarity) return false
        if (material && !item.recyclesTo.some((e) => e.name === material)) return false
        if (
          ingredient &&
          !item.craftedFrom.some((r) => r.ingredients.some((e) => e.name === ingredient))
        ) {
          return false
        }
        if (recyclableOnly && !item.recyclable) return false
        return true
      }),
    [category, rarity, material, ingredient, recyclableOnly],
  )

  const searchOptions = useMemo(() => filtered.map((i) => i.name).sort(), [filtered])

  const items = useMemo(() => {
    const query = search.trim().toLowerCase()
    return filtered
      .filter((item) => {
        if (!query) return true
        return searchExact ? item.name === search : item.name.toLowerCase().includes(query)
      })
      .sort((a, b) => compare(a, b, sort))
  }, [filtered, search, searchExact, sort])

  const handleSearch = (value: string, picked: boolean) => {
    setSearch(value)
    setSearchExact(picked)
  }

  const handleSort = (key: SortKey) =>
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: DEFAULT_DIR[key] },
    )

  const handleMaterial = (name: string) => {
    setMaterial(name)
    setRecyclableOnly(true)
  }

  const filtersActive =
    search || category || rarity || material || ingredient || !recyclableOnly

  // Filters behind the "Filters" button that differ from the defaults.
  const foldedActive = [
    material,
    ingredient,
    category,
    rarity,
    recyclableOnly !== DEFAULT_FILTERS.recyclableOnly,
  ].filter(Boolean).length

  const resetFilters = () => {
    setSearch(DEFAULT_FILTERS.search)
    setSearchExact(DEFAULT_FILTERS.searchExact)
    setCategory(DEFAULT_FILTERS.category)
    setRarity(DEFAULT_FILTERS.rarity)
    setMaterial(DEFAULT_FILTERS.material)
    setIngredient(DEFAULT_FILTERS.ingredient)
    setRecyclableOnly(DEFAULT_FILTERS.recyclableOnly)
  }

  return (
    <div className="app">
      <header className="header">
        <h1>ARC Loot Helper</h1>
        <SettingsBar />
      </header>

      <section className="filters" aria-label="Filters">
        <Combobox
          label="Search"
          icon={Search}
          value={search}
          onChange={handleSearch}
          placeholder="Item name…"
          options={searchOptions}
          optionImage={thumbForName}
          freeText
          grow
        />
        <button
          type="button"
          className="filters-toggle"
          aria-expanded={filtersOpen}
          aria-controls="more-filters"
          onClick={() => setFiltersOpen((open) => !open)}
        >
          <SlidersHorizontal className="icon" aria-hidden="true" />
          Filters
          {foldedActive > 0 && (
            <span className="badge" aria-label={`${foldedActive} active`}>
              {foldedActive}
            </span>
          )}
          <ChevronDown className="icon chevron" aria-hidden="true" />
        </button>
        <div id="more-filters" className={filtersOpen ? 'filters-more open' : 'filters-more'}>
          <Combobox
            label="Recycles into"
            icon={Recycle}
            value={material}
            onChange={setMaterial}
            placeholder="Any material"
            options={MATERIALS}
            optionImage={thumbForName}
          />
          <Combobox
            label="Crafted from"
            icon={Hammer}
            value={ingredient}
            onChange={setIngredient}
            placeholder="Any ingredient"
            options={INGREDIENTS}
            optionImage={thumbForName}
          />
          <FieldSelect
            label="Category"
            icon={Shapes}
            value={category}
            onChange={setCategory}
            placeholder="All categories"
            options={CATEGORIES}
          />
          <FieldSelect
            label="Rarity"
            icon={Gem}
            value={rarity}
            onChange={setRarity}
            placeholder="All rarities"
            options={RARITIES}
          />
          <div className="checks">
            <label className="check">
              <input
                type="checkbox"
                checked={recyclableOnly}
                onChange={(e) => setRecyclableOnly(e.target.checked)}
              />
              Recyclable only
            </label>
          </div>
        </div>
      </section>

      <div className="summary">
        <span>
          <span className="wide-only">Showing </span>
          <strong>{items.length}</strong> of {lootItems.length} items
        </span>
        {filtersActive && (
          <button type="button" className="link" onClick={resetFilters}>
            <RotateCcw className="icon" aria-hidden="true" />
            Reset filters
          </button>
        )}
        <div className="sort-by">
          <label className="sort-select">
            <span className="visually-hidden">Sort by</span>
            <ArrowUpDown className="icon" aria-hidden="true" />
            <select
              value={sort.key}
              onChange={(e) => {
                const key = e.target.value as SortKey
                setSort({ key, dir: DEFAULT_DIR[key] })
              }}
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="sort-dir"
            aria-label={
              sort.dir === 'asc'
                ? 'Ascending, switch to descending'
                : 'Descending, switch to ascending'
            }
            onClick={() => setSort((s) => ({ ...s, dir: s.dir === 'asc' ? 'desc' : 'asc' }))}
          >
            {sort.dir === 'asc' ? (
              <ArrowUp className="icon" aria-hidden="true" />
            ) : (
              <ArrowDown className="icon" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <LootTable
        items={items}
        sort={sort}
        onSort={handleSort}
        material={material}
        onMaterial={handleMaterial}
        ingredient={ingredient}
        onIngredient={setIngredient}
      />

      <footer className="footer">
        <p className="footer-line">
          <img
            className="icon coin-icon"
            src={`${import.meta.env.BASE_URL}icons/coins.webp`}
            alt=""
            width={16}
            height={16}
          />
          <span>
            Recycle value is what an item’s recycling outputs sell for. Unofficial fan project, not
            affiliated with the game’s developers or the wiki.
          </span>
        </p>
        <p className="footer-line data-source">
          <BookOpen className="icon" aria-hidden="true" />
          <span>
            All item data is pulled from the{' '}
            <a href={lootMeta.source} target="_blank" rel="noreferrer">
              ARC Raiders Wiki loot table
            </a>
            . Last updated from the wiki:{' '}
            <time dateTime={lootMeta.pulledAt.toISOString()} title={PULLED_DETAIL}>
              {PULLED_DATE}
            </time>
            {lootMeta.revisionUrl && (
              <>
                {' '}
                (
                <a href={lootMeta.revisionUrl} target="_blank" rel="noreferrer">
                  revision {lootMeta.revisionId}
                </a>
                )
              </>
            )}
            .
          </span>
        </p>
      </footer>
    </div>
  )
}

export default App
