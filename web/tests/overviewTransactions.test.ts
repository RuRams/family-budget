import assert from 'node:assert/strict'
import test from 'node:test'
import { excludeCurrencyExchanges } from '../src/transactions/transactionUtils.ts'

test('overview excludes currency exchanges from income and expenses', () => {
  const categories = [
    { id: 'exchange-income', name: 'Обмен валюты' },
    { id: 'exchange-expense', name: 'Обмен валюты' },
    { id: 'food', name: 'Продукты' },
  ]
  const transactions = [
    { type: 'income', title: 'Зарплата' },
    { type: 'refund', title: 'Возврат' },
    { type: 'expense', title: 'Продукты', category: 'food' },
    { type: 'income', title: 'Поступление', category: 'exchange-income' },
    { type: 'expense', title: 'Списание', category: 'exchange-expense' },
    { type: 'income', title: 'ОБМЕН USD' },
    { type: 'expense', title: 'Обмен наличных' },
  ]

  assert.deepEqual(excludeCurrencyExchanges(transactions, categories), transactions.slice(0, 3))
  assert.equal(transactions.length, 7)
})
