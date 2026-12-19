type TransactionCategory = { id: string; name: string }

export type TransactionTypeFilter = 'all' | 'expense' | 'income'

export function transactionTypeFilter(value: string | null): TransactionTypeFilter {
  return value === 'expense' || value === 'income' ? value : 'all'
}

export function matchesTransactionType(type: string, filter: TransactionTypeFilter): boolean {
  return filter === 'all' || type === filter || (filter === 'income' && type === 'refund')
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
