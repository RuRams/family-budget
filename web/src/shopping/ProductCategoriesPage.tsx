import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, LoaderCircle, Package, ShoppingBasket } from 'lucide-react'
import type { RecordModel } from 'pocketbase'
import { Link } from 'react-router-dom'
import { pocketbase } from '../lib/pocketbase'
import { useHousehold } from '../household/HouseholdContext'
import { useDisplayCurrency } from '../currency/CurrencyContext'
import { getProductCategory, productCategories } from './productCategories'

type ShoppingProduct = RecordModel & {
  household: string
  name: string
  photo?: string
  store?: string
  quantity: number
  unit: string
  unit_price?: number
  currency: string
  is_purchased: boolean
  product_category?: string
}
type ShoppingStore = RecordModel & { name: string }

export function ProductCategoriesPage() {
  const { household } = useHousehold()
  const { format } = useDisplayCurrency()
  const [items, setItems] = useState<ShoppingProduct[]>([])
  const [stores, setStores] = useState<ShoppingStore[]>([])
  const [activeCategory, setActiveCategory] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    if (!household?.id) { setItems([]); setStores([]); setLoading(false); return }
    setLoading(true); setError('')
    try {
      const filter = pocketbase.filter('household = {:household}', { household: household.id })
      const [loadedItems, loadedStores] = await Promise.all([
        pocketbase.collection<ShoppingProduct>('shopping_items').getFullList({ filter, sort: 'name' }),
        pocketbase.collection<ShoppingStore>('shopping_stores').getFullList({ filter }),
      ])
      setItems(loadedItems); setStores(loadedStores)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить товары.')
    } finally { setLoading(false) }
  }, [household?.id])

  useEffect(() => { void refresh() }, [refresh])

  const categorizedItems = useMemo(() => items.map((item) => ({ ...item, categoryName: getProductCategory(item.name, item.product_category) })), [items])
  const activeItems = activeCategory ? categorizedItems.filter((item) => item.categoryName === activeCategory) : []

  if (!household) return <div className="section-page"><div className="page-heading"><div><div className="eyebrow">СЕМЕЙНЫЕ ПОКУПКИ</div><h1>Категории товаров</h1><p>Подключите семью, чтобы видеть семейные товары.</p></div></div></div>

  return <div className="section-page product-categories-page">
    <div className="page-heading"><div><div className="eyebrow">КАТАЛОГ ПОКУПОК</div><h1>{activeCategory ?? 'Категории товаров'}</h1><p>{activeCategory ? `${activeItems.length} товаров в категории` : 'Откройте категорию, чтобы посмотреть товары семьи.'}</p></div><button className="icon-button" type="button" onClick={() => void refresh()} aria-label="Обновить категории"><LoaderCircle size={17} className={loading ? 'spin' : ''} /></button></div>
    {error && <div className="form-message error-message" role="alert">{error}</div>}
    {activeCategory ? <>
      <button className="secondary-button product-category-back" type="button" onClick={() => setActiveCategory(null)}><ArrowLeft size={15} />Все категории</button>
      {loading ? <div className="household-loading"><LoaderCircle size={20} className="spin" />Загружаем товары…</div> : activeItems.length === 0 ? <div className="empty-list"><span className="empty-list-icon"><Package size={17} /></span><strong>В этой категории пока нет товаров</strong><span>Добавьте товары в покупках и выберите для них категорию.</span><Link className="secondary-button" to="/shopping"><ShoppingBasket size={15} />Открыть покупки</Link></div> : <div className="product-category-items">{activeItems.map((item) => {
        const store = stores.find((candidate) => candidate.id === item.store)
        const image = item.photo ? pocketbase.getFileUrl(item, item.photo, { thumb: '240x240' }) : ''
        return <article className="product-category-item" key={item.id}>
          {image ? <img src={image} alt="" /> : <span className="product-category-item-placeholder"><Package size={18} /></span>}
          <div className="product-category-item-copy"><strong>{item.name}</strong><small>{item.quantity} {item.unit}{store ? ` · ${store.name}` : ''}{item.is_purchased ? ' · Куплено' : ''}</small></div>
          {item.unit_price ? <b>{format(item.unit_price * item.quantity, item.currency)}</b> : <small>Цена не указана</small>}
        </article>
      })}</div>}
    </> : loading ? <div className="household-loading"><LoaderCircle size={20} className="spin" />Загружаем категории…</div> : <div className="product-category-grid">{productCategories.map(({ name, icon: Icon, color }) => {
      const count = categorizedItems.filter((item) => item.categoryName === name).length
      return <button className="product-category-card" type="button" key={name} onClick={() => setActiveCategory(name)}>
        <span className="product-category-icon" style={{ color, backgroundColor: `${color}18` }}><Icon size={19} /></span>
        <span className="product-category-card-copy"><strong>{name}</strong><small>{count} {count === 1 ? 'товар' : count > 1 && count < 5 ? 'товара' : 'товаров'}</small></span>
        <span className="product-category-arrow">›</span>
      </button>
    })}</div>}
  </div>
}
