export type SupportedCurrency = 'USD' | 'EUR' | 'VND' | 'RUB'
export type Rates = Partial<Record<SupportedCurrency, number>>

export function convertCurrency(amount: number, from: string, to: SupportedCurrency, rates: Rates): number | null {
  if (!Number.isFinite(amount)) return null
  if (from === to) return amount
  const fromRate = rates[from as SupportedCurrency]
  const toRate = rates[to]
  if (!fromRate || !toRate) return null
  const result = amount / fromRate * toRate
  return Number.isFinite(result) ? result : null
}

/** Keeps the last valid quote when a refresh only returns some currencies. */
export function mergeAvailableRates(previous: Rates, updated: Rates): Rates {
  return { ...previous, ...updated, USD: 1 }
}
