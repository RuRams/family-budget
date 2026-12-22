const resultFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 3 })

export function formatConverterResult(value: number): string {
  return resultFormat.format(value)
}
