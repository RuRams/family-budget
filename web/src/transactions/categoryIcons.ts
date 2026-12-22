export const categoryIconStyles = [
  { id: 'neon', name: 'Неоновые' },
  { id: 'bright', name: 'Яркие' },
  { id: 'flat', name: 'Цветные' },
] as const

export type CategoryIconStyle = (typeof categoryIconStyles)[number]['id']

const categoryIcons: Array<{ index: number; names: string[] }> = [
  { index: 0, names: ['продукты', 'покупки'] },
  { index: 1, names: ['овощи и фрукты', 'овощи', 'фрукты'] },
  { index: 2, names: ['молочные продукты', 'молочные'] },
  { index: 3, names: ['мясо и рыба', 'мясо', 'рыба'] },
  { index: 4, names: ['хлеб и выпечка', 'хлеб', 'выпечка'] },
  { index: 5, names: ['бакалея'] },
  { index: 6, names: ['напитки'] },
  { index: 7, names: ['сладости и снеки', 'сладости', 'снеки'] },
  { index: 8, names: ['транспорт', 'автомобиль'] },
  { index: 9, names: ['квартплата и коммунальные услуги', 'коммунальные услуги', 'жкх'] },
  { index: 10, names: ['алкоголь'] },
  { index: 11, names: ['развлечения'] },
  { index: 12, names: ['телефон и интернет', 'интернет', 'связь'] },
  { index: 13, names: ['подписки'] },
  { index: 14, names: ['подарки'] },
  { index: 15, names: ['дом и быт', 'для дома'] },
  { index: 16, names: ['путешествия'] },
  { index: 17, names: ['здоровье и лекарства', 'здоровье', 'лекарства'] },
  { index: 18, names: ['вкусности и кафе', 'кафе', 'кафе и рестораны'] },
  { index: 19, names: ['одежда'] },
  { index: 21, names: ['сигареты'] },
  { index: 22, names: ['обмен валюты'] },
]

export function getCategoryIconIndex(name?: string): number {
  const normalized = name?.trim().toLocaleLowerCase('ru-RU')
  return categoryIcons.find((icon) => normalized && icon.names.includes(normalized))?.index ?? 20
}
