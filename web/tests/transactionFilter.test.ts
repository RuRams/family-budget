import assert from 'node:assert/strict'
import test from 'node:test'
import { latestTransactionDayKey, limitTransactionsWithDay, matchesTransactionType, transactionTypeFilter, visibleGroupTransactions } from '../src/transactions/transactionUtils.ts'

test('transaction filters include refunds in income and keep all types in all', () => {
  assert.equal(matchesTransactionType('expense', 'expense'), true)
  assert.equal(matchesTransactionType('income', 'expense'), false)
  assert.equal(matchesTransactionType('income', 'income'), true)
  assert.equal(matchesTransactionType('refund', 'income'), true)
  assert.equal(matchesTransactionType('expense', 'income'), false)
  assert.equal(matchesTransactionType('transfer', 'all'), true)
})

test('invalid or missing query filter defaults to all', () => {
  assert.equal(transactionTypeFilter('income'), 'income')
  assert.equal(transactionTypeFilter('expense'), 'expense')
  assert.equal(transactionTypeFilter(null), 'all')
  assert.equal(transactionTypeFilter('other'), 'all')
})

test('three latest transactions are previewed across groups and groups can be toggled', () => {
  const newest = [{ id: '1' }, { id: '2' }]
  const older = [{ id: '3' }, { id: '4' }, { id: '5' }]
  const previewIds = new Set([...newest, ...older].slice(0, 3).map((item) => item.id))
  assert.deepEqual(visibleGroupTransactions(newest, previewIds), newest)
  assert.deepEqual(visibleGroupTransactions(older, previewIds), [older[0]])
  assert.deepEqual(visibleGroupTransactions(older, previewIds, true), older)
  assert.deepEqual(visibleGroupTransactions(newest, previewIds, false), [])
  assert.deepEqual(visibleGroupTransactions([{ id: '6' }], previewIds), [])
})

test('latest day prefers today or the latest past day, not a future transaction', () => {
  const now = new Date(2026, 11, 22, 12)
  const item = (day: number) => ({ occurred_at: new Date(2026, 11, day, 12).toISOString() })
  assert.equal(latestTransactionDayKey([item(25), item(19), item(22)], now), '2026-12-22')
  assert.equal(latestTransactionDayKey([item(25), item(19), item(20)], now), '2026-12-20')
  assert.equal(latestTransactionDayKey([item(25)], now), '2026-12-25')
  assert.equal(latestTransactionDayKey([{ occurred_at: 'invalid' }], now), undefined)
  assert.equal(latestTransactionDayKey([], now), undefined)
})

test('the latest day can show every transaction and still be collapsed manually', () => {
  const items = Array.from({ length: 120 }, (_, index) => ({ id: String(index) }))
  const previewIds = new Set(items.slice(0, 3).map((item) => item.id))
  assert.equal(visibleGroupTransactions(items, previewIds, true).length, 120)
  assert.equal(visibleGroupTransactions(items, previewIds, false).length, 0)
})

test('the history limit never truncates the expanded day', () => {
  const items = Array.from({ length: 120 }, (_, index) => ({ occurred_at: new Date(2026, 11, index < 110 ? 22 : 21, 12).toISOString() }))
  assert.equal(limitTransactionsWithDay(items, 100, '2026-12-22').length, 110)
  assert.equal(limitTransactionsWithDay(items, 100).length, 100)
})
