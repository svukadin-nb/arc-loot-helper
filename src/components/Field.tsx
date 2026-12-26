import type { ReactNode } from 'react'
import { ChevronDown, type LucideIcon } from 'lucide-react'

interface Props {
  label: string
  icon: LucideIcon
  grow?: boolean
  /**
   * Id of the input to label. Without it the whole field is one <label>; set
   * it when the field holds more than the input (e.g. a popup list), so that
   * content doesn't become part of the input's accessible name.
   */
  inputId?: string
  children: ReactNode
}

/** A labelled filter control with an icon inside its left edge. */
export function Field({ label, icon: Icon, grow, inputId, children }: Props) {
  const className = grow ? 'field grow' : 'field'
  const control = (
    <div className="control">
      <Icon className="control-icon" aria-hidden="true" />
      {children}
    </div>
  )
  return inputId ? (
    <div className={className}>
      <label htmlFor={inputId}>{label}</label>
      {control}
    </div>
  ) : (
    <label className={className}>
      <span>{label}</span>
      {control}
    </label>
  )
}

/** A <select> inside a Field, with an icon chevron in place of the browser's arrow. */
export function FieldSelect(props: Omit<Props, 'children'> & {
  value: string
  onChange: (value: string) => void
  placeholder: string
  options: string[]
}) {
  const { value, onChange, placeholder, options, ...field } = props
  return (
    <Field {...field}>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
      <ChevronDown className="control-chevron" aria-hidden="true" />
    </Field>
  )
}
