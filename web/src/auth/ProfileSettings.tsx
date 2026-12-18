import { useEffect, useRef, useState } from 'react'
import { Camera, Check, LoaderCircle, Trash2, UserRound } from 'lucide-react'
import { useAuth } from './AuthContext'
import { pocketbase } from '../lib/pocketbase'
import { useHousehold } from '../household/HouseholdContext'

export default function ProfileSettings() {
  const { record } = useAuth()
  const { syncProfile } = useHousehold()
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState(record?.display_name ?? '')
  const [nameBusy, setNameBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => setName(record?.display_name ?? ''), [record?.id, record?.display_name])

  const avatarUrl = record?.avatar
    ? pocketbase.files.getURL(record, record.avatar, { thumb: '160x160' })
    : ''
  const displayName = record?.display_name?.trim() || record?.email || 'Пользователь'

  async function saveAvatar(file?: File) {
    if (!file || !record) return
    setError('')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Выберите изображение в формате JPG, PNG или WebP.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Размер изображения не должен превышать 5 МБ.')
      return
    }

    setBusy(true)
    try {
      const updated = await pocketbase.collection('users').update(record.id, { avatar: file })
      pocketbase.authStore.save(pocketbase.authStore.token, updated)
      await syncProfile(updated.display_name ?? '', updated.avatar ?? '')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить аватар.')
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function removeAvatar() {
    if (!record) return
    setError('')
    setBusy(true)
    try {
      const updated = await pocketbase.collection('users').update(record.id, { avatar: null })
      pocketbase.authStore.save(pocketbase.authStore.token, updated)
      await syncProfile(updated.display_name ?? '', '')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось удалить аватар.')
    } finally {
      setBusy(false)
    }
  }

  async function saveName() {
    if (!record || !name.trim() || name.trim() === record.display_name) return
    setError('')
    setNameBusy(true)
    try {
      const updated = await pocketbase.collection('users').update(record.id, { display_name: name.trim() })
      pocketbase.authStore.save(pocketbase.authStore.token, updated)
      await syncProfile(updated.display_name ?? '', updated.avatar ?? '')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось сохранить имя.')
    } finally {
      setNameBusy(false)
    }
  }

  return (
    <section className="panel settings-card profile-settings">
      <div className="settings-card-heading"><span className="settings-icon"><UserRound size={18} /></span><div><h2>Профиль</h2><p>Фото и имя, которые увидят участники семьи.</p></div></div>
      <div className="profile-settings-row">
        <span className="profile-avatar-large">
          {avatarUrl ? <img src={avatarUrl} alt={`Аватар ${displayName}`} /> : displayName.charAt(0).toLocaleUpperCase('ru-RU')}
        </span>
        <div className="profile-settings-copy"><strong>{displayName}</strong><small>{record?.email}</small></div>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="visually-hidden" onChange={(event) => void saveAvatar(event.target.files?.[0])} />
        <button className="secondary-button" type="button" disabled={busy || !record} onClick={() => fileRef.current?.click()}>
          {busy ? <LoaderCircle size={15} className="spin" /> : <Camera size={15} />}{avatarUrl ? 'Сменить аватар' : 'Загрузить аватар'}
        </button>
        {avatarUrl && <button className="icon-button delete-background" type="button" aria-label="Удалить аватар" disabled={busy} onClick={() => void removeAvatar()}><Trash2 size={16} /></button>}
      </div>
      <div className="account-fields">
        <label className="field-label">Имя<input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} placeholder="Ваше имя" /></label>
        <button className="secondary-button account-save-name" type="button" disabled={nameBusy || !name.trim() || name.trim() === record?.display_name} onClick={() => void saveName()}>{nameBusy ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}Сохранить имя</button>
        <label className="field-label account-email-field">Почта<input value={record?.email ?? ''} readOnly /></label>
      </div>
      <p className="settings-footnote">Поддерживаются изображения до 5 МБ.</p>
      {error && <p className="settings-error" role="alert">{error}</p>}
    </section>
  )
}
