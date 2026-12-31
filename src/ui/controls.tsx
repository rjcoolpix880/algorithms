import { useId, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react'
import { Icon, type IconName } from './Icon.tsx'

type SliderProps = {
  label: string
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step?: number
  icon?: IconName
  hint?: string
  format?: (value: number) => string
}

export function Slider({ label, value, onChange, min, max, step = 1, icon, hint, format = String }: SliderProps) {
  const id = useId()
  const fill = { '--fill': `${((value - min) / (max - min)) * 100}%` } as CSSProperties
  return (
    <div className="field">
      <div className="field-row">
        <label htmlFor={id}>
          {icon && <Icon name={icon} />}
          {label}
        </label>
        <output htmlFor={id}>{format(value)}</output>
      </div>
      <input
        id={id} type="range" className="slider" style={fill} min={min} max={max} step={step} value={value}
        aria-valuetext={format(value)} aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {hint && <p className="hint" id={`${id}-hint`}>{hint}</p>}
    </div>
  )
}

type Option<T extends string> = { value: T; label: string }

export function Select<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: Option<T>[]; onChange: (value: T) => void
}) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="select">
        <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)}>
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <Icon name="chevron" />
      </div>
    </div>
  )
}

export function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: Option<T>[]; onChange: (value: T) => void
}) {
  const name = useId()
  return (
    <fieldset className="field">
      <legend>{label}</legend>
      <div className="segmented">
        {options.map((o) => (
          <label key={o.value}>
            <input type="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Pick any of the numbers 0 to 8. */
export function CountPicker({ label, value, onChange }: { label: string; value: number[]; onChange: (value: number[]) => void }) {
  return (
    <fieldset className="field">
      <legend>{label}</legend>
      <div className="segmented">
        {Array.from({ length: 9 }, (_, n) => (
          <label key={n}>
            <input
              type="checkbox" checked={value.includes(n)}
              onChange={(e) => onChange(e.target.checked ? [...value, n].sort((a, b) => a - b) : value.filter((v) => v !== n))}
            />
            <span>{n}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="toggle">
      {label}
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden="true" />
    </label>
  )
}

export function Button({ icon, primary, children, ...rest }: { icon?: IconName; primary?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={`button${primary ? ' primary' : ''}${children ? '' : ' square'}`} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  )
}

/** The seed picks which random numbers get used, so a result can be repeated. */
export function SeedField({ value, onChange, onRandom }: { value: number; onChange: (seed: number) => void; onRandom: () => void }) {
  const id = useId()
  return (
    <div className="field">
      <div className="field-row"><label htmlFor={id}>Seed</label><span className="hint">Same seed, same result</span></div>
      <div className="seed">
        <input
          id={id} className="input" type="number" min={1} max={9999} value={value}
          onChange={(e) => onChange(Math.min(9999, Math.max(1, Math.round(Number(e.target.value)) || 1)))}
        />
        <Button icon="dice" onClick={onRandom}>Shuffle</Button>
      </div>
    </div>
  )
}

export function GridSizeSlider({ value, onChange }: { value: number; onChange: (size: number) => void }) {
  return <Slider label="Grid size" min={20} max={100} step={5} value={value} onChange={onChange} />
}

export function Stat({ label, children }: { label: string; children: ReactNode }) {
  return <div className="stat"><dt>{label}</dt><dd>{children}</dd></div>
}
