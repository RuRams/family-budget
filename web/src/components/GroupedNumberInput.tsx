import type { ChangeEvent, InputHTMLAttributes } from 'react'

type GroupedNumberInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> & {
  value: string
  onValueChange: (value: string) => void
  maxFractionDigits?: number
}

function normalizeNumber(value: string, maxFractionDigits: number) {
  const normalized = value.replace(/\s/g, '').replace(',', '.').replace(/[^\d.]/g, '')
  const decimalIndex = normalized.indexOf('.')
  if (decimalIndex === -1) return normalized
  const integer = normalized.slice(0, decimalIndex)
  const fraction = normalized.slice(decimalIndex + 1).replace(/\./g, '').slice(0, maxFractionDigits)
  return `${integer}.${fraction}`
}

export function formatGroupedNumber(value: string, maxFractionDigits = 2) {
  const normalized = normalizeNumber(value, maxFractionDigits)
  const decimalIndex = normalized.indexOf('.')
  const integer = decimalIndex === -1 ? normalized : normalized.slice(0, decimalIndex)
  const fraction = decimalIndex === -1 ? '' : normalized.slice(decimalIndex + 1)
  const groupedInteger = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return decimalIndex === -1 ? groupedInteger : `${groupedInteger}.${fraction}`
}

export function parseGroupedNumber(value: string) {
  return Number(value.replace(/\s/g, '').replace(',', '.'))
}

export function GroupedNumberInput({
  value,
  onValueChange,
  maxFractionDigits = 2,
  ...inputProps
}: GroupedNumberInputProps) {
  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const selectionStart = input.selectionStart ?? input.value.length
    const nextValue = formatGroupedNumber(input.value, maxFractionDigits)
    const normalizedPrefix = normalizeNumber(input.value.slice(0, selectionStart), maxFractionDigits)
    let nextSelectionStart = 0
    let consumedCharacters = 0
    while (nextSelectionStart < nextValue.length && consumedCharacters < normalizedPrefix.length) {
      if (nextValue[nextSelectionStart] !== ' ') consumedCharacters += 1
      nextSelectionStart += 1
    }

    onValueChange(nextValue)
    if (nextValue !== input.value) {
      window.requestAnimationFrame(() => {
        if (document.activeElement === input) input.setSelectionRange(nextSelectionStart, nextSelectionStart)
      })
    }
  }

  return <input {...inputProps} type="text" inputMode="decimal" value={value} onChange={handleChange} />
}
