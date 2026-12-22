import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Check, LoaderCircle, Pencil, Plus, RefreshCw, Trash2, Wallet, X } from 'lucide-react'
import type { RecordModel } from 'pocketbase'
import { pocketbase } from '../lib/pocketbase'
import { useAuth } from '../auth/AuthContext'
import { useHousehold } from '../household/HouseholdContext'
import { useDisplayCurrency, type SupportedCurrency } from '../currency/CurrencyContext'
import { NavLink } from 'react-router-dom'
import { GroupedNumberInput, parseGroupedNumber } from '../components/GroupedNumberInput'
import { isCurrencyExchangeTransaction } from './transactionUtils'

type WalletRecord = RecordModel & { name: string; currency: string; household: string; wallet_type: string; opening_balance: number; is_active: boolean }
type WalletTransaction = RecordModel & { title: string; amount: number; currency: string; type: string; occurred_at: string; description?: string; wallet?: string; category?: string; affects_balance?: boolean }
type CategoryRecord = RecordModel & { name: string; operation_type: 'expense' | 'income'; household: string }
const currencyOptions = [{ code: 'USD', flag: '🇺🇸', name: 'Доллар США' }, { code: 'EUR', flag: '🇪🇺', name: 'Евро' }, { code: 'VND', flag: '🇻🇳', name: 'Вьетнамский донг' }, { code: 'RUB', flag: '🇷🇺', name: 'Российский рубль' }]

