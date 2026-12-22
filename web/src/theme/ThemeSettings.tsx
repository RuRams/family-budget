import { useRef, useState } from 'react'
import { Check, ImagePlus, Palette, Scaling, Tags, Trash2 } from 'lucide-react'
import { themes, uiScales, useTheme } from './ThemeContext'
import { CategoryIcon } from '../components/CategoryIcon'
import { categoryIconStyles } from '../transactions/categoryIcons'

export default function ThemeSettings() {
  const { theme, setTheme, accent, setAccent, accentColors, uiScale, setUiScale, categoryIconStyle, setCategoryIconStyle, backgroundImage, saveBackgroundImage, clearBackgroundImage } = useTheme()
  const fileRef = useRef<HTMLInputElement>(null)
  const [imageError, setImageError] = useState('')
  const [savingImage, setSavingImage] = useState(false)

  async function handleImageChange(file?: File) {
    if (!file) return
    setImageError('')
    setSavingImage(true)
    try {
      await saveBackgroundImage(file)
    } catch (error) {
      setImageError(error instanceof Error ? error.message : 'Не удалось сохранить изображение.')
    } finally {
      setSavingImage(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function handleClearImage() {
    setImageError('')
    try {
      await clearBackgroundImage()
    } catch {
      setImageError('Не удалось удалить сохранённое изображение.')
    }
  }

  return (
    <div className="theme-settings">
      <section className="panel settings-card">
        <div className="settings-card-heading"><span className="settings-icon"><Scaling size={18} /></span><div><h2>Размер интерфейса</h2><p>Увеличьте шрифт, кнопки и остальные элементы.</p></div></div>
        <div className="ui-scale-options" role="group" aria-label="Размер интерфейса">
          {uiScales.map((item) => <button key={item.id} type="button" className={`ui-scale-choice ${uiScale === item.id ? 'selected' : ''}`} aria-pressed={uiScale === item.id} onClick={() => setUiScale(item.id)}><strong>{item.name}</strong><small>{Math.round(item.factor * 100)}%</small></button>)}
        </div>
      </section>

      <section className="panel settings-card">
        <div className="settings-card-heading"><span className="settings-icon"><Tags size={18} /></span><div><h2>Иконки категорий</h2><p>Стиль значков в категориях и истории операций. Настройка сохраняется в этом браузере.</p></div></div>
        <div className="category-icon-style-options" role="group" aria-label="Стиль иконок категорий">
          {categoryIconStyles.map((item) => <button key={item.id} type="button" className={`category-icon-style-choice ${categoryIconStyle === item.id ? 'selected' : ''}`} aria-pressed={categoryIconStyle === item.id} onClick={() => setCategoryIconStyle(item.id)}>
            <span className="category-icon-style-preview"><CategoryIcon name="Продукты" style={item.id} /><CategoryIcon name="Транспорт" style={item.id} /><CategoryIcon name="Подарки" style={item.id} /></span>
            <strong>{item.name}</strong>
          </button>)}
        </div>
      </section>

      <section className="panel settings-card">
        <div className="settings-card-heading"><span className="settings-icon"><Palette size={18} /></span><div><h2>Тема оформления</h2><p>Выберите общий фон и настроение приложения.</p></div></div>
        <div className="theme-grid" role="group" aria-label="Выбор темы">
          {themes.map((item) => (
            <button key={item.id} className={`theme-choice ${theme === item.id ? 'selected' : ''}`} type="button" aria-pressed={theme === item.id} onClick={() => { setTheme(item.id); setAccent(item.color) }}>
              <span className={`theme-preview theme-preview-${item.id}`} style={{ backgroundColor: item.surface }}>
                <i style={{ backgroundColor: item.color }} /><i /><i /><b style={{ backgroundColor: item.color }} />
                {theme === item.id && <span className="theme-check"><Check size={13} /></span>}
              </span>
              <strong>{item.name}</strong><small>{item.description}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="panel settings-card">
        <div className="settings-card-heading"><span className="settings-icon"><span className="accent-symbol">A</span></span><div><h2>Акцентный цвет</h2><p>Цвет кнопок, активных пунктов и графиков.</p></div></div>
        <div className="accent-options" role="group" aria-label="Акцентный цвет">
          {accentColors.map((color) => <button key={color} className={`accent-swatch ${accent.toLowerCase() === color.toLowerCase() ? 'selected' : ''}`} type="button" aria-label={`Выбрать цвет ${color}`} aria-pressed={accent.toLowerCase() === color.toLowerCase()} style={{ backgroundColor: color }} onClick={() => setAccent(color)}>{accent.toLowerCase() === color.toLowerCase() && <Check size={16} />}</button>)}
          <label className={`custom-color-button ${!accentColors.includes(accent.toLowerCase()) ? 'selected' : ''}`} title="Свой цвет">
            <input aria-label="Выбрать свой цвет" type="color" value={accent} onChange={(event) => setAccent(event.target.value)} />
            <span>Свой цвет</span>
          </label>
        </div>
      </section>

      <section className="panel settings-card">
        <div className="settings-card-heading"><span className="settings-icon"><ImagePlus size={18} /></span><div><h2>Фоновое изображение</h2><p>Загрузите свою картинку для фона приложения.</p></div></div>
        <div className="background-settings-row">
          <div className="background-preview"><ImagePlus size={18} /><span>{backgroundImage ? 'Собственный фон включён' : 'Используется фон темы'}</span></div>
          <input ref={fileRef} type="file" accept="image/*" className="visually-hidden" onChange={(event) => void handleImageChange(event.target.files?.[0])} />
          <button className="secondary-button" type="button" disabled={savingImage} onClick={() => fileRef.current?.click()}>{savingImage ? 'Сохраняем…' : 'Выбрать изображение'}</button>
          {backgroundImage && <button className="icon-button delete-background" type="button" aria-label="Убрать фоновое изображение" onClick={() => void handleClearImage()}><Trash2 size={17} /></button>}
        </div>
        <p className="settings-footnote">Изображение хранится только в этом браузере и не отправляется в аккаунт. Максимальный размер — 8 МБ.</p>
        {imageError && <p className="settings-error" role="alert">{imageError}</p>}
      </section>

      <section className="panel settings-card app-version-card" aria-label="Сведения о приложении">
        <div className="settings-card-heading"><span className="settings-icon">i</span><div><h2>О приложении</h2><p>Информация для проверки установленной версии.</p></div></div>
        <dl className="app-version-list">
          <div><dt>Версия приложения</dt><dd>{__APP_VERSION__}</dd></div>
          <div><dt>Версия сборки</dt><dd>{__BUILD_VERSION__}</dd></div>
        </dl>
      </section>
    </div>
  )
}
