import { useMemo, useState } from 'react'
import { lootItems, type LootItem } from './data/loot.ts'
import { LootTable, type Sort, type SortKey } from './components/LootTable.tsx'
import { SettingsBar } from './components/SettingsBar.tsx'
import { Field, FieldSelect } from './components/Field.tsx'
import { Combobox } from './components/Combobox.tsx'
import { Gem, Recycle, RotateCcw, Search, Shapes } from 'lucide-react'
import './App.css'

const RARITIES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary']

const CATEGORIES = [...new Set(lootItems.map((i) => i.category))].sort()

/** Recycling outputs are items too, so each has its own thumbnail. */
const THUMB_BY_NAME = new Map(lootItems.map((i) => [i.name, i.thumbUrl]))
const materialThumb = (name: string) => THUMB_BY_NAME.get(name)

const MATERIALS = [
  ...new Set(lootItems.flatMap((i) => i.recyclesTo.map((e) => e.name))),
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
        if (recyclableOnly && !item.recyclable) return false
        return true
      })
      .sort((a, b) => compare(a, b, sort))
  }, [search, category, rarity, material, recyclableOnly, sort])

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
    search || category || rarity || material || !recyclableOnly

  const resetFilters = () => {
    setSearch('')
    setCategory('')
    setRarity('')
    setMaterial('')
    setRecyclableOnly(true)
  }

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>ARC Loot Helper</h1>
          <p className="subtitle">
            What every item recycles into, and whether recycling it is worth more than selling it.
          </p>
        </div>
        <SettingsBar />
      </header>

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
          optionImage={materialThumb}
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
      />

      <footer className="footer">
        Data from the{' '}
        <a href="https://arcraiders.wiki/wiki/Loot" target="_blank" rel="noreferrer">
          ARC Raiders Wiki loot table
        </a>
        . Recycle value uses the outputs’ sell prices.
      </footer>
    </div>
  )
}

export default App
