import assert from 'node:assert/strict'
import test from 'node:test'
import { chartPeriodBuckets } from '../src/transactions/chartPeriods.ts'

test('week ends today and previous week is adjacent across the new year', () => {
  const now = new Date(2027, 0, 2, 15)
  const current = chartPeriodBuckets('week', 0, now)
  const previous = chartPeriodBuckets('week', 1, now)
  assert.equal(current.length, 7)
  assert.deepEqual(current[0].from, new Date(2026, 11, 27))
  assert.deepEqual(current.at(-1)?.from, new Date(2027, 0, 2))
  assert.deepEqual(previous.at(-1)?.to, current[0].from)
})

test('month has 30 days ending today and year crosses month and year boundaries', () => {
  const now = new Date(2027, 0, 31, 15)
  const month = chartPeriodBuckets('month', 0, now)
  const year = chartPeriodBuckets('year', 0, now)
  assert.equal(month.length, 30)
  assert.deepEqual(month.at(-1)?.from, new Date(2027, 0, 31))
  assert.deepEqual(chartPeriodBuckets('month', 1, now).at(-1)?.to, month[0].from)
  assert.equal(year.length, 12)
  assert.deepEqual(year[0].from, new Date(2026, 1, 1))
  assert.deepEqual(year.at(-1)?.from, new Date(2027, 0, 1))
})

test('day buckets cover local midnight to midnight and move one day at a time', () => {
  const now = new Date(2026, 11, 22, 15)
  const current = chartPeriodBuckets('day', 0, now)
  assert.equal(current.length, 6)
  assert.deepEqual(current[0].from, new Date(2026, 11, 22))
  assert.deepEqual(current.at(-1)?.to, new Date(2026, 11, 23))
  assert.deepEqual(chartPeriodBuckets('day', 1, now).at(-1)?.to, current[0].from)
})
