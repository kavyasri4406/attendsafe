import { useEffect, useState } from 'react'

/**
 * A number box you can clear and retype freely. The text is kept locally while you type,
 * and the number is only committed when it is valid; leaving the box empty restores the last value
 * (or clears it, if `allowEmpty`).
 */
export default function NumberField({
  value,
  onChange,
  min = 0,
  max,
  allowEmpty = false,
  ...rest
}: {
  value: number | undefined
  onChange: (n: number | undefined) => void
  min?: number
  max?: number
  allowEmpty?: boolean
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'min' | 'max'>) {
  const [text, setText] = useState(value === undefined ? '' : String(value))
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    if (!focused) setText(value === undefined ? '' : String(value))
  }, [value, focused])

  function clamp(n: number) {
    let v = Math.max(min, Math.round(n))
    if (max !== undefined) v = Math.min(max, v)
    return v
  }

  return (
    <input
      {...rest}
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      value={text}
      onFocus={(e) => {
        setFocused(true)
        e.target.select()
      }}
      onChange={(e) => {
        setText(e.target.value)
        if (e.target.value === '') {
          if (allowEmpty) onChange(undefined)
          return
        }
        const n = Number(e.target.value)
        if (Number.isFinite(n)) onChange(clamp(n))
      }}
      onBlur={() => {
        setFocused(false)
        if (text === '' && !allowEmpty) setText(value === undefined ? '' : String(value))
        else if (text !== '') setText(String(clamp(Number(text))))
      }}
    />
  )
}
