type TransactionCategory = { id: string; name: string }

export type TransactionTypeFilter = 'all' | 'expense' | 'income'

export function transactionTypeFilter(value: string | null): TransactionTypeFilter {
  return value === 'expense' || value === 'income' ? value : 'all'
}

export function matchesTransactionType(type: string, filter: TransactionTypeFilter): boolean {
  return filter === 'all' || type === filter || (filter === 'income' && type === 'refund')
}

export function localTransactionDayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function latestTransactionDayKey(items: readonly { occurred_at: string }[], now = new Date()): string | undefined {
  const today = localTransactionDayKey(now)
  let latestPast: string | undefined
  let latestFuture: string | undefined
  for (const item of items) {
    const date = new Date(item.occurred_at)
    if (Number.isNaN(date.getTime())) continue
    const day = localTransactionDayKey(date)
    if (day <= today && (!latestPast || day > latestPast)) latestPast = day
    if (day > today && (!latestFuture || day > latestFuture)) latestFuture = day
  }
  return latestPast ?? latestFuture
}

export function limitTransactionsWithDay<T extends { occurred_at: string }>(items: readonly T[], limit: number, day?: string): T[] {
  return items.filter((item, index) => index < limit || (day !== undefined && localTransactionDayKey(new Date(item.occurred_at)) === day))
}

export function visibleGroupTransactions<T extends { id: string }>(
  items: readonly T[],
  previewIds: ReadonlySet<string>,
  expanded?: boolean,
): readonly T[] {
  if (expanded === true) return items
  if (expanded === false) return []
  return items.filter((item) => previewIds.has(item.id))
}

export function isCurrencyExchangeTransaction(
  transaction: { category?: string; title: string },
  categories: readonly TransactionCategory[],
) {
  return transaction.title.toLocaleLowerCase('ru-RU').includes('обмен')
    || categories.some((category) => category.id === transaction.category && category.name === 'Обмен валюты')
}

export const DISTINCT_CATEGORY_COLORS = [
  '#0088ff',
  '#00c709',
  '#ff8d28',
  '#cb30e0',
  '#ff383c',
  '#14b8a6',
  '#eab308',
  '#6366f1',
  '#ec4899',
  '#84cc16',
  '#06b6d4',
  '#f97316',
  '#8b5cf6',
  '#e11d48',
  '#10b981',
] as const

export function fixedDashboardCategoryColor(name: string): string | undefined {
  const lower = name.toLocaleLowerCase('ru-RU')
  if (lower.includes('квартплат')) return '#eab308'
  if (lower.includes('продукт')) return '#00c709'
  if (lower.includes('дом') && lower.includes('быт')) return '#0088ff'
  if (lower.includes('вкусност')) return '#ff2d55'
  return undefined
}

export function defaultWalletId<T extends { id: string; currency: string }>(wallets: readonly T[]): string {
  return wallets.find((wallet) => wallet.currency === 'VND')?.id ?? wallets[0]?.id ?? ''
}

export function pickDistinctCategoryColor(
  preferredColor: string | undefined,
  usedColors: Set<string>,
  fallbackIndex: number,
): string {
  const normalized = preferredColor?.trim().toLowerCase()
  if (normalized && !usedColors.has(normalized)) {
    usedColors.add(normalized)
    return preferredColor!.trim()
  }
  const available = DISTINCT_CATEGORY_COLORS.find((color) => !usedColors.has(color.toLowerCase()))
  const chosen = available ?? DISTINCT_CATEGORY_COLORS[fallbackIndex % DISTINCT_CATEGORY_COLORS.length]
  usedColors.add(chosen.toLowerCase())
  return chosen
}

export function excludeCurrencyExchanges<T extends { category?: string; title: string }>(
  transactions: readonly T[],
  categories: readonly TransactionCategory[],
): T[] {
  return transactions.filter((transaction) => !isCurrencyExchangeTransaction(transaction, categories))
}
