import { Fragment, useCallback, useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CalendarClock, ChevronDown, LoaderCircle, Pencil, Plus, RefreshCw, Wallet } from 'lucide-react'
import type { RecordModel } from 'pocketbase'
import { pocketbase } from '../lib/pocketbase'
import { useAuth } from '../auth/AuthContext'
import { useHousehold } from '../household/HouseholdContext'
import { useDisplayCurrency, type SupportedCurrency } from '../currency/CurrencyContext'
import { createFamilyNotification } from '../notifications/createFamilyNotification'
import { formatGroupedNumber, GroupedNumberInput, parseGroupedNumber } from '../components/GroupedNumberInput'
import { DateTimeWheelPicker } from '../components/DateTimeWheelPicker'
import { CustomSelect } from '../components/CustomSelect'
import { CurrencyFlag } from '../components/CurrencyFlag'
import { CategoryIcon } from '../components/CategoryIcon'
import { formatRelativeDate } from './relativeDate'
import { DISTINCT_CATEGORY_COLORS, defaultWalletId, isCurrencyExchangeTransaction, latestTransactionDayKey, limitTransactionsWithDay, localTransactionDayKey, matchesTransactionType, transactionTypeFilter, visibleGroupTransactions, type TransactionTypeFilter } from './transactionUtils'

type WalletRecord = RecordModel & { name: string; currency: SupportedCurrency; household: string; is_active: boolean }
type CategoryRecord = RecordModel & { name: string; operation_type: 'expense' | 'income'; household: string }
type TransactionRecord = RecordModel & { title: string; amount: number; currency: string; type: string; occurred_at: string; description?: string; category?: string; wallet?: string; created_by: string; affects_balance?: boolean }
type ShoppingProduct = RecordModel & { name: string; unit_price?: number; quantity: number; unit: string; currency: string; store?: string }
type TransactionGroupMode = 'day' | 'month'
const defaultCategories = [
  ['Продукты', 'expense'], ['Квартплата и коммунальные услуги', 'expense'], ['Развлечения', 'expense'], ['Вкусности и кафе', 'expense'],
  ['Транспорт', 'expense'], ['Телефон и интернет', 'expense'], ['Подписки', 'expense'], ['Сигареты', 'expense'], ['Алкоголь', 'expense'],
  ['Здоровье и лекарства', 'expense'], ['Дом и быт', 'expense'], ['Одежда', 'expense'], ['Подарки', 'expense'], ['Путешествия', 'expense'], ['Прочее', 'expense'],
  ['Зарплата', 'income'], ['Дополнительный доход', 'income'], ['Подарки', 'income'], ['Кэшбэк', 'income'], ['Прочие доходы', 'income'], ['Обмен валюты', 'income'],
  ['Обмен валюты', 'expense'],
] as const

