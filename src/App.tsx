import { useMemo, useState } from 'react'
import { lootItems, lootMeta, thumbForName, type LootItem } from './data/loot.ts'
import { LootTable, type Sort, type SortKey } from './components/LootTable.tsx'
import { SettingsBar } from './components/SettingsBar.tsx'
import { Field, FieldSelect } from './components/Field.tsx'
import { Combobox } from './components/Combobox.tsx'
import { BookOpen, Gem, Hammer, Recycle, RotateCcw, Search, Shapes } from 'lucide-react'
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
  recycleRatio: 'desc',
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
    case 'recycleRatio':
      return item.recycleRatio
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

function App() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [rarity, setRarity] = useState('')
  const [material, setMaterial] = useState('')
  const [ingredient, setIngredient] = useState('')
  const [recyclableOnly, setRecyclableOnly] = useState(true)
  const [sort, setSort] = useState<Sort>({ key: 'name', dir: 'asc' })

  const items = useMemo(() => {
    const query = search.trim().toLowerCase()
    return lootItems
      .filter((item) => {
        if (query && !item.name.toLowerCase().includes(query)) return false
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
      })
      .sort((a, b) => compare(a, b, sort))
  }, [search, category, rarity, material, ingredient, recyclableOnly, sort])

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

  const resetFilters = () => {
    setSearch('')
    setCategory('')
    setRarity('')
    setMaterial('')
    setIngredient('')
    setRecyclableOnly(true)
  }

  return (
    <div className="app">
      <header className="header">
        <h1>ARC Loot Helper</h1>
        <SettingsBar />
      </header>

      <p className="data-source">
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

      <section className="filters" aria-label="Filters">
        <Field label="Search" icon={Search} grow>
          <input
            type="search"
            placeholder="Item name…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </Field>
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
      </section>

      <div className="summary">
        <span>
          Showing <strong>{items.length}</strong> of {lootItems.length} items
        </span>
        {filtersActive && (
          <button type="button" className="link" onClick={resetFilters}>
            <RotateCcw className="icon" aria-hidden="true" />
            Reset filters
          </button>
        )}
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
        Recycle value is what an item’s recycling outputs sell for. Unofficial fan project, not
        affiliated with the game’s developers or the wiki.
      </footer>
    </div>
  )
}

export default App
