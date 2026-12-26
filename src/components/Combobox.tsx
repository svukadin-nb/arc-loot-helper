import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { ChevronDown, X, type LucideIcon } from 'lucide-react'
import { Field } from './Field.tsx'

interface Props {
  label: string
  icon: LucideIcon
  value: string
  /** picked: true when the value was chosen from the list, false when typed or cleared. */
  onChange: (value: string, picked: boolean) => void
  placeholder: string
  options: string[]
  /** Optional thumbnail URL for each option, shown beside it in the list. */
  optionImage?: (option: string) => string | undefined
  /**
   * Free text: typed text is the value as you type (e.g. a search), and the
   * list offers options to pick. Otherwise the value must be one of the
   * options, and typed text only filters the list.
   */
  freeText?: boolean
  grow?: boolean
}

/** Splits text around the first case-insensitive match of query, to highlight it. */
function highlight(text: string, query: string) {
  const i = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1
  if (i < 0) return text
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + query.length)}</mark>
      {text.slice(i + query.length)}
    </>
  )
}

/**
 * A filter field you can type into: the list shows every option that contains
 * the typed text anywhere, e.g. "seeds" finds "Assorted Seeds".
 * Follows the WAI-ARIA combobox pattern (arrow keys, Enter, Escape).
 */
export function Combobox({
  label,
  icon,
  value,
  onChange,
  placeholder,
  options,
  optionImage,
  freeText = false,
  grow,
}: Props) {
  const id = useId()
  const listId = `${id}-list`
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const [open, setOpen] = useState(false)
  // null = not typing: the input shows the selected value.
  const [query, setQuery] = useState<string | null>(null)
  const [active, setActive] = useState(-1)

  const text = freeText ? value : (query ?? value)
  const matches = query
    ? options.filter((o) => o.toLowerCase().includes(query.trim().toLowerCase()))
    : options

  useEffect(() => {
    if (!open || active < 0) return
    listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const openList = () => {
    setOpen(true)
    if (freeText) {
      // Reopening with typed (not picked) text: show what matches it, nothing highlighted.
      if (value && !options.includes(value)) setQuery(value)
      setActive(options.indexOf(value))
    } else {
      setActive(Math.max(0, matches.indexOf(value)))
    }
  }

  const close = () => {
    setOpen(false)
    setQuery(null)
    setActive(-1)
  }

  const select = (option: string) => {
    onChange(option, true)
    close()
  }

  /**
   * Leaving the field. Free text: the typed text is already the value. Otherwise
   * keep an exact match or an emptied field, else restore the value.
   */
  const commit = () => {
    if (!freeText && query !== null) {
      const typed = query.trim().toLowerCase()
      if (typed === '') onChange('', false)
      else {
        const exact = options.find((o) => o.toLowerCase() === typed)
        if (exact) onChange(exact, true)
      }
    }
    close()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        e.preventDefault()
        if (!open) return openList()
        if (matches.length === 0) return
        const step = e.key === 'ArrowDown' ? 1 : -1
        setActive((a) => (a + step + matches.length) % matches.length)
        return
      }
      case 'Enter':
        if (!open) return
        e.preventDefault()
        if (active >= 0 && matches[active]) select(matches[active])
        else commit()
        return
      case 'Escape':
        if (open || query !== null) {
          e.preventDefault()
          close()
        }
        return
    }
  }

  return (
    <Field label={label} icon={icon} inputId={`${id}-input`} grow={grow}>
      <input
        ref={inputRef}
        id={`${id}-input`}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 ? `${id}-opt-${active}` : undefined}
        className="combo-input"
        placeholder={placeholder}
        value={text}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
          if (freeText) {
            onChange(e.target.value, false)
            // Nothing highlighted, so Enter keeps the typed text instead of picking an option.
            setActive(-1)
          } else {
            setActive(e.target.value.trim() ? 0 : -1)
          }
        }}
        onFocus={(e) => e.target.select()}
        onClick={(e) => {
          if (open) return
          // Select the shown value so typing replaces it, even if already focused.
          if (query === null) e.currentTarget.select()
          openList()
        }}
        onKeyDown={onKeyDown}
        onBlur={commit}
      />
      {value && (
        <button
          type="button"
          className="combo-clear"
          aria-label={`Clear ${label}`}
          // Keep focus in the input so blur doesn't commit typed text first.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onChange('', false)
            close()
            inputRef.current?.focus()
          }}
        >
          <X aria-hidden="true" />
        </button>
      )}
      <button
        type="button"
        className="combo-toggle"
        tabIndex={-1}
        aria-label={open ? 'Close list' : 'Open list'}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          if (open) close()
          else {
            inputRef.current?.focus()
            openList()
          }
        }}
      >
        <ChevronDown aria-hidden="true" />
      </button>

      {open && (
        <ul ref={listRef} id={listId} role="listbox" aria-label={label} className="combo-list">
          {matches.map((o, i) => (
            <li
              key={o}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={o === value}
              className={i === active ? 'active' : undefined}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => select(o)}
            >
              {optionImage && (
                <img className="combo-thumb" src={optionImage(o)} alt="" loading="lazy" />
              )}
              <span>{highlight(o, query?.trim() ?? '')}</span>
            </li>
          ))}
          {matches.length === 0 && <li className="combo-empty">No matches for “{query}”</li>}
        </ul>
      )}
    </Field>
  )
}
