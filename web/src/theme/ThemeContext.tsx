import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

export const themes = [
  { id: 'sunset', name: 'Закат', description: 'Тёмная с тёплым кораллом', color: '#ff8d28', surface: '#343638', mode: 'dark' },
  { id: 'light', name: 'Светлая', description: 'Чистая и спокойная', color: '#16865a', surface: '#f3f6f5' },
  { id: 'dark', name: 'Тёмная', description: 'Сбалансированная тёмная', color: '#5bc992', surface: '#16202d', mode: 'dark' },
  { id: 'midnight', name: 'Полночь', description: 'Глубокий синий фон', color: '#72a9ff', surface: '#101a2b', mode: 'dark' },
  { id: 'graphite', name: 'Графит', description: 'Нейтральный угольный', color: '#b2bdc9', surface: '#202225', mode: 'dark' },
  { id: 'plum-night', name: 'Сливовая ночь', description: 'Тёмный фиолетовый', color: '#c3a0ff', surface: '#211b2b', mode: 'dark' },
  { id: 'emerald-night', name: 'Тёмный лес', description: 'Глубокий зелёный', color: '#72c59b', surface: '#15241f', mode: 'dark' },
  { id: 'ocean', name: 'Океан', description: 'Морские оттенки', color: '#187c9a', surface: '#edf6f8' },
  { id: 'sand', name: 'Песок', description: 'Тёплая нейтральная', color: '#ad7943', surface: '#f7f2e9' },
  { id: 'forest', name: 'Лес', description: 'Глубокая зелень', color: '#527850', surface: '#eef4ed' },
  { id: 'lavender', name: 'Лаванда', description: 'Мягкий сиреневый', color: '#8064bb', surface: '#f4f0f9' },
  { id: 'rose', name: 'Роза', description: 'Тёплые розовые тона', color: '#b85f7c', surface: '#faf0f3' },
  { id: 'mint', name: 'Мята', description: 'Свежая прохладная', color: '#328873', surface: '#edf7f2' },
] as const

export type ThemeId = (typeof themes)[number]['id']
const accentColors = ['#16865a', '#187c9a', '#8064bb', '#d66b5d', '#c58b2e', '#527850', '#b85f7c', '#328873', '#ff8d28', '#0088ff']
const THEME_KEY = 'family-budget.theme'
const ACCENT_KEY = 'family-budget.accent'
const UI_SCALE_KEY = 'family-budget.ui-scale'
const IMAGE_DB = 'family-budget-preferences'
const IMAGE_STORE = 'settings'

type ThemeContextValue = {
  theme: ThemeId
  setTheme: (theme: ThemeId) => void
  accent: string
  setAccent: (color: string) => void
  accentColors: string[]
  uiScale: UiScaleId
  setUiScale: (scale: UiScaleId) => void
  backgroundImage: boolean
  saveBackgroundImage: (image: File) => Promise<void>
  clearBackgroundImage: () => Promise<void>
}

export const uiScales = [
  { id: 'normal', name: 'Обычный', factor: 1 },
  { id: 'large', name: 'Крупный', factor: 1.1 },
  { id: 'extra-large', name: 'Очень крупный', factor: 1.2 },
] as const
export type UiScaleId = (typeof uiScales)[number]['id']

const ThemeContext = createContext<ThemeContextValue | null>(null)

function readTheme(): ThemeId {
  const value = localStorage.getItem(THEME_KEY)
  return themes.some((theme) => theme.id === value) ? value as ThemeId : 'sunset'
}

