import { useEffect, useState, type FormEvent } from 'react'
import { LoaderCircle, Plus, X } from 'lucide-react'
import type { RecordModel } from 'pocketbase'
import { pocketbase } from '../lib/pocketbase'
import { useAuth } from '../auth/AuthContext'
import { useHousehold } from '../household/HouseholdContext'
import type { SupportedCurrency } from '../currency/CurrencyContext'
import { createFamilyNotification } from '../notifications/createFamilyNotification'
import { GroupedNumberInput, parseGroupedNumber } from './GroupedNumberInput'
import { DateTimeWheelPicker } from './DateTimeWheelPicker'
import { CustomSelect } from './CustomSelect'
import { CurrencyFlag } from './CurrencyFlag'
import { CategoryIcon } from './CategoryIcon'

type WalletRecord = RecordModel & { name: string; currency: SupportedCurrency; is_active: boolean }
type CategoryRecord = RecordModel & { name: string; operation_type: 'expense' | 'income' }
const transactionCurrencies: SupportedCurrency[] = ['USD', 'EUR', 'VND', 'RUB']
const isoLocalInput = (date = new Date()) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)

export function QuickTransactionModal({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const { record } = useAuth()
  const { household } = useHousehold()
  const [wallets, setWallets] = useState<WalletRecord[]>([])
  const [categories, setCategories] = useState<CategoryRecord[]>([])
  const [kind, setKind] = useState<'expense' | 'income'>('expense')
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [wallet, setWallet] = useState('')
  const [currency, setCurrency] = useState<SupportedCurrency | ''>('')
  const [category, setCategory] = useState('')
  const [occurredAt, setOccurredAt] = useState(isoLocalInput())
  const [description, setDescription] = useState('')
  const [affectsBalance, setAffectsBalance] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const selectedCurrency = currency || wallets.find((item) => item.id === wallet)?.currency || (household?.base_currency as SupportedCurrency | undefined) || 'VND'

  useEffect(() => {
    if (!open || !household?.id) return
    const householdFilter = pocketbase.filter('household = {:household}', { household: household.id })
    Promise.all([
      pocketbase.collection<WalletRecord>('wallets').getFullList(),
      pocketbase.collection<CategoryRecord>('categories').getFullList({ filter: householdFilter }),
    ]).then(([loadedWallets, loadedCategories]) => {
      const active = loadedWallets.filter((item) => item.is_active)
      setWallets(active)
      setCategories(loadedCategories)
      setWallet((current) => active.some((item) => item.id === current) ? current : active[0]?.id || '')
    }).catch(() => setError('Не удалось загрузить кошельки и категории.'))
  }, [open, household?.id])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  function reset() {
    setKind('expense'); setTitle(''); setAmount(''); setCategory(''); setCurrency('')
    setOccurredAt(isoLocalInput()); setDescription(''); setAffectsBalance(true); setError('')
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!household || !record) return
    const numericAmount = parseGroupedNumber(amount)
    if (!Number.isFinite(numericAmount) || numericAmount < 0.01) {
      setError('Сумма должна быть не меньше 0,01.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const now = new Date().toISOString()
      await pocketbase.collection('transactions').create({
        household: household.id,
        client_uuid: crypto.randomUUID(),
        created_by: record.id,
        paid_by: record.id,
        type: kind,
        title: title.trim(),
        amount: numericAmount,
        currency: selectedCurrency,
        category: category || '',
        wallet: wallet || '',
        is_shared: true,
        occurred_at: new Date(occurredAt).toISOString(),
        affects_balance: affectsBalance,
        client_created_at: now,
        client_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || household.timezone,
        description: description.trim(),
        client_version: 1,
      })
      await createFamilyNotification({
        household: household.id,
        actorId: record.id,
        actorName: record.display_name || record.email || 'Участник',
        eventType: kind,
        title: `Добавлена ${kind === 'income' ? 'доходная операция' : 'расходная операция'}`,
        body: `${title.trim()} · ${numericAmount} ${selectedCurrency}`,
        link: '/transactions',
      })
      reset()
      onSaved()
      onClose()
    } catch {
      setError('Не удалось сохранить операцию.')
    } finally {
      setBusy(false)
    }
  }

  if (!open) return null

  return (
    <>
      <button type="button" className="transaction-popover-backdrop" aria-label="Закрыть форму операции" onClick={onClose} />
      <form className="transaction-form-popover" role="dialog" aria-label="Новая операция" onSubmit={submit}>
        <div className="panel-heading">
          <div><h2>Новая операция</h2><p>Дата и время операции указываются отдельно от момента ввода.</p></div>
          <button type="button" className="icon-button" aria-label="Закрыть" onClick={onClose}><X size={17} /></button>
        </div>
        <div className="transaction-type-switch" data-active={kind}>
          <button type="button" className={kind === 'expense' ? 'selected expense-selected' : ''} onClick={() => { setKind('expense'); setCategory(''); setAffectsBalance(true) }}>Расход</button>
          <button type="button" className={kind === 'income' ? 'selected income-selected' : ''} onClick={() => { setKind('income'); setCategory(''); setAffectsBalance(true) }}>Доход</button>
        </div>
        {error && <div className="form-message error-message" role="alert">{error}</div>}
        <div className="transaction-fields">
          <label className="field-label">Название<input required maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} placeholder={kind === 'expense' ? 'Например, продукты' : 'Например, зарплата'} /></label>
          <label className="field-label">Сумма ({selectedCurrency})<GroupedNumberInput required value={amount} onValueChange={setAmount} /></label>
          <div className="field-label">Валюта<CustomSelect value={selectedCurrency} ariaLabel="Валюта" onChange={(value) => setCurrency(value as SupportedCurrency)} options={transactionCurrencies.map((code) => ({ value: code, label: code, icon: <CurrencyFlag code={code} /> }))} /></div>
          <div className="field-label">Кошелёк<CustomSelect value={wallet} ariaLabel="Кошелёк" onChange={setWallet} options={wallets.map((item) => ({ value: item.id, label: `${item.name} · ${item.currency}` }))} /></div>
          <div className="field-label">Категория<CustomSelect value={category} ariaLabel="Категория" onChange={setCategory} options={[{ value: '', label: 'Без категории' }, ...categories.filter((item) => item.operation_type === kind).map((item) => ({ value: item.id, label: item.name, icon: <CategoryIcon name={item.name} className="category-select-art" /> }))]} /></div>
          <div className="field-label"><span>Дата и время</span><DateTimeWheelPicker value={occurredAt} onChange={setOccurredAt} /></div>
          <label className="field-label">Комментарий<input maxLength={2000} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Необязательно" /></label>
        </div>
        <label className="balance-effect-option">
          <input type="checkbox" role="switch" checked={kind === 'income' ? !affectsBalance : affectsBalance} onChange={(event) => setAffectsBalance(kind === 'income' ? !event.target.checked : event.target.checked)} />
          <span className="ios-switch" aria-hidden="true" />
          <span className="balance-effect-copy"><strong>{kind === 'income' ? 'Не суммировать в текущем балансе кошелька' : 'Вычесть из текущего баланса кошелька'}</strong><small>{kind === 'income' ? 'Доход останется в истории, но не изменит текущий остаток.' : 'Выключите, если расход уже учтён в начальном остатке.'}</small></span>
        </label>
        <button className="primary-button transaction-submit" disabled={busy || !wallet}>{busy ? <LoaderCircle size={16} className="spin" /> : <Plus size={16} />}{busy ? 'Сохраняем…' : 'Добавить операцию'}</button>
      </form>
    </>
  )
}
