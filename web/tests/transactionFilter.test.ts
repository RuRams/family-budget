import assert from 'node:assert/strict'
import test from 'node:test'
import { matchesTransactionType, transactionTypeFilter } from '../src/transactions/transactionUtils.ts'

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
