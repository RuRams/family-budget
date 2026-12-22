import { useState } from 'react'
import { ArrowRightLeft, RefreshCw } from 'lucide-react'
import { CustomSelect } from '../components/CustomSelect'
import { CurrencyFlag } from '../components/CurrencyFlag'
import { GroupedNumberInput, parseGroupedNumber } from '../components/GroupedNumberInput'
import { useDisplayCurrency, type SupportedCurrency } from './CurrencyContext'
import { formatConverterResult } from './formatConverterResult'

const currencies: Array<{ code: SupportedCurrency; name: string }> = [
  { code: 'USD', name: 'Доллар США' },
  { code: 'EUR', name: 'Евро' },
  { code: 'VND', name: 'Вьетнамский донг' },
  { code: 'RUB', name: 'Российский рубль' },
]
const options = currencies.map(({ code, name }) => ({ value: code, label: `${code} — ${name}`, icon: <CurrencyFlag code={code} /> }))
const numberFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 10 })

export function CurrencyConverterPage() {
  const { convert, ratesDate, ratesLoading, rateError, refreshRates } = useDisplayCurrency()
  const [from, setFrom] = useState<SupportedCurrency>('USD')
  const [to, setTo] = useState<SupportedCurrency>('VND')
  const [amount, setAmount] = useState('1')
  const numericAmount = amount.trim() ? parseGroupedNumber(amount) : null
  const result = numericAmount === null ? null : convert(numericAmount, from, to)
  const rate = convert(1, from, to)

  function swapCurrencies() {
    if (result !== null) setAmount(new Intl.NumberFormat('en-US', { useGrouping: false, maximumFractionDigits: 10 }).format(result))
    setFrom(to)
    setTo(from)
  }

  return <div className="section-page converter-page">
    <div className="page-heading"><div><h1>Конвертер валют</h1><p>Пересчёт по справочным курсам</p></div></div>
    <section className="panel converter-panel" aria-label="Конвертер валют">
      <div className="converter-grid">
        <div className="converter-column">
          <span className="converter-label">Из валюты</span>
          <CustomSelect value={from} ariaLabel="Исходная валюта" onChange={(value) => setFrom(value as SupportedCurrency)} options={options} />
          <label className="converter-amount-label" htmlFor="converter-amount">Сумма</label>
          <GroupedNumberInput id="converter-amount" aria-label="Сумма для конвертации" value={amount} onValueChange={setAmount} maxFractionDigits={10} placeholder="0" />
        </div>
        <button className="converter-swap" type="button" aria-label="Поменять валюты местами" onClick={swapCurrencies}><ArrowRightLeft size={19} /></button>
        <div className="converter-column">
          <span className="converter-label">В валюту</span>
          <CustomSelect value={to} ariaLabel="Целевая валюта" onChange={(value) => setTo(value as SupportedCurrency)} options={options} />
          <span className="converter-amount-label">Результат</span>
          <output className="converter-result" aria-live="polite">{amount.trim() === '' ? '—' : result === null ? 'Курс недоступен' : formatConverterResult(result)}</output>
        </div>
      </div>
      <div className="converter-rates">
        <div>{rate === null ? 'Нет доступного курса для выбранных валют.' : `1 ${from} ≈ ${numberFormat.format(rate)} ${to}`}<small>{ratesDate ? `Последняя дата обновлённых курсов: ${ratesDate}` : 'Дата курсов недоступна'}. Некоторые сохранённые курсы могут быть старше. Курсы справочные и могут отличаться от курса банка.</small></div>
        <button className="secondary-button" type="button" onClick={() => void refreshRates()} disabled={ratesLoading}><RefreshCw size={15} className={ratesLoading ? 'spin' : ''} />{ratesLoading ? 'Обновляем…' : 'Обновить курсы'}</button>
      </div>
      {rateError && <p className="converter-error" role="status">{rateError} Некоторые сохранённые курсы могут быть более ранними.</p>}
    </section>
  </div>
}
