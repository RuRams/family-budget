import test from 'node:test'
import assert from 'node:assert/strict'
import { pickDistinctCategoryColor } from '../src/transactions/transactionUtils.ts'

test('pickDistinctCategoryColor assigns distinct colors when categories have empty or duplicate colors', () => {
  const used = new Set<string>()
  const colors = [
    pickDistinctCategoryColor('', used, 0),
    pickDistinctCategoryColor('', used, 1),
    pickDistinctCategoryColor('#0088ff', used, 2),
    pickDistinctCategoryColor('#0088ff', used, 3),
    pickDistinctCategoryColor(undefined, used, 4),
  ]

  assert.equal(new Set(colors.map((c) => c.toLowerCase())).size, colors.length)
})
