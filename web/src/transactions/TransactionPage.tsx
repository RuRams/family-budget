import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CalendarClock, LoaderCircle, Pencil, Plus, RefreshCw, Wallet } from 'lucide-react'
import type { RecordModel } from 'pocketbase'
import { pocketbase } from '../lib/pocketbase'
import { useAuth } from '../auth/AuthContext'
import { useHousehold } from '../household/HouseholdContext'
import { useDisplayCurrency } from '../currency/CurrencyContext'
import { createFamilyNotification } from '../notifications/createFamilyNotification'

type WalletRecord = RecordModel & { name: string; currency: string; household: string; is_active: boolean }
type CategoryRecord = RecordModel & { name: string; operation_type: 'expense' | 'income'; household: string }
type TransactionRecord = RecordModel & { title: string; amount: number; currency: string; type: string; occurred_at: string; description?: string; category?: string; wallet?: string; created_by: string }
type ShoppingProduct = RecordModel & { name: string; unit_price?: number; quantity: number; unit: string; currency: string; store?: string }
const defaultCategories = [
  ['Продукты', 'expense'], ['Квартплата и коммунальные услуги', 'expense'], ['Развлечения', 'expense'], ['Вкусности и кафе', 'expense'],
  ['Транспорт', 'expense'], ['Телефон и интернет', 'expense'], ['Подписки', 'expense'], ['Сигареты', 'expense'], ['Алкоголь', 'expense'],
  ['Здоровье и лекарства', 'expense'], ['Дом и быт', 'expense'], ['Одежда', 'expense'], ['Подарки', 'expense'], ['Путешествия', 'expense'], ['Прочее', 'expense'],
  ['Зарплата', 'income'], ['Дополнительный доход', 'income'], ['Подарки', 'income'], ['Кэшбэк', 'income'], ['Прочие доходы', 'income'],
] as const

const isoLocalInput = (date = new Date()) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)

