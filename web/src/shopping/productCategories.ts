import { Apple, CupSoda, Fish, Milk, Package, Wheat, type LucideIcon } from 'lucide-react'

export const productCategories: Array<{ name: string; icon: LucideIcon; color: string; keywords: string[] }> = [
  { name: 'Овощи и фрукты', icon: Apple, color: '#e16e5a', keywords: ['овощ', 'фрукт', 'картоф', 'лук', 'перец', 'морков', 'свекл', 'капуст', 'томат', 'помидор', 'огур', 'яблок', 'банан', 'чеснок'] },
  { name: 'Молочные продукты', icon: Milk, color: '#5795c8', keywords: ['молок', 'сыр', 'йогурт', 'творог', 'слив', 'кефир', 'масло слив'] },
  { name: 'Мясо и рыба', icon: Fish, color: '#cf6573', keywords: ['мяс', 'куриц', 'курин', 'говядин', 'свин', 'рыб', 'кревет', 'колбас', 'ветчин'] },
  { name: 'Хлеб и выпечка', icon: Wheat, color: '#c58b3f', keywords: ['хлеб', 'булоч', 'выпеч', 'багет', 'лаваш', 'круассан'] },
  { name: 'Бакалея', icon: Package, color: '#9074bd', keywords: ['лапша', 'удон', 'макарон', 'рис', 'круп', 'мук', 'сахар', 'масло раст', 'фасол', 'горох'] },
  { name: 'Напитки', icon: CupSoda, color: '#428fa2', keywords: ['вода', 'сок', 'чай', 'кофе', 'напит', 'лимонад'] },
  { name: 'Сладости и снеки', icon: Package, color: '#d17b43', keywords: ['шокол', 'конфет', 'чипс', 'печен', 'снек', 'торт', 'морожен'] },
  { name: 'Для дома', icon: Package, color: '#668b70', keywords: ['моющ', 'салфет', 'бумаг', 'порош', 'губк', 'чистящ', 'бытов'] },
  { name: 'Другое', icon: Package, color: '#7d8b96', keywords: [] },
]

export const productCategoryNames = productCategories.map((category) => category.name)

export function inferProductCategory(name: string) {
  const normalized = name.trim().toLocaleLowerCase('ru-RU')
  return productCategories.find((category) => category.name !== 'Другое' && category.keywords.some((word) => normalized.includes(word)))?.name ?? 'Другое'
}

export function getProductCategory(name: string, explicitCategory?: string) {
  return productCategoryNames.includes(explicitCategory || '') ? explicitCategory as string : inferProductCategory(name)
}
