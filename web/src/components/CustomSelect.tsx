import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown } from 'lucide-react'

export type SelectOption = {
  value: string
  label: string
  icon?: ReactNode
}

type CustomSelectProps = {
  value: string
  options: readonly SelectOption[]
  onChange: (value: string) => void
  placeholder?: string
  ariaLabel?: string
  className?: string
}

export function CustomSelect({ value, options, onChange, placeholder, ariaLabel, className }: CustomSelectProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  const selected = options.find((item) => item.value === value)

  useEffect(() => {
    if (!open) return
    function handlePointerDown(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  return (
    <div className={`custom-select-root ${className ?? ''}`.trim()} ref={rootRef}>
      <button
        type="button"
        className="custom-select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="custom-select-value">{selected?.icon}{selected?.label ?? placeholder ?? ''}</span>
        <ChevronDown size={15} className={`month-picker-chevron ${open ? 'open' : ''}`} />
      </button>

      {open && (
        <>
          {createPortal(<div className="popover-backdrop" aria-hidden="true" onClick={() => setOpen(false)} />, document.body)}
          <div className="custom-select-popover" role="listbox" aria-label={ariaLabel}>
          {options.map((option) => {
            const isSelected = option.value === value
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`custom-select-option ${isSelected ? 'selected' : ''}`}
                onClick={() => {
                  onChange(option.value)
                  setOpen(false)
                }}
              >
                <span className="custom-select-value">{option.icon}{option.label}</span>
                {isSelected && <Check size={14} />}
              </button>
            )
          })}
          </div>
        </>
      )}
    </div>
  )
}