export function WalletsPage() {
  const { record } = useAuth()
  const { household } = useHousehold()
  const householdId = household?.id
  const { currency, format, convert } = useDisplayCurrency()
  const [wallets, setWallets] = useState<WalletRecord[]>([])
  const [transactions, setTransactions] = useState<WalletTransaction[]>([])
  const [categories, setCategories] = useState<CategoryRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('0')
  const [walletCurrency, setWalletCurrency] = useState<'USD' | 'EUR' | 'VND' | 'RUB'>('VND')
  const [editingId, setEditingId] = useState('')
  const [editingName, setEditingName] = useState('')
  const [walletFormOpen, setWalletFormOpen] = useState(false)
  const [expandedWallet, setExpandedWallet] = useState('')
  const [historyByWallet, setHistoryByWallet] = useState<Record<string, WalletTransaction[]>>({})
  const [historyLoading, setHistoryLoading] = useState('')

  const refresh = useCallback(async () => {
    if (!householdId) { setWallets([]); setLoading(false); return }
    setError('')
    try {
      const filter = pocketbase.filter('household = {:household}', { household: householdId })
      const [walletRows, transactionRows, categoryRows] = await Promise.all([
        pocketbase.collection<WalletRecord>('wallets').getFullList({ filter }),
        pocketbase.collection<WalletTransaction>('transactions').getFullList({ filter }),
        pocketbase.collection<CategoryRecord>('categories').getFullList({ filter }),
      ])
      setWallets(walletRows)
      setTransactions(transactionRows)
      setCategories(categoryRows)
    } catch (reason) { setError(describeError(reason, 'Не удалось загрузить счета.')) }
    finally { setLoading(false) }
  }, [householdId])

  useEffect(() => { void refresh() }, [refresh])

  useEffect(() => {
    if (!walletFormOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setWalletFormOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [walletFormOpen])

  function balanceFor(wallet: WalletRecord) {
    return transactions.filter((transaction) => transaction.wallet === wallet.id).reduce((balance, transaction) => {
      const amount = convert(transaction.amount, transaction.currency, wallet.currency as 'USD' | 'EUR' | 'VND' | 'RUB')
      if (amount === null) return balance
      return balance + ((transaction.type === 'income' && transaction.affects_balance !== false) || transaction.type === 'refund' ? amount : transaction.type === 'expense' && transaction.affects_balance !== false ? -amount : 0)
    }, Number(wallet.opening_balance || 0))
  }

  async function addWallet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!household || !record) return
    setSaving(true); setError(''); setNotice('')
    try {
      const created = await pocketbase.collection<WalletRecord>('wallets').create({
        household: household.id, name: name.trim(), currency: walletCurrency, wallet_type: 'cash', owner: record.id,
        opening_balance: parseGroupedNumber(amount), opening_balance_date: new Date().toISOString(), is_shared: true, is_active: true,
      })
      setName(''); setAmount('0'); setNotice(`Счёт «${created.name}» добавлен.`); await refresh()
      setWalletFormOpen(false)
    } catch (reason) { setError(describeError(reason, 'Не удалось создать счёт.')) }
    finally { setSaving(false) }
  }

  async function removeWallet(wallet: WalletRecord) {
    if (!window.confirm(`Удалить счёт «${wallet.name}» из активных? История операций останется.`)) return
    setError(''); setNotice('')
    try {
      await pocketbase.collection('wallets').update(wallet.id, { is_active: false })
      setWallets((current) => current.map((item) => item.id === wallet.id ? { ...item, is_active: false } : item))
      setNotice(`Счёт «${wallet.name}» удалён из активных. История сохранена.`)
    } catch (reason) { setError(describeError(reason, 'Не удалось удалить счёт.')) }
  }

  async function saveWalletName(wallet: WalletRecord) {
    const value = editingName.trim()
    if (!value) { setError('Введите название счёта.'); return }
    setSaving(true); setError(''); setNotice('')
    try {
      const updated = await pocketbase.collection<WalletRecord>('wallets').update(wallet.id, { name: value })
      setWallets((current) => current.map((item) => item.id === wallet.id ? { ...item, name: updated.name } : item))
      setEditingId(''); setEditingName(''); setNotice('Название счёта изменено.')
    } catch (reason) { setError(describeError(reason, 'Не удалось изменить название счёта.')) }
    finally { setSaving(false) }
  }

  async function toggleHistory(wallet: WalletRecord) {
    if (expandedWallet === wallet.id) { setExpandedWallet(''); return }
    setExpandedWallet(wallet.id)
    if (historyByWallet[wallet.id]) return
    setHistoryLoading(wallet.id)
    try {
      const filter = pocketbase.filter('wallet = {:wallet}', { wallet: wallet.id })
      const rows = await pocketbase.collection<WalletTransaction>('transactions').getList(1, 100, { filter, sort: '-occurred_at' })
      setHistoryByWallet((current) => ({ ...current, [wallet.id]: rows.items }))
    } catch (reason) { setError(describeError(reason, 'Не удалось загрузить историю счёта.')); setExpandedWallet('') }
    finally { setHistoryLoading('') }
  }

  if (!household) return <div className="section-page"><div className="page-heading"><div><div className="eyebrow">СЕМЕЙНЫЙ БЮДЖЕТ</div><h1>Счета</h1><p>Сначала подключите семью в разделе «Семья».</p></div></div></div>

  return <div className="section-page wallets-page">
    <div className="page-heading">
      <div><h1>Счета и кошельки</h1></div>
      <div className="wallet-heading-actions">
        <button className="icon-button" type="button" aria-label="Обновить список счетов" onClick={() => void refresh()}><RefreshCw size={17} /></button>
        <button className="primary-button" type="button" onClick={() => setWalletFormOpen(true)}><Plus size={16} />Добавить счёт</button>
      </div>
    </div>
    {error && <div className="form-message error-message" role="alert">{error}</div>}{notice && <div className="form-message success-message" role="status">{notice}</div>}
    <section className="panel wallet-directory"><div className="panel-heading"><div><p>{wallets.filter((wallet) => wallet.is_active).length} счетов · суммы отображаются в {currency}</p></div></div>
      {loading ? <div className="household-loading"><LoaderCircle size={20} className="spin" />Загружаем счета…</div> : wallets.filter((wallet) => wallet.is_active).length === 0 ? <div className="empty-list"><strong>Активных счетов пока нет</strong><span>Добавьте счёт выше, например долларовый или донговый.</span></div> : <div className="wallet-directory-list">{wallets.filter((wallet) => wallet.is_active).map((wallet) => <div className="wallet-history-group" key={wallet.id}><article className="wallet-directory-row"><span className="wallet-directory-icon"><Wallet size={18} /></span><div className="wallet-directory-copy">{editingId === wallet.id ? <input className="wallet-name-edit" autoFocus maxLength={80} value={editingName} onChange={(event) => setEditingName(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') void saveWalletName(wallet); if (event.key === 'Escape') setEditingId('') }} aria-label="Название счёта" /> : <strong>{wallet.name}</strong>}<small>Начальный баланс {new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(wallet.opening_balance || 0)} {wallet.currency}</small></div><b>{format(balanceFor(wallet), wallet.currency)}</b>{editingId === wallet.id ? <><button className="icon-button" type="button" disabled={saving} onClick={() => void saveWalletName(wallet)} aria-label="Сохранить название"><Check size={15} /></button><button className="icon-button" type="button" onClick={() => setEditingId('')} aria-label="Отменить редактирование"><X size={15} /></button></> : <button className="icon-button" type="button" onClick={() => { setEditingId(wallet.id); setEditingName(wallet.name) }} aria-label={`Изменить название ${wallet.name}`} title="Изменить название"><Pencil size={15} /></button>}<button className="icon-button wallet-remove-button" type="button" onClick={() => void removeWallet(wallet)} aria-label={`Удалить счёт ${wallet.name}`} title="Удалить счёт"><Trash2 size={15} /></button></article><button className="wallet-history-toggle" type="button" onClick={() => void toggleHistory(wallet)}>{expandedWallet === wallet.id ? 'Скрыть историю' : 'История счёта'} <span>{historyLoading === wallet.id ? 'Загружаем…' : historyByWallet[wallet.id] ? `(${historyByWallet[wallet.id].length})` : ''}</span></button>{expandedWallet === wallet.id && <div className="wallet-history-list">{historyLoading === wallet.id ? <div className="household-loading"><LoaderCircle size={16} className="spin" />Загружаем историю…</div> : !historyByWallet[wallet.id]?.length ? <div className="wallet-history-empty">Операций по этому счёту пока нет.</div> : historyByWallet[wallet.id].map((item) => <article className="wallet-history-item" key={item.id}><div className="wallet-history-item-copy"><strong>{item.title}{item.updated > item.created && <span className="edited-tag">Изменено</span>}{item.affects_balance === false && <span className="no-balance-tag">{item.type === 'income' ? 'Не суммируется' : 'Без списания'}</span>}</strong><small>{new Date(item.occurred_at).toLocaleString('ru-RU')}{item.description ? ` · ${item.description}` : ' · Комментария нет'}</small></div><b className={item.type === 'income' || item.type === 'refund' ? 'income-text' : item.type === 'expense' ? 'expense-text' : ''}>{item.type === 'income' ? '+' : '−'}{format(item.amount, item.currency, isCurrencyExchangeTransaction(item, categories) ? item.currency as SupportedCurrency : undefined)}</b><NavLink className="icon-button" to={`/transactions?wallet=${wallet.id}&edit=${item.id}`} aria-label={`Редактировать операцию ${item.title}`} title="Изменить операцию и комментарий"><Pencil size={14} /></NavLink></article>)}</div>}</div>)}</div>}
    </section>
    {walletFormOpen && <>
      <button type="button" className="wallet-popover-backdrop" aria-label="Закрыть форму счёта" onClick={() => setWalletFormOpen(false)} />
      <form className="wallet-form-popover" role="dialog" aria-label="Добавить счёт" onSubmit={addWallet}>
        <div className="panel-heading">
          <div><h2><Wallet size={17} /> Добавить счёт</h2><p>Укажите валюту и начальный остаток на счёте.</p></div>
          <button type="button" className="icon-button" aria-label="Закрыть" onClick={() => setWalletFormOpen(false)}><X size={17} /></button>
        </div>
        <div className="wallet-create-form wallet-multi-form">
          <label className="field-label">Название счёта<input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="Например, наличные USD" /></label>
          <label className="field-label">Валюта<select value={walletCurrency} onChange={(event) => setWalletCurrency(event.target.value as typeof walletCurrency)}>{currencyOptions.map(({ code, flag, name: label }) => <option key={code} value={code}>{flag} {code} — {label}</option>)}</select></label>
          <label className="field-label">Начальный баланс ({walletCurrency})<GroupedNumberInput required value={amount} onValueChange={setAmount} /></label>
          <button className="primary-button" disabled={saving}>{saving ? <LoaderCircle size={16} className="spin" /> : <Plus size={16} />}{saving ? 'Сохраняем…' : 'Добавить счёт'}</button>
        </div>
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