export function TransactionPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { record } = useAuth()
  const { household } = useHousehold()
  const householdId = household?.id
  const { currency, format, convert } = useDisplayCurrency()
  const [wallets, setWallets] = useState<WalletRecord[]>([])
  const [categories, setCategories] = useState<CategoryRecord[]>([])
  const [products, setProducts] = useState<ShoppingProduct[]>([])
  const [transactions, setTransactions] = useState<TransactionRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState<TransactionRecord | null>(null)
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [kind, setKind] = useState<'expense' | 'income'>('expense')
  const [wallet, setWallet] = useState('')
  const [category, setCategory] = useState('')
  const [occurredAt, setOccurredAt] = useState(isoLocalInput())
  const [description, setDescription] = useState('')

  const refresh = useCallback(async () => {
    if (!householdId) { setLoading(false); return }
    setError('')
    try {
      const householdFilter = pocketbase.filter('household = {:household}', { household: householdId })
      const [loadedWallets, loadedCategories, loadedTransactions, loadedProducts] = await Promise.all([
        pocketbase.collection<WalletRecord>('wallets').getFullList(),
        pocketbase.collection<CategoryRecord>('categories').getFullList({ filter: householdFilter, sort: 'sort_order,name' }),
        pocketbase.collection<TransactionRecord>('transactions').getList(1, 100, { filter: householdFilter, sort: '-occurred_at' }),
        pocketbase.collection<ShoppingProduct>('shopping_items').getFullList(),
      ])
      let availableCategories = loadedCategories
      if (availableCategories.length === 0) {
        await Promise.all(defaultCategories.map(([name, operation_type], index) => pocketbase.collection('categories').create({
          household: householdId, name, operation_type, is_default: true, sort_order: index, icon: '', color: '',
        })))
        availableCategories = await pocketbase.collection<CategoryRecord>('categories').getFullList({ filter: householdFilter, sort: 'sort_order,name' })
      }
      const activeWallets = loadedWallets.filter((item) => item.is_active)
      setWallets(activeWallets); setCategories(availableCategories); setTransactions(loadedTransactions.items); setProducts(loadedProducts)
      const requestedWallet = new URLSearchParams(window.location.search).get('wallet')
      setWallet((current) => activeWallets.some((item) => item.id === requestedWallet) ? requestedWallet! : activeWallets.some((item) => item.id === current) ? current : activeWallets[0]?.id || '')
    } catch (reason) {
      setError(describeError(reason, 'Не удалось загрузить данные. Возможно, сервер ещё не получил правила доступа.'))
    } finally { setLoading(false) }
  }, [householdId])

  useEffect(() => { void refresh() }, [refresh])

  useEffect(() => {
    const requestedId = searchParams.get('edit')
    const item = requestedId ? transactions.find((transaction) => transaction.id === requestedId) : undefined
    if (!item) return
    startEdit(item)
    const next = new URLSearchParams(searchParams)
    next.delete('edit')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams, transactions])

  function startEdit(item: TransactionRecord) {
    setEditing(item); setTitle(item.title); setAmount(String(item.amount)); setKind(item.type === 'income' ? 'income' : 'expense')
    setWallet(item.wallet ?? ''); setCategory(item.category ?? '')
    setOccurredAt(isoLocalInput(new Date(item.occurred_at))); setDescription(item.description ?? '')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function resetForm() {
    setEditing(null); setTitle(''); setAmount(''); setKind('expense'); setCategory(''); setDescription(''); setOccurredAt(isoLocalInput())
  }

  function selectProduct(productId: string) {
    const product = products.find((item) => item.id === productId)
    if (!product) return
    setTitle(product.name)
    const productCategory = categories.find((item) => item.operation_type === 'expense' && item.name === 'Продукты')
    setCategory(productCategory?.id ?? '')
    if (product.unit_price != null) {
      const total = Number(product.unit_price) * Number(product.quantity || 1)
      const walletCurrency = wallets.find((item) => item.id === wallet)?.currency || household?.base_currency || product.currency
      const converted = convert(total, product.currency, walletCurrency as 'USD' | 'EUR' | 'VND' | 'RUB')
      if (converted !== null) setAmount(String(Number(converted.toFixed(2))))
    }
    setKind('expense')
  }

  async function saveTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!household || !record) return
    setBusy(true); setError(''); setNotice('')
    try {
      const now = new Date().toISOString()
      const payload = {
        household: household.id, client_uuid: editing?.client_uuid || crypto.randomUUID(), created_by: editing?.created_by || record.id,
        paid_by: record.id, type: kind, title: title.trim(), amount: Number(amount), currency: wallets.find((item) => item.id === wallet)?.currency || household.base_currency,
        category: category || '', wallet: wallet || '', is_shared: true, occurred_at: new Date(occurredAt).toISOString(),
        client_created_at: editing?.client_created_at || now, client_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || household.timezone,
        description: description.trim(), client_version: Number(editing?.client_version || 0) + 1,
      }
      if (editing) await pocketbase.collection('transactions').update(editing.id, payload)
      else await pocketbase.collection('transactions').create(payload)
      void createFamilyNotification({
        household: household.id, actorId: record.id, actorName: record.display_name || record.email || 'Участник',
        eventType: kind === 'income' ? 'income' : 'expense',
        title: `${editing ? 'Изменена' : 'Добавлена'} ${kind === 'income' ? 'доходная операция' : 'расходная операция'}`,
        body: `${title.trim()} · ${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(Number(amount))} ${wallets.find((item) => item.id === wallet)?.currency || household.base_currency}`,
        link: '/transactions',
      })
      setNotice(editing ? 'Изменения сохранены. В истории операции появится отметка «Изменено».' : 'Операция добавлена.')
      resetForm(); await refresh()
    } catch (reason) { setError(describeError(reason, 'Не удалось сохранить операцию.')) }
    finally { setBusy(false) }
  }

  if (!household) return <div className="section-page"><div className="page-heading"><div><div className="eyebrow">СЕМЕЙНЫЙ БЮДЖЕТ</div><h1>Операции</h1><p>Сначала создайте семью в разделе «Семья».</p></div></div></div>

  return <div className="section-page transaction-page">
    <div className="page-heading"><div><div className="eyebrow">УЧЁТ СЕМЕЙНЫХ ФИНАНСОВ</div><h1>Операции</h1><p>Добавляйте расходы и доходы за любую дату, включая прошлые.</p></div><button className="icon-button" type="button" aria-label="Обновить" onClick={() => void refresh()}><RefreshCw size={17} /></button></div>
    {error && <div className="form-message error-message" role="alert">{error}</div>}{notice && <div className="form-message success-message" role="status">{notice}</div>}
    {wallets.length === 0 && <section className="panel wallet-create-card"><div className="panel-heading"><div><h2><Wallet size={17} /> Создайте первый счёт</h2><p>Выберите валюту счёта в разделе «Кошельки».</p></div><a className="primary-button" href="/wallets"><Plus size={16} />Добавить счёт</a></div></section>}
    <section className="panel transaction-history"><div className="panel-heading"><div><h2>История операций</h2><p>{transactions.length} записей · последние 100 · суммы в {currency}</p></div></div>{loading ? <div className="household-loading"><LoaderCircle size={20} className="spin" />Загружаем…</div> : transactions.length === 0 ? <div className="empty-list"><strong>Операций пока нет</strong><span>Добавьте первую операцию в форме выше.</span></div> : <div className="transaction-table">{transactions.map((item) => <article className="transaction-history-row" key={item.id}><div className={`transaction-icon ${item.type === 'income' ? 'tone-green' : 'tone-orange'}`}>{item.type === 'income' ? '↗' : '−'}</div><div className="transaction-copy"><strong>{item.title}{item.updated > item.created && <span className="edited-tag">Изменено</span>}</strong><small>{new Date(item.occurred_at).toLocaleString('ru-RU')} · {wallets.find((w) => w.id === item.wallet)?.name || 'Кошелёк'}{item.description ? ` · ${item.description}` : ''}</small></div><b className={`transaction-amount ${item.type === 'income' ? 'income-text' : ''}`}>{item.type === 'income' ? '+' : '−'}{format(item.amount, item.currency)}</b><button className="icon-button" type="button" aria-label={`Изменить ${item.title}`} onClick={() => startEdit(item)}><Pencil size={15} /></button></article>)}</div>}</section>
    {wallets.length > 0 && <form className="panel transaction-form" onSubmit={saveTransaction}>
      <div className="panel-heading"><div><h2>{editing ? 'Изменить операцию' : 'Новая операция'}</h2><p>Дата и время операции указываются отдельно от момента ввода.</p></div>{editing && <button type="button" className="secondary-button" onClick={resetForm}>Отмена</button>}</div>
      <div className="transaction-type-switch"><button type="button" className={kind === 'expense' ? 'selected expense-selected' : ''} onClick={() => { setKind('expense'); setCategory('') }}>Расход</button><button type="button" className={kind === 'income' ? 'selected income-selected' : ''} onClick={() => { setKind('income'); setCategory('') }}>Доход</button></div>
      {kind === 'expense' && products.length > 0 && <label className="field-label transaction-product-picker">Товар из списка покупок<select defaultValue="" onChange={(event) => selectProduct(event.target.value)}><option value="">Не выбирать товар</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name}{product.store ? ` · ${product.store}` : ''}</option>)}</select></label>}
      <div className="transaction-fields"><label className="field-label">Название<input required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={kind === 'expense' ? 'Например, продукты' : 'Например, зарплата'} /></label><label className="field-label">Сумма ({wallets.find((item) => item.id === wallet)?.currency || household.base_currency})<input required type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></label><label className="field-label">Кошелёк<select required value={wallet} onChange={(e) => setWallet(e.target.value)}>{wallets.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.currency}</option>)}</select></label><label className="field-label">Категория<select value={category} onChange={(e) => setCategory(e.target.value)}><option value="">Без категории</option>{categories.filter((item) => item.operation_type === kind).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="field-label"><span><CalendarClock size={13} /> Дата и время</span><input required type="datetime-local" value={occurredAt} onChange={(e) => setOccurredAt(e.target.value)} /></label><label className="field-label">Комментарий<input maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Необязательно" /></label></div>
      <button className="primary-button transaction-submit" disabled={busy}>{busy ? <LoaderCircle size={16} className="spin" /> : editing ? <Pencil size={16} /> : <Plus size={16} />}{busy ? 'Сохраняем…' : editing ? 'Сохранить изменения' : 'Добавить операцию'}</button>
    </form>}
  </div>
}

function describeError(reason: unknown, fallback: string) {
  if (reason && typeof reason === 'object' && 'status' in reason && reason.status === 0) return 'Нет соединения с сервером PocketBase.'
  if (reason && typeof reason === 'object' && 'response' in reason) {
    const response = reason.response as { message?: string; data?: Record<string, { message?: string }> }
    return Object.values(response.data ?? {}).find((field) => field?.message)?.message ?? response.message ?? fallback
  }
  return reason instanceof Error ? reason.message : fallback
}
