import assert from 'node:assert/strict'
import test from 'node:test'
import { getCategoryIconIndex } from '../src/transactions/categoryIcons.ts'

test('category icons follow category names rather than transaction titles', () => {
  assert.equal(getCategoryIconIndex('Продукты'), 0)
  assert.equal(getCategoryIconIndex('  ОБМЕН ВАЛЮТЫ '), 22)
  assert.equal(getCategoryIconIndex('Молочные продукты'), 2)
  assert.equal(getCategoryIconIndex('Дом и быт'), getCategoryIconIndex('Для дома'))
})

test('unknown or missing categories use the generic icon', () => {
  assert.equal(getCategoryIconIndex('Моя категория'), 20)
  assert.equal(getCategoryIconIndex(), 20)
})
