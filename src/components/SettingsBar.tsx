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

/**
 * A compact on/off switch for narrow screens: both icons are shown, the
 * current one highlighted, and a tap flips to the other.
 */
function Switch<T extends string>({
  label,
  options: [off, on],
  value,
  onChange,
}: {
  /** What "on" means, e.g. "Light theme". */
  label: string
  options: [Option<T>, Option<T>]
  value: T
  onChange: (value: T) => void
}) {
  const checked = value === on.value
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={`${label}: ${checked ? 'on' : 'off'}`}
      className="switch"
      onClick={() => onChange(checked ? off.value : on.value)}
    >
      <span className="switch-track">
        {[off, on].map((o) => (
          <span
            key={o.value}
            className={o.value === value ? 'switch-option current' : 'switch-option'}
          >
            <o.icon className="icon" aria-hidden="true" />
          </span>
        ))}
      </span>
    </button>
  )
}

export function SettingsBar() {
  const [settings, update] = useSettings()
  return (
    <>
      <div className="settings-compact" role="group" aria-label="Display settings">
        <Switch
          label="Large text"
          options={[FONT_SIZES[0], FONT_SIZES[1]]}
          value={settings.fontSize}
          onChange={(fontSize) => update({ fontSize })}
        />
        <Switch
          label="Light theme"
          options={[THEMES[0], THEMES[1]]}
          value={settings.theme}
          onChange={(theme) => update({ theme })}
        />
      </div>
      <div className="settings" role="group" aria-label="Display settings">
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
    </>
  )
}
