import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type SupportedCurrency = 'USD' | 'EUR' | 'VND' | 'RUB'
type Rates = Partial<Record<SupportedCurrency, number>>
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

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrencyState] = useState<SupportedCurrency>(() => {
    const saved = localStorage.getItem('family-budget-display-currency')
    return choices.includes(saved as SupportedCurrency) ? saved as SupportedCurrency : 'VND'
  })
  const [rates, setRates] = useState<Rates>({ USD: 1 })
  const [ratesDate, setRatesDate] = useState('')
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
    const results = await Promise.allSettled(choices.filter((item) => item !== 'USD').map(async (quote) => {
      const response = await fetch(`https://api.frankfurter.dev/v2/rate/usd/${quote.toLowerCase()}`)
      if (!response.ok) throw new Error(`${quote}: HTTP ${response.status}`)
      const payload = await response.json() as { rate: number; date: string }
      if (!Number.isFinite(payload.rate) || payload.rate <= 0) throw new Error(`${quote}: некорректный курс`)
      updated[quote] = payload.rate
      if (!latestDate || payload.date < latestDate) latestDate = payload.date
    }))
    const failures = results.filter((result) => result.status === 'rejected')
    if (Object.keys(updated).length > 1) {
      setRates(updated); setRatesDate(latestDate); setRateError(failures.length ? `Нет курса ${failures.length} валют. Отображены доступные курсы.` : '')
    } else setRateError('Курсы не загрузились. Попробуйте обновить их позже.')
    setRatesLoading(false)
  }, [])

  useEffect(() => { void refreshRates() }, [refreshRates])

  const convert = useCallback((amount: number, from: string, to = currency): number | null => {
    if (from === to) return amount
    const fromRate = rates[from as SupportedCurrency]
    const toRate = rates[to]
    if (!fromRate || !toRate) return null
    return amount / fromRate * toRate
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
