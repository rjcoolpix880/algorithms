import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type InputHTMLAttributes, type ReactNode } from 'react'
import { Icon, type IconName } from './Icon.tsx'
import { PRESET_PICKED, SETTING_CHANGED } from './usePreset.ts'

/** Remembers a control's value from just before a preset was picked, until a setting is changed by hand. */
function useBeforePreset<T>(value: T) {
  const latest = useRef(value)
  const [before, setBefore] = useState<{ value: T } | null>(null)
  useEffect(() => { latest.current = value })
  useEffect(() => {
    const remember = () => setBefore({ value: latest.current })
    const forget = () => setBefore(null)
    document.addEventListener(PRESET_PICKED, remember)
    document.addEventListener(SETTING_CHANGED, forget)
    return () => {
      document.removeEventListener(PRESET_PICKED, remember)
      document.removeEventListener(SETTING_CHANGED, forget)
    }
  }, [])
  return before && JSON.stringify(before.value) !== JSON.stringify(value) ? before : null
}
/** The old value, crossed out on the accent color. */
const Was = ({ children }: { children: ReactNode }) => <s className="was" title="Before you picked this preset">{children}</s>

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
  /** Dimmed, because it has no effect with the other settings as they are. */
  off?: boolean
}

export function Slider({ label, value, onChange, min, max, step = 1, icon, hint, format = String, off }: SliderProps) {
  const id = useId()
  const from = useBeforePreset(value)
  const along = (v: number) => ((v - min) / (max - min)) * 100
  const [now, before] = [along(value), along((from ?? { value }).value)]
  // Black up to the value. A preset also leaves a salmon stretch between the old value and the new one.
  const fill = { '--fill': `${Math.min(now, before)}%`, '--moved': `${Math.max(now, before)}%` } as CSSProperties
  return (
    <div className={off ? 'field off' : 'field'}>
      <div className="field-row">
        <label htmlFor={id}>
          {icon && <Icon name={icon} />}
          {label}
        </label>
        <output htmlFor={id}>{from && <Was>{format(from.value)}</Was>}<span className={from ? 'changed' : undefined}>{format(value)}</span></output>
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

/** A short text box, tinted when a preset changes it. */
export function TextInput({ value, onChange, ...rest }: { value: string; onChange: (value: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const from = useBeforePreset(value)
  return (
    <input
      {...rest} className={from ? 'input changed' : 'input'} title={from ? `Was ${from.value || 'empty'}` : undefined}
      value={value} spellCheck={false} onChange={(e) => onChange(e.target.value)}
    />
  )
}

type Option<T extends string> = { value: T; label: string }

export function Select<T extends string>({ label, value, options, onChange, note }: {
  /** Shown on the right after a preset changes this. Without one, the box is outlined instead. */
  note?: string; label: string; value: T; options: Option<T>[]; onChange: (value: T) => void
}) {
  const id = useId()
  const from = useBeforePreset(value)
  return (
    <div className="field">
      <div className="field-row">
        <label htmlFor={id}>{label}</label>
        {from && note && <span className="hint changed">{note}</span>}
      </div>
      <div className="select">
        <select id={id} className={from && !note ? 'picked' : undefined} value={value} onChange={(e) => onChange(e.target.value as T)}>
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
  const from = useBeforePreset(value)
  return (
    <fieldset className="field">
      <legend>{label}</legend>
      <div className="segmented">
        {options.map((o) => (
          <label key={o.value}>
            <input type="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />
            <span className={from && o.value === value ? 'picked' : undefined}>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Pick any of the numbers 0 to 8. */
export function CountPicker({ label, value, onChange }: { label: string; value: number[]; onChange: (value: number[]) => void }) {
  const from = useBeforePreset(value)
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
            {/* Outlined whether it was just turned on or just turned off. */}
            <span className={from && from.value.includes(n) !== value.includes(n) ? 'picked' : undefined}>{n}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  const from = useBeforePreset(checked)
  return (
    <label className="toggle">
      {label}
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className={from ? 'picked' : undefined} aria-hidden="true" />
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
