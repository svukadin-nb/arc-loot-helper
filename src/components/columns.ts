import type { SortKey } from './LootTable.tsx'

export interface Column {
  key: SortKey | null
  label: string
  numeric?: boolean
  title?: string
}

export const COLUMNS: Column[] = [
  { key: 'name', label: 'Item' },
  { key: 'rarity', label: 'Rarity' },
  { key: 'category', label: 'Category' },
  { key: 'sellPrice', label: 'Sell', numeric: true },
  { key: null, label: 'Recycles to' },
  {
    key: null,
    label: 'Crafted from',
    title: 'Ingredients for one craft, from the item’s wiki page',
  },
  {
    key: 'recycleValue',
    label: 'Recycle value',
    numeric: true,
    title: 'Sum of the recycling outputs’ sell prices',
  },
  { key: 'stackSize', label: 'Stack size', numeric: true },
  { key: 'weight', label: 'Weight', numeric: true, title: 'Weight of one item, from its wiki page' },
  { key: null, label: 'Needed for' },
]

/** The sortable columns, for the "Sort by" control used instead of headers on narrow screens. */
export const SORT_OPTIONS = COLUMNS.filter((c) => c.key !== null).map((c) => ({
  key: c.key!,
  label: c.label,
}))