const isoLocalInput = (date = new Date()) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
const transactionCurrencies: { code: SupportedCurrency; flag: string }[] = [
  { code: 'USD', flag: '🇺🇸' }, { code: 'EUR', flag: '🇪🇺' }, { code: 'VND', flag: '🇻🇳' }, { code: 'RUB', flag: '🇷🇺' },
]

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
  const [transactionCurrency, setTransactionCurrency] = useState<SupportedCurrency | ''>('')
  const [category, setCategory] = useState('')
  const [occurredAt, setOccurredAt] = useState(isoLocalInput())
  const [description, setDescription] = useState('')
  const [affectsBalance, setAffectsBalance] = useState(true)
  const [groupMode, setGroupMode] = useState<TransactionGroupMode>('day')
  const [formOpen, setFormOpen] = useState(false)
  const [expandedGroups, setExpandedGroups] = useState<Map<string, boolean>>(new Map())
  const selectedCurrency = transactionCurrency || wallets.find((item) => item.id === wallet)?.currency || (household?.base_currency as SupportedCurrency | undefined) || 'VND'
  const typeFilter = transactionTypeFilter(searchParams.get('type'))
  const filteredTransactions = transactions.filter((item) => matchesTransactionType(item.type, typeFilter))
  const latestDayKey = latestTransactionDayKey(filteredTransactions)
  const visibleTransactions = limitTransactionsWithDay(filteredTransactions, 100, groupMode === 'day' ? latestDayKey : undefined)
  const groupedTransactions = groupTransactions(visibleTransactions, groupMode)
  const previewIds = new Set(visibleTransactions.slice(0, 3).map((item) => item.id))
  const categoriesById = new Map(categories.map((item) => [item.id, item]))

  function setTypeFilter(filter: TransactionTypeFilter) {
    const next = new URLSearchParams(searchParams)
    if (filter === 'all') next.delete('type')
    else next.set('type', filter)
    setExpandedGroups(new Map())
    setSearchParams(next)
  }

  const refresh = useCallback(async () => {
    if (!householdId) { setLoading(false); return }
    setError('')
    try {
      const householdFilter = pocketbase.filter('household = {:household}', { household: householdId })
      const [loadedWallets, loadedCategories, loadedTransactions, loadedProducts] = await Promise.all([
        pocketbase.collection<WalletRecord>('wallets').getFullList(),
        pocketbase.collection<CategoryRecord>('categories').getFullList({ filter: householdFilter, sort: 'sort_order,name' }),
        pocketbase.collection<TransactionRecord>('transactions').getFullList({ filter: householdFilter, sort: '-occurred_at' }),
        pocketbase.collection<ShoppingProduct>('shopping_items').getFullList(),
      ])
      const categoriesToCreate = loadedCategories.length === 0
        ? defaultCategories
        : defaultCategories.filter(([name, operation_type]) =>
          name === 'Обмен валюты' && !loadedCategories.some((item) => item.name === name && item.operation_type === operation_type))
      let availableCategories = loadedCategories
      if (categoriesToCreate.length > 0) {
        await Promise.all(categoriesToCreate.map(([name, operation_type], index) => pocketbase.collection('categories').create({
          household: householdId, name, operation_type, is_default: true, sort_order: defaultCategories.findIndex(([defaultName, defaultType]) => defaultName === name && defaultType === operation_type), icon: '', color: DISTINCT_CATEGORY_COLORS[index % DISTINCT_CATEGORY_COLORS.length],
        })))
        availableCategories = await pocketbase.collection<CategoryRecord>('categories').getFullList({ filter: householdFilter, sort: 'sort_order,name' })
      }
      const activeWallets = loadedWallets.filter((item) => item.is_active)
      setWallets(activeWallets); setCategories(availableCategories); setTransactions(loadedTransactions); setProducts(loadedProducts)
      const requestedWallet = new URLSearchParams(window.location.search).get('wallet')
      setWallet((current) => activeWallets.some((item) => item.id === requestedWallet) ? requestedWallet! : activeWallets.some((item) => item.id === current) ? current : defaultWalletId(activeWallets))
    } catch (reason) {
      setError(describeError(reason, 'Не удалось загрузить данные. Возможно, сервер ещё не получил правила доступа.'))
    } finally { setLoading(false) }
  }, [householdId])

  useEffect(() => { void refresh() }, [refresh])

  useEffect(() => {
    if (!formOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        resetForm()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [formOpen])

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
    setEditing(item); setTitle(item.title); setAmount(formatGroupedNumber(String(item.amount))); setKind(item.type === 'income' ? 'income' : 'expense')
    setWallet(item.wallet ?? ''); setCategory(item.category ?? '')
    setTransactionCurrency(item.currency as SupportedCurrency)
    setOccurredAt(isoLocalInput(new Date(item.occurred_at))); setDescription(item.description ?? '')
    setAffectsBalance(item.affects_balance !== false)
    setFormOpen(true)
  }

  function resetForm() {
    setEditing(null); setTitle(''); setAmount(''); setKind('expense'); setTransactionCurrency(''); setCategory(''); setDescription(''); setOccurredAt(isoLocalInput()); setAffectsBalance(true)
    setFormOpen(false)
  }

  function openNewTransaction() {
    resetForm()
    const requestedWallet = searchParams.get('wallet')
    setWallet(wallets.some((item) => item.id === requestedWallet) ? requestedWallet! : defaultWalletId(wallets))
    setFormOpen(true)
  }

  function selectProduct(productId: string) {
    const product = products.find((item) => item.id === productId)
    if (!product) return
    setTitle(product.name)
    const productCategory = categories.find((item) => item.operation_type === 'expense' && item.name === 'Продукты')
    setCategory(productCategory?.id ?? '')
    if (product.unit_price != null) {
      const total = Number(product.unit_price) * Number(product.quantity || 1)
      const converted = convert(total, product.currency, selectedCurrency)
      if (converted !== null) setAmount(formatGroupedNumber(String(Number(converted.toFixed(2)))))
    }
    setKind('expense')
  }

  async function saveTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!household || !record) return
    const numericAmount = parseGroupedNumber(amount)
    if (!Number.isFinite(numericAmount) || numericAmount < 0.01) {
      setError('Сумма должна быть не меньше 0,01.')
      setNotice('')
      return
    }
    setBusy(true); setError(''); setNotice('')
    try {
      const now = new Date().toISOString()
      const payload = {
        household: household.id, client_uuid: editing?.client_uuid || crypto.randomUUID(), created_by: editing?.created_by || record.id,
        paid_by: record.id, type: kind, title: title.trim(), amount: numericAmount, currency: selectedCurrency,
        category: category || '', wallet: wallet || '', is_shared: true, occurred_at: new Date(occurredAt).toISOString(),
        affects_balance: affectsBalance,
        client_created_at: editing?.client_created_at || now, client_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || household.timezone,
        description: description.trim(), client_version: Number(editing?.client_version || 0) + 1,
      }
      if (editing) await pocketbase.collection('transactions').update(editing.id, payload)
      else await pocketbase.collection('transactions').create(payload)
      void createFamilyNotification({
        household: household.id, actorId: record.id, actorName: record.display_name || record.email || 'Участник',
        eventType: kind === 'income' ? 'income' : 'expense',
        title: `${editing ? 'Изменена' : 'Добавлена'} ${kind === 'income' ? 'доходная операция' : 'расходная операция'}`,
        body: `${title.trim()} · ${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(numericAmount)} ${selectedCurrency}`,
        link: '/transactions',
      })
      setNotice(editing ? 'Изменения сохранены. В истории операции появится отметка «Изменено».' : 'Операция добавлена.')
      resetForm(); await refresh()
    } catch (reason) { setError(describeError(reason, 'Не удалось сохранить операцию.')) }
    finally { setBusy(false) }
  }

  if (!household) return <div className="section-page"><div className="page-heading"><div><div className="eyebrow">СЕМЕЙНЫЙ БЮДЖЕТ</div><h1>Операции</h1><p>Сначала создайте семью в разделе «Семья».</p></div></div></div>

  return <div className="section-page transaction-page">
    <div className="page-heading">
      <div><h1>Операции</h1></div>
      <div className="transaction-heading-actions">
        <button className="icon-button" type="button" aria-label="Обновить" onClick={() => void refresh()}><RefreshCw size={17} /></button>
        <button className="primary-button transaction-add-button" type="button" onClick={openNewTransaction} disabled={wallets.length === 0}><Plus size={16} />Добавить операцию</button>
      </div>
    </div>
    {error && <div className="form-message error-message" role="alert">{error}</div>}{notice && <div className="form-message success-message" role="status">{notice}</div>}
    {wallets.length === 0 && <section className="panel wallet-create-card"><div className="panel-heading"><div><h2><Wallet size={17} /> Создайте первый счёт</h2><p>Выберите валюту счёта в разделе «Кошельки».</p></div><a className="primary-button" href="/wallets"><Plus size={16} />Добавить счёт</a></div></section>}
    <section className="panel transaction-history">
      <div className="panel-heading transaction-history-heading">
        <div className="transaction-history-title"><h2>История операций</h2><span>{visibleTransactions.length}</span></div>
        <div className="transaction-history-controls">
          <div className="shopping-filter transaction-history-filter" role="group" aria-label="Фильтр операций">
            {([['all', 'Все'], ['expense', 'Расходы'], ['income', 'Доходы']] as const).map(([key, label]) => <button key={key} type="button" className={typeFilter === key ? 'active' : ''} aria-pressed={typeFilter === key} onClick={() => setTypeFilter(key)}>{label}</button>)}
          </div>
          <div className="shopping-filter transaction-group-filter" role="group" aria-label="Разбивка истории операций">
            <button type="button" className={groupMode === 'day' ? 'active' : ''} aria-pressed={groupMode === 'day'} onClick={() => { setExpandedGroups(new Map()); setGroupMode('day') }}>По дням</button>
            <button type="button" className={groupMode === 'month' ? 'active' : ''} aria-pressed={groupMode === 'month'} onClick={() => { setExpandedGroups(new Map()); setGroupMode('month') }}>По месяцам</button>
          </div>
        </div>
      </div>
      {loading ? <div className="household-loading"><LoaderCircle size={20} className="spin" />Загружаем…</div> : visibleTransactions.length === 0 ? <div className="empty-list"><strong>{transactions.length === 0 ? 'Операций пока нет' : 'Нет операций этого типа'}</strong><span>{transactions.length === 0 ? 'Добавьте первую операцию в форме ниже.' : 'Выберите другой фильтр или добавьте операцию.'}</span></div> :
        <div className="transaction-table">
          {groupedTransactions.map(([groupKey, items], index) => {
            const shownItems = visibleGroupTransactions(items, previewIds, expandedGroups.get(groupKey) ?? (groupMode === 'day' && groupKey === latestDayKey ? true : undefined))
            const expanded = shownItems.length === items.length
            const groupLabel = formatTransactionGroup(groupKey, groupMode)
            const year = groupKey.slice(0, 4)
            const previousYear = groupedTransactions[index - 1]?.[0].slice(0, 4)
            return <Fragment key={groupKey}>
            {year !== previousYear && <h3 className="transaction-year-heading">{year} г.</h3>}
            <section className={`transaction-group ${expanded ? 'expanded' : 'collapsed'}`}>
            <button
              type="button"
              className="transaction-group-heading"
              aria-expanded={expanded}
              onClick={() => setExpandedGroups((current) => {
                const next = new Map(current)
                next.set(groupKey, !expanded)
                return next
              })}
            >
              <span className="transaction-group-date"><strong>{groupLabel}</strong></span>
              <span className="transaction-group-summary">
                <span className="transaction-group-summary-details">
                  <small className="transaction-group-count">{items.length} {items.length === 1 ? 'операция' : items.length < 5 ? 'операции' : 'операций'}</small>
                  {shownItems.length > 0 && !expanded && <small className="transaction-group-more">Ещё {items.length - shownItems.length}</small>}
                </span>
                {(() => {
                  const net = items.reduce((sum, item) => {
                    const converted = convert(item.amount, item.currency, currency) ?? 0
                    return sum + (item.type === 'income' || item.type === 'refund' ? converted : item.type === 'expense' ? -converted : 0)
                  }, 0)
                  return <b className={net < 0 ? 'expense-text' : net > 0 ? 'income-text' : ''}>{net < 0 ? '−' : net > 0 ? '+' : ''}{format(Math.abs(net), currency)}</b>
                })()}
                <ChevronDown className="transaction-group-chevron" size={16} />
              </span>
            </button>
            {shownItems.map((item) => <article className="transaction-history-row" key={item.id}>
              {item.category && categoriesById.has(item.category)
                ? <CategoryIcon name={categoriesById.get(item.category)?.name} className="transaction-category-art" />
                : <div className={`transaction-icon ${item.type === 'income' ? 'tone-green' : 'tone-orange'}`}>{item.type === 'income' ? '↗' : '−'}</div>}
              <div className="transaction-copy"><strong>{item.title}{item.updated > item.created && <span className="edited-tag">Изменено</span>}{item.affects_balance === false && <span className="no-balance-tag">{item.type === 'income' ? 'Не суммируется' : 'Без списания'}</span>}</strong><small>{new Date(item.occurred_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })} · {wallets.find((w) => w.id === item.wallet)?.name || 'Кошелёк'}{item.description ? ` · ${item.description}` : ''}</small></div>
              <b className={`transaction-amount ${item.type === 'income' || item.type === 'refund' ? 'income-text' : item.type === 'expense' ? 'expense-text' : ''}`}>{item.type === 'income' || item.type === 'refund' ? '+' : '−'}{format(item.amount, item.currency, isCurrencyExchangeTransaction(item, categories) ? item.currency as SupportedCurrency : undefined)}</b>
              <button className="icon-button" type="button" aria-label={`Изменить ${item.title}`} onClick={() => startEdit(item)}><Pencil size={15} /></button>
            </article>)}
            </section>
            </Fragment>
          })}
        </div>}
    </section>
    {formOpen && wallets.length > 0 && <>
      <button type="button" className="transaction-popover-backdrop" aria-label="Закрыть форму операции" onClick={resetForm} />
      <form className="transaction-form-popover" role="dialog" aria-label={editing ? 'Изменить операцию' : 'Новая операция'} onSubmit={saveTransaction}>
      <div className="panel-heading"><div><h2>{editing ? 'Изменить операцию' : 'Новая операция'}</h2><p>Дата и время операции указываются отдельно от момента ввода.</p></div><button type="button" className="icon-button" aria-label="Закрыть" onClick={resetForm}><Plus className="transaction-close-icon" size={17} /></button></div>
      <div className="transaction-type-switch" data-active={kind}><button type="button" className={kind === 'expense' ? 'selected expense-selected' : ''} onClick={() => { setKind('expense'); setCategory(''); setAffectsBalance(true) }}>Расход</button><button type="button" className={kind === 'income' ? 'selected income-selected' : ''} onClick={() => { setKind('income'); setCategory(''); setAffectsBalance(true) }}>Доход</button></div>
      {kind === 'expense' && products.length > 0 && <div className="field-label transaction-product-picker">Товар из списка покупок<CustomSelect value="" ariaLabel="Товар из списка покупок" onChange={selectProduct} options={[{ value: '', label: 'Не выбирать товар' }, ...products.map((product) => ({ value: product.id, label: product.name }))]} /></div>}
      <div className="transaction-fields"><label className="field-label">Название<input required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={kind === 'expense' ? 'Например, продукты' : 'Например, зарплата'} /></label><label className="field-label">Сумма ({selectedCurrency})<GroupedNumberInput required value={amount} onValueChange={setAmount} /></label><div className="field-label">Валюта<CustomSelect value={selectedCurrency} ariaLabel="Валюта" onChange={(value) => setTransactionCurrency(value as SupportedCurrency)} options={transactionCurrencies.map(({ code }) => ({ value: code, label: code, icon: <CurrencyFlag code={code} /> }))} /></div><div className="field-label">Кошелёк<CustomSelect value={wallet} ariaLabel="Кошелёк" onChange={setWallet} options={wallets.map((item) => ({ value: item.id, label: `${item.name} · ${item.currency}` }))} /></div><div className="field-label">Категория<CustomSelect value={category} ariaLabel="Категория" onChange={setCategory} options={[{ value: '', label: 'Без категории' }, ...categories.filter((item) => item.operation_type === kind).map((item) => ({ value: item.id, label: item.name, icon: <CategoryIcon name={item.name} className="category-select-art" /> }))]} /></div><div className="field-label"><span><CalendarClock size={13} /> Дата и время</span><DateTimeWheelPicker value={occurredAt} onChange={setOccurredAt} /></div><label className="field-label">Комментарий<input maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Необязательно" /></label></div>
      <label className="balance-effect-option"><input type="checkbox" role="switch" checked={kind === 'income' ? !affectsBalance : affectsBalance} onChange={(event) => setAffectsBalance(kind === 'income' ? !event.target.checked : event.target.checked)} /><span className="ios-switch" aria-hidden="true" /><span className="balance-effect-copy"><strong>{kind === 'income' ? 'Не суммировать в текущем балансе кошелька' : 'Вычесть из текущего баланса кошелька'}</strong><small>{kind === 'income' ? 'Доход останется в истории, но не изменит текущий остаток.' : 'Выключите, если расход уже учтён в начальном остатке.'}</small></span></label>
      <button className="primary-button transaction-submit" disabled={busy}>{busy ? <LoaderCircle size={16} className="spin" /> : editing ? <Pencil size={16} /> : <Plus size={16} />}{busy ? 'Сохраняем…' : editing ? 'Сохранить изменения' : 'Добавить операцию'}</button>
      </form>
    </>}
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

function transactionGroupKey(item: TransactionRecord, mode: TransactionGroupMode) {
  const date = new Date(item.occurred_at)
  const day = localTransactionDayKey(date)
  return mode === 'month' ? day.slice(0, 7) : day
}

function groupTransactions(transactions: readonly TransactionRecord[], mode: TransactionGroupMode) {
  const groups = new Map<string, TransactionRecord[]>()
  transactions.forEach((item) => {
    const key = transactionGroupKey(item, mode)
    const group = groups.get(key)
    if (group) group.push(item)
    else groups.set(key, [item])
  })
  return [...groups.entries()]
}

function formatTransactionGroup(key: string, mode: TransactionGroupMode) {
  if (mode === 'month') {
    const [year, month] = key.split('-').map(Number)
    return new Date(year, month - 1, 1).toLocaleDateString('ru-RU', { month: 'long' })
  }
  const [year, month, day] = key.split('-').map(Number)
  return formatRelativeDate(new Date(year, month - 1, day))
}
