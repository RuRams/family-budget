import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown } from 'lucide-react'

const MONTHS = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
] as const

const ITEM_HEIGHT = 36

type MonthWheelPickerProps = {
  value: string // YYYY-MM
  onChange: (value: string) => void
}

export function WheelColumn({
  items,
  selectedIndex,
  onSelect,
  ariaLabel,
}: {
  items: readonly string[]
  selectedIndex: number
  onSelect: (index: number) => void
  ariaLabel: string
}) {
  const listRef = useRef<HTMLDivElement>(null)
  const scrollTimerRef = useRef<number | null>(null)
  const isProgrammaticScroll = useRef(false)

  useEffect(() => {
    const el = listRef.current
    if (!el) return
    const targetTop = selectedIndex * ITEM_HEIGHT
    if (Math.abs(el.scrollTop - targetTop) > 2) {
      isProgrammaticScroll.current = true
      el.scrollTo({ top: targetTop, behavior: 'auto' })
      window.setTimeout(() => {
        isProgrammaticScroll.current = false
      }, 80)
    }
  }, [selectedIndex])

  function handleScroll() {
    if (isProgrammaticScroll.current) return
    if (scrollTimerRef.current !== null) window.clearTimeout(scrollTimerRef.current)
    scrollTimerRef.current = window.setTimeout(() => {
      const el = listRef.current
      if (!el) return
      const index = Math.max(0, Math.min(items.length - 1, Math.round(el.scrollTop / ITEM_HEIGHT)))
      if (index !== selectedIndex) onSelect(index)
    }, 65)
  }

  function handleItemClick(index: number) {
    const el = listRef.current
    if (el) {
      isProgrammaticScroll.current = true
      el.scrollTo({ top: index * ITEM_HEIGHT, behavior: 'smooth' })
      window.setTimeout(() => {
        isProgrammaticScroll.current = false
      }, 220)
    }
    if (index !== selectedIndex) onSelect(index)
  }

  return (
    <div
      ref={listRef}
      className="wheel-column"
      role="listbox"
      aria-label={ariaLabel}
      onScroll={handleScroll}
    >
      {items.map((label, index) => (
        <button
          key={label}
          type="button"
          role="option"
          aria-selected={index === selectedIndex}
          className={`wheel-item ${index === selectedIndex ? 'selected' : ''}`}
          onClick={() => handleItemClick(index)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

export function MonthWheelPicker({ value, onChange }: MonthWheelPickerProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const [rawYear, rawMonth] = value.split('-').map(Number)
  const now = new Date()
  const currentYear = now.getFullYear()
  const selectedYear = Number.isFinite(rawYear) ? rawYear : currentYear
  const selectedMonthIndex = Number.isFinite(rawMonth) && rawMonth >= 1 && rawMonth <= 12 ? rawMonth - 1 : now.getMonth()

  const minYear = Math.min(currentYear - 10, selectedYear - 2)
  const maxYear = Math.max(currentYear + 5, selectedYear + 2)
  const years = Array.from({ length: maxYear - minYear + 1 }, (_, i) => String(minYear + i))
  const selectedYearIndex = Math.max(0, years.indexOf(String(selectedYear)))

  useEffect(() => {
    if (!open) return
    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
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

  function emit(year: number, monthIndex: number) {
    onChange(`${year}-${String(monthIndex + 1).padStart(2, '0')}`)
  }

  function jumpToCurrentMonth() {
    const today = new Date()
    emit(today.getFullYear(), today.getMonth())
  }

  return (
    <div className="month-wheel-root" ref={containerRef}>
      <button
        type="button"
        className="period-button dashboard-month-picker"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Выбрать месяц обзора"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="period-dot" />
        <span className="month-picker-label">{MONTHS[selectedMonthIndex]} {selectedYear}</span>
        <ChevronDown size={16} className={`month-picker-chevron ${open ? 'open' : ''}`} />
      </button>

      {open && (
        <>
          {createPortal(<div className="popover-backdrop" aria-hidden="true" onClick={() => setOpen(false)} />, document.body)}
          <div className="month-wheel-popover" role="dialog" aria-label="Выбор месяца и года">
          <div className="month-wheel-header">
            <button type="button" className="month-wheel-action subtle" onClick={jumpToCurrentMonth}>
              Текущий
            </button>
            <strong>Период</strong>
            <button type="button" className="month-wheel-action" onClick={() => setOpen(false)}>
              Готово
            </button>
          </div>
          <div className="month-wheel-drums">
            <div className="wheel-highlight" aria-hidden="true" />
            <WheelColumn
              items={MONTHS}
              selectedIndex={selectedMonthIndex}
              onSelect={(idx) => emit(selectedYear, idx)}
              ariaLabel="Месяц"
            />
            <WheelColumn
              items={years}
              selectedIndex={selectedYearIndex}
              onSelect={(idx) => emit(Number(years[idx]), selectedMonthIndex)}
              ariaLabel="Год"
            />
          </div>
          </div>
        </>
      )}
    </div>
  )
}
