import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import type { Entry, LootItem } from '../data/loot.ts'

export type SortKey =
  | 'name'
  | 'rarity'
  | 'category'
  | 'sellPrice'
  | 'recycleValue'
  | 'recycleRatio'

export interface Sort {
  key: SortKey
  dir: 'asc' | 'desc'
}

interface Column {
  key: SortKey | null
  label: string
  numeric?: boolean
  title?: string
}

const COLUMNS: Column[] = [
  { key: 'name', label: 'Item' },
  { key: 'rarity', label: 'Rarity' },
  { key: 'category', label: 'Category' },
  { key: 'sellPrice', label: 'Sell', numeric: true },
  { key: null, label: 'Recycles to' },
  {
    key: 'recycleValue',
    label: 'Recycle value',
    numeric: true,
    title: 'Sum of the recycling outputs’ sell prices',
  },
  {
    key: 'recycleRatio',
    label: 'Recycle %',
    numeric: true,
    title: 'Recycle value as a share of the item’s own sell price',
  },
  { key: null, label: 'Needed for' },
]

const coins = (n: number | null) => (n == null ? '–' : n.toLocaleString('en-US'))

const listTitle = (entries: Entry[]) =>
  entries.map((e) => `${e.name} (${e.quantity}×)`).join('\n')

interface Props {
  items: LootItem[]
  sort: Sort
  onSort: (key: SortKey) => void
  material: string
  onMaterial: (name: string) => void
}

export function LootTable({ items, sort, onSort, material, onMaterial }: Props) {
  return (
    <div className="table-wrap">
      <table className="loot-table">
        <thead>
          <tr>
            {COLUMNS.map((col) => {
              const active = col.key !== null && sort.key === col.key
              return (
                <th
                  key={col.label}
                  className={col.numeric ? 'num' : undefined}
                  title={col.title}
                  aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  {col.key ? (
                    <button type="button" onClick={() => onSort(col.key!)}>
                      {col.label}
                      {!active ? (
                        <ArrowUpDown className="sort-icon idle" aria-hidden="true" />
                      ) : sort.dir === 'asc' ? (
                        <ArrowUp className="sort-icon" aria-hidden="true" />
                      ) : (
                        <ArrowDown className="sort-icon" aria-hidden="true" />
                      )}
                    </button>
                  ) : (
                    col.label
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.name}>
              <td>
                <a className="item" href={item.wikiUrl} target="_blank" rel="noreferrer">
                  <img src={item.thumbUrl} alt="" width={40} height={40} loading="lazy" />
                  <span>{item.name}</span>
                </a>
              </td>
              <td>
                {item.rarity && (
                  <span className={`rarity rarity-${item.rarity.toLowerCase()}`}>{item.rarity}</span>
                )}
              </td>
              <td className="muted">{item.category}</td>
              <td className="num">{coins(item.sellPrice)}</td>
              <td>
                {item.recyclable ? (
                  <ul className="outputs">
                    {item.recyclesTo.map((e) => (
                      <li key={e.name}>
                        <span className="qty">{e.quantity}×</span>{' '}
                        <button
                          type="button"
                          className={e.name === material ? 'material active' : 'material'}
                          title={`Show items that recycle into ${e.name}`}
                          onClick={() => onMaterial(e.name)}
                        >
                          {e.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="muted">Not recyclable</span>
                )}
              </td>
              <td className="num">{coins(item.recycleValue)}</td>
              <td className="num">
                {item.recycleRatio == null ? (
                  '–'
                ) : (
                  <span className={item.recycleRatio > 1 ? 'ratio good' : 'ratio'}>
                    {Math.round(item.recycleRatio * 100)}%
                  </span>
                )}
              </td>
              <td>
                <div className="needs">
                  {item.usesWorkshop.length > 0 && (
                    <span className="tag tag-workshop" title={listTitle(item.usesWorkshop)}>
                      Workshop
                    </span>
                  )}
                  {item.usesQuests.length > 0 && (
                    <span className="tag tag-quests" title={listTitle(item.usesQuests)}>
                      Quests
                    </span>
                  )}
                  {item.usesProjects.length > 0 && (
                    <span className="tag tag-projects" title={listTitle(item.usesProjects)}>
                      Projects
                    </span>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {items.length === 0 && <p className="empty">No items match these filters.</p>}
    </div>
  )
}
