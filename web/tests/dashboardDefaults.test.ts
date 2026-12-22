import test from 'node:test'
import assert from 'node:assert/strict'
import { defaultWalletId, fixedDashboardCategoryColor, pickDistinctCategoryColor } from '../src/transactions/transactionUtils.ts'

test('dashboard reserves the pink color for the treats category', () => {
  assert.equal(fixedDashboardCategoryColor('Вкусности и кафе'), '#ff2d55')
  assert.equal(fixedDashboardCategoryColor('ВКУСНОСТИ'), '#ff2d55')
  assert.equal(fixedDashboardCategoryColor('Другое'), undefined)
  const reserved = new Set(['#ff2d55'])
  assert.notEqual(pickDistinctCategoryColor('#ff2d55', reserved, 0), '#ff2d55')
})

test('new transaction prefers a VND wallet and falls back when unavailable', () => {
  assert.equal(defaultWalletId([{ id: 'rub', currency: 'RUB' }, { id: 'vnd', currency: 'VND' }]), 'vnd')
  assert.equal(defaultWalletId([{ id: 'rub', currency: 'RUB' }]), 'rub')
  assert.equal(defaultWalletId([]), '')
})
