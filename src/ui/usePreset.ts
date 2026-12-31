import { useState } from 'react'

/** Sent just before a preset is applied, so every control can remember what it showed. */
export const PRESET_PICKED = 'preset-picked'
/** Sent when a setting is changed by hand, which clears those marks. */
export const SETTING_CHANGED = 'setting-changed'

export type Preset<T> = { value: string; label: string; settings: Partial<T> }

/** Presets never touch these, so changing them doesn't count as leaving a preset. */
const own = ['size', 'seed']

/**
 * Settings plus a preset dropdown that reads "Custom" once anything is changed by hand.
 * A preset sets everything but the grid size and seed. Anything it leaves out goes back to
 * its initial value, so the same preset always gives the same result.
 */
export function usePreset<T extends object>(initial: T, presets: Preset<T>[]) {
  const [settings, setSettings] = useState<T>({ ...initial, ...presets[0].settings })
  const full = (preset: Preset<T>) =>
    Object.fromEntries(Object.entries({ ...initial, ...preset.settings }).filter(([k]) => !own.includes(k))) as Partial<T>
  const match = presets.find((p) => {
    const wanted = full(p)
    return (Object.keys(wanted) as (keyof T)[]).every((k) => JSON.stringify(wanted[k]) === JSON.stringify(settings[k]))
  })
  const options = presets.map(({ value, label }) => ({ value, label }))
  return {
    settings,
    change: (changes: Partial<T>) => {
      if (!Object.keys(changes).every((k) => own.includes(k))) document.dispatchEvent(new Event(SETTING_CHANGED))
      setSettings((s) => ({ ...s, ...changes }))
    },
    presetField: {
      label: 'Preset',
      note: 'Salmon shows what changed',
      value: match?.value ?? 'custom',
      options: match ? options : [...options, { value: 'custom', label: 'Custom' }],
      onChange: (value: string) => {
        const preset = presets.find((p) => p.value === value)
        if (!preset) return
        document.dispatchEvent(new Event(PRESET_PICKED))
        setSettings((s) => ({ ...s, ...full(preset) }))
      },
    },
  }
}
