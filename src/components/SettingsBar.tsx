import { AArrowDown, AArrowUp, Moon, Sun, type LucideIcon } from 'lucide-react'
import { useSettings, type FontSize, type Theme } from '../lib/settings.ts'

interface Option<T> {
  value: T
  label: string
  icon: LucideIcon
}

const FONT_SIZES: Option<FontSize>[] = [
  { value: 'small', label: 'Small', icon: AArrowDown },
  { value: 'large', label: 'Large', icon: AArrowUp },
]

const THEMES: Option<Theme>[] = [
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'light', label: 'Light', icon: Sun },
]

function Toggle<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: Option<T>[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div className="toggle" role="group" aria-label={label}>
      <span className="toggle-label">{label}</span>
      <div className="toggle-buttons">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={o.value === value}
            onClick={() => onChange(o.value)}
          >
            <o.icon className="icon" aria-hidden="true" />
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export function SettingsBar() {
  const [settings, update] = useSettings()
  return (
    <div className="settings" aria-label="Display settings">
      <Toggle
        label="Text size"
        options={FONT_SIZES}
        value={settings.fontSize}
        onChange={(fontSize) => update({ fontSize })}
      />
      <Toggle
        label="Theme"
        options={THEMES}
        value={settings.theme}
        onChange={(theme) => update({ theme })}
      />
    </div>
  )
}
