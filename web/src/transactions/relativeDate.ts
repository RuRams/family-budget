export function formatRelativeDate(date: Date, now = new Date()): string {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const localDate = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const daysAgo = Math.round((today.getTime() - localDate.getTime()) / 86_400_000)
  if (daysAgo === 0) return 'Сегодня'
  if (daysAgo === 1) return 'Вчера'
  if (daysAgo > 1 && daysAgo < 7) return new Intl.DateTimeFormat('ru-RU', { weekday: 'long' }).format(localDate).replace(/^./, (letter) => letter.toLocaleUpperCase('ru-RU'))
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', ...(localDate.getFullYear() === today.getFullYear() ? {} : { year: 'numeric' }) }).format(localDate)
}
