import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CalendarClock, ChevronDown } from 'lucide-react'
import { WheelColumn } from './MonthWheelPicker'

const SHORT_MONTHS = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'] as const
const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'))

type DateTimeWheelPickerProps = {
  value: string // YYYY-MM-DDTHH:mm
  onChange: (value: string) => void
}

function parseLocalDateTime(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value)
  if (!match) {
    const now = new Date()
    return {
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate(),
      hour: now.getHours(),
      minute: now.getMinutes(),
    }
  }
  return {
    year: Number(match[1]),
    month: Math.min(12, Math.max(1, Number(match[2]))),
    day: Math.min(31, Math.max(1, Number(match[3]))),
    hour: Math.min(23, Math.max(0, Number(match[4]))),
    minute: Math.min(59, Math.max(0, Number(match[5]))),
  }
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate()
}

export function DateTimeWheelPicker({ value, onChange }: DateTimeWheelPickerProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const parsed = parseLocalDateTime(value)
  const currentYear = new Date().getFullYear()
  const minYear = Math.min(currentYear - 10, parsed.year - 2)
  const maxYear = Math.max(currentYear + 5, parsed.year + 2)
  const years = Array.from({ length: maxYear - minYear + 1 }, (_, i) => String(minYear + i))

  const maxDay = daysInMonth(parsed.year, parsed.month)
  const days = Array.from({ length: maxDay }, (_, i) => String(i + 1).padStart(2, '0'))
  const clampedDay = Math.min(parsed.day, maxDay)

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

  function emit(year: number, month: number, day: number, hour: number, minute: number) {
    const safeDay = Math.min(day, daysInMonth(year, month))
    onChange(
      `${year}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    )
  }

  function setNow() {
    const now = new Date()
    emit(now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes())
  }

  const formattedLabel = `${String(clampedDay).padStart(2, '0')} ${SHORT_MONTHS[parsed.month - 1].toLowerCase()} ${parsed.year}, ${String(parsed.hour).padStart(2, '0')}:${String(parsed.minute).padStart(2, '0')}`

  return (
    <div className="datetime-wheel-root" ref={containerRef}>
      <button
        type="button"
        className="datetime-wheel-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Выбрать дату и время"
        onClick={() => setOpen((prev) => !prev)}
      >
        <CalendarClock size={15} className="datetime-trigger-icon" />
        <span>{formattedLabel}</span>
        <ChevronDown size={15} className={`month-picker-chevron ${open ? 'open' : ''}`} />
      </button>

      {open && (
        <>
          {createPortal(<div className="popover-backdrop" aria-hidden="true" onClick={() => setOpen(false)} />, document.body)}
          <div className="month-wheel-popover datetime-wheel-popover" role="dialog" aria-label="Выбор даты и времени">
          <div className="month-wheel-header">
            <button type="button" className="month-wheel-action subtle" onClick={setNow}>
              Сейчас
            </button>
            <strong>Дата и время</strong>
            <button type="button" className="month-wheel-action" onClick={() => setOpen(false)}>
              Готово
            </button>
          </div>
          <div className="month-wheel-drums datetime-wheel-drums">
            <div className="wheel-highlight" aria-hidden="true" />
            <WheelColumn
              items={days}
              selectedIndex={clampedDay - 1}
              onSelect={(idx) => emit(parsed.year, parsed.month, idx + 1, parsed.hour, parsed.minute)}
              ariaLabel="День"
            />
            <WheelColumn
              items={SHORT_MONTHS}
              selectedIndex={parsed.month - 1}
              onSelect={(idx) => emit(parsed.year, idx + 1, clampedDay, parsed.hour, parsed.minute)}
              ariaLabel="Месяц"
            />
            <WheelColumn
              items={years}
              selectedIndex={Math.max(0, years.indexOf(String(parsed.year)))}
              onSelect={(idx) => emit(Number(years[idx]), parsed.month, clampedDay, parsed.hour, parsed.minute)}
              ariaLabel="Год"
            />
            <WheelColumn
              items={HOURS}
              selectedIndex={parsed.hour}
              onSelect={(idx) => emit(parsed.year, parsed.month, clampedDay, idx, parsed.minute)}
              ariaLabel="Часы"
            />
            <WheelColumn
              items={MINUTES}
              selectedIndex={Math.min(11, Math.round(parsed.minute / 5))}
              onSelect={(idx) => emit(parsed.year, parsed.month, clampedDay, parsed.hour, idx * 5)}
              ariaLabel="Минуты"
            />
          </div>
          </div>
        </>
      )}
    </div>
  )
}
