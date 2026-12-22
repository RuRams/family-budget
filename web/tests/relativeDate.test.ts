import assert from 'node:assert/strict'
import test from 'node:test'
import { formatRelativeDate } from '../src/transactions/relativeDate.ts'

test('formats recent calendar dates without treating future dates as past', () => {
  const now = new Date(2026, 11, 22, 12)
  assert.equal(formatRelativeDate(new Date(2026, 11, 22, 1), now), 'Сегодня')
  assert.equal(formatRelativeDate(new Date(2026, 11, 21, 23), now), 'Вчера')
  assert.equal(formatRelativeDate(new Date(2026, 11, 20), now), 'Воскресенье')
  assert.equal(formatRelativeDate(new Date(2026, 11, 15), now), '15 декабря')
  assert.equal(formatRelativeDate(new Date(2026, 11, 23), now), '23 декабря')
  assert.match(formatRelativeDate(new Date(2025, 11, 31), now), /2025/)
})
