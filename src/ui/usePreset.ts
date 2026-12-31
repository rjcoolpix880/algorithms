import { useState } from 'react'

/** Sent just before a preset is applied, so every control can remember what it showed. */
export const PRESET_PICKED = 'preset-picked'

export type Preset<T> = { value: string; label: string; settings: Partial<T> }

/** Settings plus a preset dropdown that reads "Custom" once anything is changed by hand. */
export function usePreset<T extends object>(initial: T, presets: Preset<T>[]) {
  const [settings, setSettings] = useState<T>({ ...initial, ...presets[0].settings })
  const match = presets.find((p) =>
    (Object.keys(p.settings) as (keyof T)[]).every((k) => JSON.stringify(p.settings[k]) === JSON.stringify(settings[k])),
  )
  const options = presets.map(({ value, label }) => ({ value, label }))
  return {
    settings,
    change: (changes: Partial<T>) => setSettings((s) => ({ ...s, ...changes })),
    presetField: {
      label: 'Preset',
      note: 'Salmon shows what changed',
      value: match?.value ?? 'custom',
      options: match ? options : [...options, { value: 'custom', label: 'Custom' }],
      onChange: (value: string) => {
        const preset = presets.find((p) => p.value === value)
        if (!preset) return
        document.dispatchEvent(new Event(PRESET_PICKED))
        setSettings((s) => ({ ...s, ...preset.settings }))
      },
    },
  }
}
