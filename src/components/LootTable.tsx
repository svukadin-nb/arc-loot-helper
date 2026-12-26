import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { thumbForName, type Entry, type LootItem, type Recipe } from '../data/loot.ts'

export type SortKey =
  | 'name'
  | 'rarity'
  | 'category'
  | 'sellPrice'
  | 'recycleValue'
  | 'stackSize'
  | 'weight'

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

/** The wiki's icons for coin amounts and weights, in public/icons/. */
const ICONS = {
  coins: `${import.meta.env.BASE_URL}icons/coins.webp`,
  weight: `${import.meta.env.BASE_URL}icons/weight.webp`,
}

/** A value with the wiki's icon before it (as on the wiki), or a dash when unknown. */
function IconValue({ icon, text }: { icon: keyof typeof ICONS; text: string | null }) {
  if (!text) return <>–</>
  return (
    <span className={`icon-value icon-value-${icon}`}>
      <img src={ICONS[icon]} alt="" width={16} height={16} />
      <span className="icon-value-text">{text}</span>
    </span>
  )
}

const coins = (value: number | null) => (value == null ? null : value.toLocaleString('en-US'))

const listTitle = (entries: Entry[]) =>
  entries.map((e) => `${e.name} (${e.quantity}×)`).join('\n')

/** Small thumbnail for an ingredient or output; an empty box if it isn't an item. */
function EntryThumb({ name }: { name: string }) {
  const src = thumbForName(name)
  return src ? (
    <img className="entry-thumb" src={src} alt="" width={24} height={24} loading="lazy" />
  ) : (
    <span className="entry-thumb" aria-hidden="true" />
  )
}

function CraftedFrom({
  recipes,
  ingredient,
  onIngredient,
}: {
  recipes: Recipe[]
  ingredient: string
  onIngredient: (name: string) => void
}) {
  if (recipes.length === 0) return <span className="muted">–</span>
  return (
    <div className="recipes">
      {recipes.map((recipe, i) => (
        <div className="recipe" key={i}>
          {i > 0 && <div className="recipe-or">or</div>}
          <ul className="outputs">
            {recipe.ingredients.map((e) => (
              <li key={e.name}>
                <EntryThumb name={e.name} />
                <span className="qty">{e.quantity}×</span>
                <button
                  type="button"
                  className={e.name === ingredient ? 'material active' : 'material'}
                  title={`Show items crafted from ${e.name}`}
                  onClick={() => onIngredient(e.name)}
                >
                  {e.name}
                </button>
              </li>
            ))}
          </ul>
          {recipe.quantity > 1 && <div className="recipe-makes">makes {recipe.quantity}</div>}
        </div>
      ))}
    </div>
  )
}

interface Props {
  items: LootItem[]
  sort: Sort
  onSort: (key: SortKey) => void
  material: string
  onMaterial: (name: string) => void
  ingredient: string
  onIngredient: (name: string) => void
}

export function LootTable({
  items,
  sort,
  onSort,
  material,
  onMaterial,
  ingredient,
  onIngredient,
}: Props) {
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
              <td className="num">
                <IconValue icon="coins" text={coins(item.sellPrice)} />
              </td>
              <td>
                {item.recyclable ? (
                  <ul className="outputs">
                    {item.recyclesTo.map((e) => (
                      <li key={e.name}>
                        <EntryThumb name={e.name} />
                        <span className="qty">{e.quantity}×</span>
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
              <td>
                <CraftedFrom
                  recipes={item.craftedFrom}
                  ingredient={ingredient}
                  onIngredient={onIngredient}
                />
              </td>
              <td className="num">
                <IconValue icon="coins" text={coins(item.recycleValue)} />
              </td>
              <td className="num">{item.stackSize ?? '–'}</td>
              <td className="num">
                <IconValue icon="weight" text={item.weightText} />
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
