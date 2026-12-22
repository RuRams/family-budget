export type ChartPeriod = 'day' | 'week' | 'month' | 'year'

export function chartPeriodBuckets(period: ChartPeriod, offset: number, now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const count = period === 'day' ? 6 : period === 'week' ? 7 : period === 'month' ? 30 : 12
  if (period === 'day') start.setDate(start.getDate() - offset)
  else if (period === 'week' || period === 'month') start.setDate(start.getDate() - offset * count - count + 1)
  else start.setMonth(start.getMonth() - offset * 12 - 11, 1)

  return Array.from({ length: count }, (_, index) => {
    const from = new Date(start)
    if (period === 'day') from.setHours(index * 4)
    else if (period === 'week' || period === 'month') from.setDate(start.getDate() + index)
    else from.setMonth(start.getMonth() + index)
    const to = new Date(from)
    if (period === 'day') to.setHours(to.getHours() + 4)
    else if (period === 'week' || period === 'month') to.setDate(to.getDate() + 1)
    else to.setMonth(to.getMonth() + 1)
    const name = period === 'day' ? `${String(from.getHours()).padStart(2, '0')}:00`
      : period === 'year' ? new Intl.DateTimeFormat('ru-RU', { month: 'short' }).format(from)
      : period === 'week' ? new Intl.DateTimeFormat('ru-RU', { weekday: 'short' }).format(from)
      : String(from.getDate())
    return { from, to, name, value: 0 }
  })
}