function readUiScale(): UiScaleId {
  const value = localStorage.getItem(UI_SCALE_KEY)
  return uiScales.some((item) => item.id === value) ? value as UiScaleId : 'normal'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeId>(readTheme)
  const [accent, setAccent] = useState(() => localStorage.getItem(ACCENT_KEY) ?? themes[0].color)
  const [uiScale, setUiScale] = useState<UiScaleId>(readUiScale)
  const [backgroundImage, setHasBackgroundImage] = useState(false)
  const backgroundUrl = useRef<string | null>(null)

  useEffect(() => {
    const definition = themes.find((item) => item.id === theme)
    document.documentElement.dataset.theme = definition && 'mode' in definition && definition.mode === 'dark' ? 'dark' : theme
    document.documentElement.dataset.themeVariant = theme
    document.documentElement.style.setProperty('--accent', accent)
    const color = accent
    document.documentElement.style.setProperty('--accent-soft', `${color}18`)
    const themeColor = theme === 'sunset' ? '#181818'
      : theme === 'midnight' ? '#0b1220'
      : theme === 'graphite' ? '#17191b'
      : theme === 'plum-night' ? '#18141f'
      : theme === 'emerald-night' ? '#101a16'
      : definition && 'surface' in definition ? definition.surface
      : '#101925'
    document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute('content', themeColor)
    localStorage.setItem(THEME_KEY, theme)
    localStorage.setItem(ACCENT_KEY, accent)
  }, [theme, accent])

  useEffect(() => {
    const factor = uiScales.find((item) => item.id === uiScale)?.factor ?? 1
    document.documentElement.style.zoom = String(factor)
    localStorage.setItem(UI_SCALE_KEY, uiScale)
  }, [uiScale])

  useEffect(() => {
    let activeUrl: string | null = null
    void readImage().then((image) => {
      if (image) {
        activeUrl = URL.createObjectURL(image)
        backgroundUrl.current = activeUrl
        setBackground(activeUrl)
        setHasBackgroundImage(true)
      }
    }).catch(() => setHasBackgroundImage(false))
    return () => { if (backgroundUrl.current) URL.revokeObjectURL(backgroundUrl.current) }
  }, [])

  async function saveBackgroundImage(image: File) {
    if (!image.type.startsWith('image/')) throw new Error('Выберите файл изображения.')
    if (image.size > 8 * 1024 * 1024) throw new Error('Размер изображения должен быть не больше 8 МБ.')
    await writeImage(image)
    const url = URL.createObjectURL(image)
    document.documentElement.style.setProperty('--custom-background-image-url', `url("${url}")`)
    if (backgroundUrl.current) URL.revokeObjectURL(backgroundUrl.current)
    backgroundUrl.current = url
    document.documentElement.dataset.wallpaper = 'true'
    setHasBackgroundImage(true)
  }

  async function clearBackgroundImage() {
    await removeImage()
    if (backgroundUrl.current) URL.revokeObjectURL(backgroundUrl.current)
    backgroundUrl.current = null
    document.documentElement.style.removeProperty('--custom-background-image-url')
    delete document.documentElement.dataset.wallpaper
    setHasBackgroundImage(false)
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme, accent, setAccent, accentColors, uiScale, setUiScale, backgroundImage, saveBackgroundImage, clearBackgroundImage }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme must be used inside ThemeProvider')
  return value
}

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(IMAGE_DB, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(IMAGE_STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function readImage() {
  const db = await openDatabase()
  return new Promise<Blob | undefined>((resolve, reject) => {
    const request = db.transaction(IMAGE_STORE, 'readonly').objectStore(IMAGE_STORE).get('background')
    request.onsuccess = () => resolve(request.result as Blob | undefined)
    request.onerror = () => reject(request.error)
  })
}

async function writeImage(image: Blob) {
  const db = await openDatabase()
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(IMAGE_STORE, 'readwrite')
    transaction.objectStore(IMAGE_STORE).put(image, 'background')
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
  })
}

async function removeImage() {
  const db = await openDatabase()
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(IMAGE_STORE, 'readwrite')
    transaction.objectStore(IMAGE_STORE).delete('background')
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
  })
}

function setBackground(url: string) {
  document.documentElement.style.setProperty('--custom-background-image-url', `url("${url}")`)
  document.documentElement.dataset.wallpaper = 'true'
}
