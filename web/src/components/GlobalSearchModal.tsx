import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRightLeft, ChefHat, LoaderCircle, Search, ShoppingBasket, Tags, Wallet, X } from 'lucide-react'
import type { RecordModel } from 'pocketbase'
import { pocketbase } from '../lib/pocketbase'
import { useHousehold } from '../household/HouseholdContext'
import { useDisplayCurrency, type SupportedCurrency } from '../currency/CurrencyContext'

type SearchResult = {
  id: string
  kind: 'Операция' | 'Покупка' | 'Кошелёк' | 'Категория' | 'Рецепт' | 'Раздел'
  title: string
  subtitle?: string
  path: string
}

const QUICK_SECTIONS: SearchResult[] = [
  { id: 'sec-overview', kind: 'Раздел', title: 'Обзор', subtitle: 'Сводка и графики', path: '/' },
  { id: 'sec-transactions', kind: 'Раздел', title: 'Операции', subtitle: 'Расходы и доходы', path: '/transactions' },
  { id: 'sec-shopping', kind: 'Раздел', title: 'Покупки', subtitle: 'Список покупок', path: '/shopping' },
  { id: 'sec-recipes', kind: 'Раздел', title: 'Рецепты', subtitle: 'Семейные рецепты', path: '/recipes' },
  { id: 'sec-categories', kind: 'Раздел', title: 'Категории', subtitle: 'Категории продуктов', path: '/categories' },
  { id: 'sec-wallets', kind: 'Раздел', title: 'Кошельки', subtitle: 'Счета и остатки', path: '/wallets' },
  { id: 'sec-settings', kind: 'Раздел', title: 'Настройки', subtitle: 'Темы и профиль', path: '/settings' },
]

export function GlobalSearchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const { household } = useHousehold()
  const { format } = useDisplayCurrency()
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [items, setItems] = useState<SearchResult[]>([])

  useEffect(() => {
    if (!open) return
    setQuery('')
    window.setTimeout(() => inputRef.current?.focus(), 20)

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  useEffect(() => {
    if (!open || !household?.id) {
      setItems([])
      return
    }
    let cancelled = false
    setLoading(true)
    const filter = pocketbase.filter('household = {:household}', { household: household.id })

    Promise.all([
      pocketbase.collection<RecordModel & { title: string; amount: number; currency: string; type: string; occurred_at: string; description?: string }>('transactions').getFullList({ filter, sort: '-occurred_at' }).catch(() => []),
      pocketbase.collection<RecordModel & { name: string; unit_price?: number; quantity?: number; unit?: string; currency?: string; notes?: string }>('shopping_items').getFullList({ filter }).catch(() => []),
      pocketbase.collection<RecordModel & { name: string; currency: string }>('wallets').getFullList({ filter }).catch(() => []),
      pocketbase.collection<RecordModel & { name: string; operation_type: string }>('categories').getFullList({ filter }).catch(() => []),
      pocketbase.collection<RecordModel & { title?: string; name?: string }>('recipes').getFullList({ filter }).catch(() => []),
    ]).then(([txs, products, wallets, categories, recipes]) => {
      if (cancelled) return
      const mapped: SearchResult[] = [
        ...txs.map((tx) => ({
          id: `tx-${tx.id}`,
          kind: 'Операция' as const,
          title: tx.title,
          subtitle: `${tx.type === 'income' ? '+' : '−'}${format(tx.amount, tx.currency as SupportedCurrency)} · ${new Date(tx.occurred_at).toLocaleDateString('ru-RU')}${tx.description ? ` · ${tx.description}` : ''}`,
          path: `/transactions?edit=${encodeURIComponent(tx.id)}`,
        })),
        ...products.map((item) => ({
          id: `prod-${item.id}`,
          kind: 'Покупка' as const,
          title: item.name,
          subtitle: item.unit_price ? `${format(item.unit_price, (item.currency || 'RUB') as SupportedCurrency)}${item.notes ? ` · ${item.notes}` : ''}` : item.notes || 'Список покупок',
          path: '/shopping',
        })),
        ...wallets.map((wallet) => ({
          id: `wal-${wallet.id}`,
          kind: 'Кошелёк' as const,
          title: wallet.name,
          subtitle: `Валюта: ${wallet.currency}`,
          path: '/wallets',
        })),
        ...categories.map((cat) => ({
          id: `cat-${cat.id}`,
          kind: 'Категория' as const,
          title: cat.name,
          subtitle: cat.operation_type === 'income' ? 'Категория доходов' : 'Категория расходов',
          path: '/transactions',
        })),
        ...recipes.map((recipe) => ({
          id: `rec-${recipe.id}`,
          kind: 'Рецепт' as const,
          title: recipe.title || recipe.name || 'Рецепт',
          subtitle: 'Рецепты семьи',
          path: '/recipes',
        })),
      ]
      setItems(mapped)
    }).finally(() => {
      if (!cancelled) setLoading(false)
    })

    return () => {
      cancelled = true
    }
  }, [open, household?.id, format])

  if (!open) return null

  const normalized = query.trim().toLocaleLowerCase('ru-RU')
  const searchWords = normalized.split(/\s+/).filter(Boolean)
  const filtered = searchWords.length
    ? [...items, ...QUICK_SECTIONS]
      .filter((item) => {
        const haystack = `${item.title} ${item.subtitle || ''} ${item.kind}`.toLocaleLowerCase('ru-RU')
        return searchWords.every((word) => haystack.includes(word))
      })
      .slice(0, 24)
    : [...QUICK_SECTIONS, ...items.slice(0, 8)]

  function renderIcon(kind: SearchResult['kind']) {
    if (kind === 'Операция') return <ArrowRightLeft size={15} />
    if (kind === 'Покупка') return <ShoppingBasket size={15} />
    if (kind === 'Кошелёк') return <Wallet size={15} />
    if (kind === 'Категория') return <Tags size={15} />
    if (kind === 'Рецепт') return <ChefHat size={15} />
    return <Search size={15} />
  }

  return (
    <>
      <div className="popover-backdrop" aria-hidden="true" onClick={onClose} />
      <div className="global-search-modal" role="dialog" aria-label="Поиск по приложению">
        <div className="global-search-input-row">
          <Search size={17} className="global-search-icon" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Поиск по операциям, продуктам, счетам, категориям…"
            aria-label="Поисковый запрос"
          />
          {loading && <LoaderCircle size={16} className="spin" />}
          <button type="button" className="icon-button" aria-label="Закрыть поиск" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="global-search-results">
          {filtered.length === 0 ? (
            <div className="global-search-empty">Ничего не найдено по запросу «{query}»</div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                className="global-search-item"
                onClick={() => {
                  navigate(item.path)
                  onClose()
                }}
              >
                <span className="global-search-item-icon">{renderIcon(item.kind)}</span>
                <span className="global-search-item-copy">
                  <strong>{item.title}</strong>
                  {item.subtitle && <small>{item.subtitle}</small>}
                </span>
                <span className="global-search-kind">{item.kind}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </>
  )
}
