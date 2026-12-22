import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { convertCurrency, mergeAvailableRates, type Rates, type SupportedCurrency } from './rates'

export type { SupportedCurrency } from './rates'
type CurrencyContextValue = {
  currency: SupportedCurrency
  setCurrency: (currency: SupportedCurrency) => void
  rates: Rates
  ratesDate: string
  ratesLoading: boolean
  rateError: string
  refreshRates: () => Promise<void>
  convert: (amount: number, from: string, to?: SupportedCurrency) => number | null
  format: (amount: number, from: string, to?: SupportedCurrency) => string
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null)
const choices: SupportedCurrency[] = ['USD', 'EUR', 'VND', 'RUB']
const labels: Record<SupportedCurrency, string> = { USD: 'USD', EUR: 'EUR', VND: 'VND', RUB: 'RUB' }
const ratesStorageKey = 'family-budget-exchange-rates'

type StoredRates = { rates: Rates; date: string }

function loadStoredRates(): StoredRates {
  try {
    const stored = localStorage.getItem(ratesStorageKey)
    if (!stored) return { rates: { USD: 1 }, date: '' }
    const parsed = JSON.parse(stored) as StoredRates
    const rates = Object.fromEntries(Object.entries(parsed.rates ?? {}).filter(([code, rate]) => choices.includes(code as SupportedCurrency) && typeof rate === 'number' && Number.isFinite(rate) && rate > 0)) as Rates
    return { rates: { ...rates, USD: 1 }, date: typeof parsed.date === 'string' ? parsed.date : '' }
  } catch {
    return { rates: { USD: 1 }, date: '' }
  }
}

function storeRates(rates: Rates, date: string) {
  try {
    localStorage.setItem(ratesStorageKey, JSON.stringify({ rates, date } satisfies StoredRates))
  } catch {
    // The application can still convert using the in-memory rates.
  }
}

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrencyState] = useState<SupportedCurrency>(() => {
    const saved = localStorage.getItem('family-budget-display-currency')
    return choices.includes(saved as SupportedCurrency) ? saved as SupportedCurrency : 'VND'
  })
  const [storedRates] = useState(loadStoredRates)
  const [rates, setRates] = useState<Rates>(storedRates.rates)
  const [ratesDate, setRatesDate] = useState(storedRates.date)
  const ratesRef = useRef(storedRates.rates)
  const [ratesLoading, setRatesLoading] = useState(false)
  const [rateError, setRateError] = useState('')

  const setCurrency = useCallback((value: SupportedCurrency) => {
    setCurrencyState(value)
    localStorage.setItem('family-budget-display-currency', value)
  }, [])

  const refreshRates = useCallback(async () => {
    setRatesLoading(true); setRateError('')
    const updated: Rates = { USD: 1 }
    let latestDate = ''
    try {
      const results = await Promise.allSettled(choices.filter((item) => item !== 'USD').map(async (quote) => {
        const response = await fetch(`https://api.frankfurter.dev/v2/rate/usd/${quote.toLowerCase()}`)
        if (!response.ok) throw new Error(`${quote}: HTTP ${response.status}`)
        const payload = await response.json() as { rate: number; date: string }
        if (!Number.isFinite(payload.rate) || payload.rate <= 0) throw new Error(`${quote}: некорректный курс`)
        updated[quote] = payload.rate
        if (!latestDate || payload.date > latestDate) latestDate = payload.date
      }))
      const failures = results.filter((result) => result.status === 'rejected')
      if (Object.keys(updated).length > 1) {
        const resolvedRates = mergeAvailableRates(ratesRef.current, updated)
        ratesRef.current = resolvedRates
        setRates(resolvedRates); setRatesDate(latestDate); storeRates(resolvedRates, latestDate)
        setRateError(failures.length ? `Нет курса ${failures.length} валют. Отображены доступные курсы.` : '')
      } else setRateError('Курсы не загрузились. Отображены последние доступные значения.')
    } catch {
      setRateError('Не удалось обновить курсы. Отображены последние доступные значения.')
    } finally {
      setRatesLoading(false)
    }
  }, [])

  useEffect(() => { void refreshRates() }, [refreshRates])

  const convert = useCallback((amount: number, from: string, to = currency): number | null => {
    return convertCurrency(amount, from, to, rates)
  }, [currency, rates])
  const format = useCallback((amount: number, from: string, to = currency) => {
    const converted = convert(amount, from, to)
    if (converted === null) return `${new Intl.NumberFormat('ru-RU').format(amount)} ${from}`
    try { return new Intl.NumberFormat('ru-RU', { style: 'currency', currency: to, maximumFractionDigits: to === 'VND' ? 0 : 2 }).format(converted) }
    catch { return `${new Intl.NumberFormat('ru-RU').format(converted)} ${to}` }
  }, [convert, currency])

  const value = useMemo(() => ({ currency, setCurrency, rates, ratesDate, ratesLoading, rateError, refreshRates, convert, format }), [currency, setCurrency, rates, ratesDate, ratesLoading, rateError, refreshRates, convert, format])
  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>
}

export function useDisplayCurrency() {
  const value = useContext(CurrencyContext)
  if (!value) throw new Error('CurrencyProvider is missing')
  return value
}

export function currencyName(code: string) { return labels[code as SupportedCurrency] ?? code }
