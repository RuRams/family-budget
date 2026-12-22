import assert from 'node:assert/strict'
import test from 'node:test'
import { convertCurrency, mergeAvailableRates } from '../src/currency/rates.ts'

test('keeps cached quotes when a rate refresh is partial', () => {
  const cached = { USD: 1, EUR: 0.92, VND: 25_000, RUB: 80 }
  const refreshed = { USD: 1, EUR: 0.93, VND: 26_000 }

  assert.deepEqual(mergeAvailableRates(cached, refreshed), {
    USD: 1,
    EUR: 0.93,
    VND: 26_000,
    RUB: 80,
  })
})

test('always restores the USD base rate', () => {
  assert.deepEqual(mergeAvailableRates({ USD: 0.99, RUB: 80 }, { EUR: 0.93 }), {
    USD: 1,
    EUR: 0.93,
    RUB: 80,
  })
})

test('converts in either direction using shared USD rates', () => {
  const rates = { USD: 1, EUR: 0.8, VND: 25_000 }
  assert.equal(convertCurrency(2, 'USD', 'VND', rates), 50_000)
  assert.equal(convertCurrency(50_000, 'VND', 'USD', rates), 2)
  assert.equal(convertCurrency(2, 'EUR', 'VND', rates), 62_500)
  assert.equal(convertCurrency(0, 'USD', 'VND', rates), 0)
})

test('returns no result for missing rates and handles identical currencies', () => {
  assert.equal(convertCurrency(3, 'RUB', 'VND', { USD: 1 }), null)
  assert.equal(convertCurrency(3, 'RUB', 'RUB', { USD: 1 }), 3)
  assert.equal(convertCurrency(Number.POSITIVE_INFINITY, 'USD', 'USD', { USD: 1 }), null)
})
