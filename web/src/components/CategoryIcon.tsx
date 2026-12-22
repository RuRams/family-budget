import { useTheme } from '../theme/ThemeContext'
import { getCategoryIconIndex, type CategoryIconStyle } from '../transactions/categoryIcons'

export function CategoryIcon({ name, style: iconStyle, className = '' }: { name?: string; style?: CategoryIconStyle; className?: string }) {
  const { categoryIconStyle } = useTheme()
  const index = getCategoryIconIndex(name)
  return <span aria-hidden="true" className={`category-icon ${className}`} style={{
    backgroundImage: `url("${import.meta.env.BASE_URL}category-icons/${iconStyle ?? categoryIconStyle}.webp")`,
    backgroundPosition: `${(index % 6) * 20}% ${Math.floor(index / 6) * 100 / 3}%`,
  }} />
}
