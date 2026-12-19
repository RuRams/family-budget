import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Check, ImagePlus, LoaderCircle, MapPin, Pencil, Plus, RefreshCw, ShoppingBasket, Store, Trash2, X } from 'lucide-react'
import type { RecordModel } from 'pocketbase'
import { pocketbase } from '../lib/pocketbase'
import { useAuth } from '../auth/AuthContext'
import { useHousehold } from '../household/HouseholdContext'
import { useDisplayCurrency } from '../currency/CurrencyContext'
import { createFamilyNotification } from '../notifications/createFamilyNotification'
import { inferProductCategory, productCategoryNames } from './productCategories'
import { formatGroupedNumber, GroupedNumberInput, parseGroupedNumber } from '../components/GroupedNumberInput'

type StoreRecord = RecordModel & { name: string; address?: string; icon?: string; photo?: string; latitude?: number; longitude?: number; household: string }
type AddressSuggestion = { display_name: string; lat: string; lon: string }
type ShoppingItem = RecordModel & {
  name: string
  photo?: string
  store?: string
  quantity: number
  unit: string
  unit_price?: number
  currency: string
  is_purchased: boolean
  planned_purchase_date?: string
  purchased_at?: string
  notes?: string
  product_category?: string
  added_at: string
  household: string
}

type ListFilter = 'all' | 'planned' | 'purchased'
const supportedImages = ['image/jpeg', 'image/png', 'image/webp']
const unitOptions = ['шт', 'кг', 'г', 'л', 'мл', 'упаковка', 'пачка', 'бутылка', 'банка', 'коробка', 'пакет', 'пара', 'комплект', 'порция', 'м']

export function ShoppingPage() {
  const { record } = useAuth()
  const { household } = useHousehold()
  const householdId = household?.id
  const { currency, format } = useDisplayCurrency()
  const photoInput = useRef<HTMLInputElement>(null)
  const storePhotoInput = useRef<HTMLInputElement>(null)
  const [stores, setStores] = useState<StoreRecord[]>([])
  const [items, setItems] = useState<ShoppingItem[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [filter, setFilter] = useState<ListFilter>('planned')
  const [editing, setEditing] = useState<ShoppingItem | null>(null)
  const [itemFormOpen, setItemFormOpen] = useState(false)
  const [showStoreForm, setShowStoreForm] = useState(false)
  const [selectedStore, setSelectedStore] = useState('')
  const [name, setName] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [unit, setUnit] = useState('шт')
  const [customUnit, setCustomUnit] = useState(false)
  const [unitPrice, setUnitPrice] = useState('')
  const [storeId, setStoreId] = useState('')
  const [notes, setNotes] = useState('')
  const [productCategory, setProductCategory] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [removePhoto, setRemovePhoto] = useState(false)
  const [storeName, setStoreName] = useState('')
  const [storeAddress, setStoreAddress] = useState('')
  const [storePhoto, setStorePhoto] = useState<File | null>(null)
  const [storePhotoTarget, setStorePhotoTarget] = useState('')
  const [addressSuggestions, setAddressSuggestions] = useState<AddressSuggestion[]>([])
  const [selectedCoordinates, setSelectedCoordinates] = useState<{ latitude: number; longitude: number } | null>(null)
  const [addressSearching, setAddressSearching] = useState(false)
  const [storeDistances, setStoreDistances] = useState<Record<string, string>>({})
  const [storeRoutes, setStoreRoutes] = useState<Record<string, string>>({})
  const [mapStore, setMapStore] = useState<StoreRecord | null>(null)
  const [distanceLoading, setDistanceLoading] = useState('')
  const [purchaseDate, setPurchaseDate] = useState('')
  const storePhotoPreview = useMemo(() => storePhoto ? URL.createObjectURL(storePhoto) : '', [storePhoto])

  useEffect(() => () => { if (storePhotoPreview) URL.revokeObjectURL(storePhotoPreview) }, [storePhotoPreview])

  const refresh = useCallback(async () => {
    if (!householdId) { setStores([]); setItems([]); setLoading(false); return }
    setError('')
    try {
      const householdFilter = pocketbase.filter('household = {:household}', { household: householdId })
      const [loadedStores, loadedItems] = await Promise.all([
        pocketbase.collection<StoreRecord>('shopping_stores').getFullList({ filter: householdFilter, sort: 'name' }),
        pocketbase.collection<ShoppingItem>('shopping_items').getFullList({ filter: householdFilter, sort: '-added_at' }),
      ])
      setStores(loadedStores)
      setItems(loadedItems)
      setStoreId((current) => loadedStores.some((store) => store.id === current) ? current : '')
    } catch (reason) {
      setError(describeError(reason, 'Не удалось загрузить список покупок.'))
    } finally { setLoading(false) }
  }, [householdId])

  useEffect(() => { void refresh() }, [refresh])

  useEffect(() => {
    if (!itemFormOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') resetItemForm()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [itemFormOpen])

  const visibleItems = useMemo(() => items.filter((item) =>
    (!selectedStore || item.store === selectedStore) &&
    (filter === 'all' || (filter === 'purchased' ? item.is_purchased : !item.is_purchased))), [filter, items, selectedStore])
  const plannedTotal = useMemo(() => items.filter((item) => !item.is_purchased)
    .reduce((total, item) => total + Number(item.unit_price || 0) * Number(item.quantity || 0), 0), [items])

  function resetItemForm() {
    setEditing(null); setName(''); setQuantity('1'); setUnit('шт'); setCustomUnit(false); setUnitPrice(''); setStoreId(selectedStore); setNotes(''); setProductCategory(''); setPurchaseDate('')
    setPhoto(null); setRemovePhoto(false)
    setItemFormOpen(false)
    if (photoInput.current) photoInput.current.value = ''
  }

  function editItem(item: ShoppingItem) {
    setEditing(item); setName(item.name); setQuantity(String(item.quantity)); setUnit(item.unit); setCustomUnit(!unitOptions.includes(item.unit))
    setUnitPrice(item.unit_price == null ? '' : formatGroupedNumber(String(item.unit_price))); setStoreId(item.store || '')
    setNotes(item.notes || ''); setProductCategory(item.product_category || inferProductCategory(item.name)); setPurchaseDate(item.planned_purchase_date ? item.planned_purchase_date.slice(0, 10) : ''); setPhoto(null); setRemovePhoto(false)
    setItemFormOpen(true)
  }

  function choosePhoto(file?: File) {
    if (!file) return
    if (!supportedImages.includes(file.type)) { setError('Для фото подойдут JPG, PNG или WebP.'); return }
    if (file.size > 5 * 1024 * 1024) { setError('Фото должно быть не больше 5 МБ.'); return }
    setError(''); setPhoto(file); setRemovePhoto(false)
  }

  async function saveItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!household || !record) return
    setSaving(true); setError(''); setNotice('')
    try {
      const payload: Record<string, unknown> = {
        household: household.id,
        store: storeId || '',
        name: name.trim(),
        quantity: Number(quantity),
        unit: unit.trim(),
        unit_price: unitPrice === '' ? 0 : parseGroupedNumber(unitPrice),
        currency: household.base_currency,
        is_purchased: editing?.is_purchased ?? false,
        planned_purchase_date: purchaseDate ? `${purchaseDate} 00:00:00.000Z` : '',
        notes: notes.trim(),
        product_category: productCategory || inferProductCategory(name),
      }
      if (!editing) {
        payload.added_by = record.id
        payload.added_at = new Date().toISOString()
      }
      if (photo) payload.photo = photo
      else if (removePhoto) payload.photo = null

      if (editing) await pocketbase.collection('shopping_items').update(editing.id, payload)
      else await pocketbase.collection('shopping_items').create(payload)
      void createFamilyNotification({
        household: household.id, actorId: record.id, actorName: record.display_name || record.email || 'Участник',
        eventType: 'purchase', title: editing ? 'Изменён товар в списке' : 'Добавлен товар в список',
        body: `${name.trim()} · ${quantity} ${unit}${storeId ? ` · ${stores.find((store) => store.id === storeId)?.name || ''}` : ''}`,
        link: '/shopping',
      })
      setNotice(editing ? 'Товар обновлён.' : 'Товар добавлен в список.')
      resetItemForm()
      await refresh()
    } catch (reason) { setError(describeError(reason, 'Не удалось сохранить товар.')) }
    finally { setSaving(false) }
  }

  async function saveStore(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!household || !record) return
    setSaving(true); setError('')
    try {
      const payload: Record<string, unknown> = {
        household: household.id, name: storeName.trim(), address: storeAddress.trim(), icon: '',
        latitude: selectedCoordinates?.latitude ?? 0, longitude: selectedCoordinates?.longitude ?? 0, created_by: record.id,
      }
      if (storePhoto) payload.photo = storePhoto
      const created = await pocketbase.collection<StoreRecord>('shopping_stores').create(payload)
      setStoreName(''); setStoreAddress(''); setStorePhoto(null); setSelectedCoordinates(null); setAddressSuggestions([]); setShowStoreForm(false); setStoreId(created.id)
      if (storePhotoInput.current) storePhotoInput.current.value = ''
      setNotice(`Магазин «${created.name}» добавлен.`)
      await refresh()
    } catch (reason) { setError(describeError(reason, 'Не удалось добавить магазин.')) }
    finally { setSaving(false) }
  }

  async function searchAddress() {
    if (!storeAddress.trim()) return
    setAddressSearching(true); setError(''); setAddressSuggestions([]); setSelectedCoordinates(null)
    try {
      const query = new URLSearchParams({ q: storeAddress.trim(), format: 'jsonv2', limit: '5', addressdetails: '1', 'accept-language': 'ru' })
      const response = await fetch(`https://nominatim.openstreetmap.org/search?${query}`)
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const results = await response.json() as AddressSuggestion[]
      setAddressSuggestions(results)
      if (!results.length) setError('Адрес не найден. Уточните улицу и город или оставьте адрес текстом.')
    } catch { setError('Не удалось найти адрес. Проверьте соединение или введите адрес вручную.') }
    finally { setAddressSearching(false) }
  }

  async function calculateDistance(store: StoreRecord) {
    if (store.latitude == null || store.longitude == null || (store.latitude === 0 && store.longitude === 0)) { setError('Для магазина не выбраны координаты. Измените адрес и выберите его из результатов поиска.'); return }
    if (!navigator.geolocation) { setError('Этот браузер не поддерживает определение местоположения.'); return }
    setDistanceLoading(store.id); setError('')
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }))
      const { latitude, longitude } = position.coords
      const endpoint = `https://router.project-osrm.org/route/v1/driving/${longitude},${latitude};${store.longitude},${store.latitude}?overview=false`
      const response = await fetch(endpoint)
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const data = await response.json() as { code: string; routes?: Array<{ distance: number; duration: number }> }
      const route = data.routes?.[0]
      if (!route) throw new Error(data.code)
      setStoreDistances((current) => ({ ...current, [store.id]: `${(route.distance / 1000).toFixed(1)} км · около ${Math.round(route.duration / 60)} мин` }))
      setStoreRoutes((current) => ({ ...current, [store.id]: `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${latitude},${longitude};${store.latitude},${store.longitude}` }))
    } catch (reason) { setError(reason instanceof GeolocationPositionError ? 'Разрешите доступ к местоположению, чтобы рассчитать расстояние и маршрут.' : 'Не удалось рассчитать маршрут. Попробуйте позже.') }
    finally { setDistanceLoading('') }
  }

  async function uploadStorePhoto(file?: File) {
    if (!file || !storePhotoTarget) return
    if (!supportedImages.includes(file.type)) { setError('Для фото подойдут JPG, PNG или WebP.'); return }
    if (file.size > 5 * 1024 * 1024) { setError('Фото должно быть не больше 5 МБ.'); return }
    setSaving(true); setError('')
    try {
      const updated = await pocketbase.collection<StoreRecord>('shopping_stores').update(storePhotoTarget, { photo: file })
      setStores((current) => current.map((store) => store.id === updated.id ? updated : store))
      setNotice('Фото магазина обновлено.')
    } catch (reason) { setError(describeError(reason, 'Не удалось загрузить фото магазина.')) }
    finally { setSaving(false); setStorePhotoTarget(''); if (storePhotoInput.current) storePhotoInput.current.value = '' }
  }

  async function togglePurchased(item: ShoppingItem) {
    setError(''); setNotice('')
    try {
      const purchased = !item.is_purchased
      const purchasedAt = purchased ? new Date().toISOString() : ''
      await pocketbase.collection('shopping_items').update(item.id, { is_purchased: purchased, purchased_at: purchasedAt })
      if (household && record) void createFamilyNotification({
        household: household.id, actorId: record.id, actorName: record.display_name || record.email || 'Участник',
        eventType: 'purchase', title: purchased ? 'Покупка отмечена' : 'Покупка возвращена в список',
        body: item.name, link: '/shopping',
      })
      setItems((current) => current.map((row) => row.id === item.id ? { ...row, is_purchased: purchased, purchased_at: purchasedAt } : row))
    } catch (reason) { setError(describeError(reason, 'Не удалось изменить отметку о покупке.')) }
  }

  async function deleteItem(item: ShoppingItem) {
    if (!window.confirm(`Удалить «${item.name}» из списка покупок?`)) return
    try {
      await pocketbase.collection('shopping_items').delete(item.id)
      setItems((current) => current.filter((row) => row.id !== item.id))
      if (editing?.id === item.id) resetItemForm()
    } catch (reason) { setError(describeError(reason, 'Не удалось удалить товар.')) }
  }

  function openStore(store: StoreRecord) {
    setSelectedStore(store.id)
    setFilter('all')
    document.querySelector('.shopping-list-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function addForStore(store: StoreRecord) {
    setEditing(null); setSelectedStore(store.id); setStoreId(store.id); setName(''); setQuantity('1'); setUnit('шт'); setCustomUnit(false); setUnitPrice(''); setNotes(''); setPurchaseDate(''); setPhoto(null); setRemovePhoto(false)
    setItemFormOpen(true)
  }

  if (!household) return <div className="section-page"><div className="page-heading"><div><div className="eyebrow">СЕМЕЙНЫЙ БЮДЖЕТ</div><h1>Покупки</h1><p>Сначала подключите семью в разделе «Семья».</p></div></div></div>

  return <div className="section-page shopping-page">
    <div className="page-heading">
      <div><h1>Покупки</h1></div>
      <div className="shopping-heading-actions">
        <button className="icon-button" type="button" aria-label="Обновить список" onClick={() => void refresh()}><RefreshCw size={17} /></button>
        <button className="primary-button" type="button" onClick={() => { resetItemForm(); setStoreId(selectedStore); setItemFormOpen(true) }}><Plus size={16} />Добавить товар</button>
      </div>
    </div>
    {error && <div className="form-message error-message" role="alert">{error}</div>}
    {notice && <div className="form-message success-message" role="status">{notice}</div>}

    <section className="shopping-summary">
      <div className="shopping-total-card"><span className="shopping-summary-icon"><ShoppingBasket size={19} /></span><div><small>Ориентир · {currency}</small><strong>{format(plannedTotal, household.base_currency)}</strong></div></div>
      <div className="shopping-total-card"><span className="shopping-summary-icon"><Check size={19} /></span><div><small>В списке</small><strong>{items.filter((item) => !item.is_purchased).length} товаров</strong></div></div>
    </section>

    <input ref={storePhotoInput} type="file" accept="image/jpeg,image/png,image/webp" className="visually-hidden" onChange={(event) => storePhotoTarget === 'new' ? setStorePhoto(event.target.files?.[0] ?? null) : void uploadStorePhoto(event.target.files?.[0])} />

    {showStoreForm && <form className="panel shopping-store-form" onSubmit={saveStore}>
      <div className="panel-heading"><div><h2><Store size={16} /> Новый магазин</h2><p>Добавьте магазин, чтобы привязывать к нему товары.</p></div><button className="icon-button" type="button" aria-label="Закрыть форму магазина" onClick={() => setShowStoreForm(false)}><X size={17} /></button></div>
      <div className="shopping-store-fields"><label className="field-label">Название<input required maxLength={100} value={storeName} onChange={(event) => setStoreName(event.target.value)} placeholder="Например, WinMart" /></label><label className="field-label">Адрес<input maxLength={255} value={storeAddress} onChange={(event) => { setStoreAddress(event.target.value); setSelectedCoordinates(null) }} placeholder="Улица и город" /></label><button className="secondary-button" type="button" disabled={addressSearching} onClick={() => void searchAddress()}>{addressSearching ? 'Ищем…' : 'Найти адрес'}</button><button className="secondary-button" type="button" onClick={() => { setStorePhotoTarget('new'); storePhotoInput.current?.click() }}><ImagePlus size={15} />{storePhoto ? 'Заменить фото' : 'Добавить фото магазина'}</button><button className="primary-button" disabled={saving}><Plus size={15} />Сохранить магазин</button></div>
      {storePhoto && storePhotoPreview && <div className="shopping-store-photo-preview"><img src={storePhotoPreview} alt="Предпросмотр фото магазина" /><span>{storePhoto.name}</span><button className="secondary-button" type="button" onClick={() => { setStorePhoto(null); if (storePhotoInput.current) storePhotoInput.current.value = '' }}>Убрать фото</button></div>}
      {addressSuggestions.length > 0 && <div className="store-address-results"><strong>Выберите точку на карте</strong>{addressSuggestions.map((result) => <button key={`${result.lat},${result.lon}`} type="button" onClick={() => { setStoreAddress(result.display_name); setSelectedCoordinates({ latitude: Number(result.lat), longitude: Number(result.lon) }); setAddressSuggestions([]) }}><MapPin size={14} />{result.display_name}</button>)}</div>}
    </form>}

    <section className="panel shopping-stores-card"><div className="panel-heading"><div><h2>Магазины</h2><p>{selectedStore ? `Открыт магазин: ${stores.find((store) => store.id === selectedStore)?.name ?? ''}` : 'Откройте магазин, чтобы посмотреть его товары.'}</p></div><div className="shopping-store-heading-actions"><button className="secondary-button" type="button" onClick={() => setShowStoreForm((value) => !value)}><Store size={15} />{showStoreForm ? 'Скрыть форму' : 'Добавить магазин'}</button>{selectedStore && <button className="secondary-button" type="button" onClick={() => setSelectedStore('')}>Все магазины</button>}</div></div>{stores.length === 0 ? <div className="shopping-stores-empty">Добавьте магазин, затем привяжите к нему товары в корзине.</div> : <div className="shopping-store-cards">{stores.map((store) => { const count = items.filter((item) => item.store === store.id).length; const hasCoordinates = store.latitude != null && store.longitude != null && !(store.latitude === 0 && store.longitude === 0); const mapUrl = hasCoordinates ? `https://www.openstreetmap.org/?mlat=${store.latitude}&mlon=${store.longitude}#map=17/${store.latitude}/${store.longitude}` : ''; const imageUrl = storeLogoUrl(store); return <article className={`shopping-store-card ${selectedStore === store.id ? 'selected' : ''}`} key={store.id}><button className="shopping-store-open" type="button" onClick={() => openStore(store)}><span className="shopping-store-card-icon">{imageUrl ? <img src={imageUrl} alt="" /> : <Store size={17} />}</span><span><strong>{store.name}</strong><small>{store.address || 'Адрес не указан'} · {count} товаров</small></span></button><button className="shopping-store-photo-button" type="button" onClick={() => { setStorePhotoTarget(store.id); storePhotoInput.current?.click() }} aria-label={`Добавить или сменить фото магазина ${store.name}`} title="Фото магазина"><ImagePlus size={15} /></button><button className="shopping-store-add" type="button" onClick={() => addForStore(store)} aria-label={`Добавить товар в магазин ${store.name}`} title="Добавить товар"><Plus size={16} /></button>{mapUrl && <button className="shopping-store-map-link" type="button" onClick={() => setMapStore(store)}><MapPin size={13} />На карте</button>}{hasCoordinates && <button className="shopping-store-route" type="button" disabled={distanceLoading === store.id} onClick={() => void calculateDistance(store)}>{distanceLoading === store.id ? 'Считаем…' : storeDistances[store.id] || 'Расстояние'}</button>}{storeRoutes[store.id] && <a className="shopping-store-route-link" href={storeRoutes[store.id]} target="_blank" rel="noreferrer">Открыть маршрут</a>}</article> })}</div>}{mapStore?.latitude != null && mapStore.longitude != null && <div className="shopping-store-map"><div className="shopping-store-map-heading"><strong><MapPin size={15} />{mapStore.name}</strong><button className="icon-button" type="button" aria-label="Закрыть карту" onClick={() => setMapStore(null)}><X size={16} /></button></div><iframe title={`Карта: ${mapStore.name}`} loading="lazy" src={`https://www.openstreetmap.org/export/embed.html?bbox=${mapStore.longitude - 0.01}%2C${mapStore.latitude - 0.006}%2C${mapStore.longitude + 0.01}%2C${mapStore.latitude + 0.006}&layer=mapnik&marker=${mapStore.latitude}%2C${mapStore.longitude}`} /><a href={`https://www.openstreetmap.org/?mlat=${mapStore.latitude}&mlon=${mapStore.longitude}#map=16/${mapStore.latitude}/${mapStore.longitude}`} target="_blank" rel="noreferrer">Открыть большую карту ↗</a></div>}</section>

    {itemFormOpen && <>
      <button type="button" className="shopping-item-popover-backdrop" aria-label="Закрыть форму товара" onClick={resetItemForm} />
      <form className="shopping-item-form shopping-item-popover" role="dialog" aria-label={editing ? 'Изменить товар' : 'Добавить товар'} onSubmit={saveItem}>
      <div className="panel-heading"><div><h2>{editing ? 'Изменить товар' : 'Добавить товар в корзину'}</h2><p>{selectedStore ? `Магазин: ${stores.find((store) => store.id === selectedStore)?.name}` : 'Цена указывается за выбранную единицу.'}</p></div><button className="icon-button" type="button" aria-label="Закрыть форму товара" onClick={resetItemForm}><X size={17} /></button></div>
      <div className="shopping-fields">
        <label className="field-label shopping-product-name">Название товара<input required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} placeholder="Например, молоко" /></label>
        <label className="field-label">Магазин<select value={storeId} onChange={(event) => setStoreId(event.target.value)}><option value="">Пока без магазина</option>{stores.map((store) => <option key={store.id} value={store.id}>{store.name}</option>)}</select></label>
        <label className="field-label">Категория товара<select value={productCategory} onChange={(event) => setProductCategory(event.target.value)}><option value="">Автоопределить</option>{productCategoryNames.map((category) => <option key={category} value={category}>{category}</option>)}</select></label>
        <label className="field-label">Количество<input required type="number" min="0.01" step="0.01" value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label>
        <label className="field-label">Единица{customUnit ? <div className="custom-unit-control"><input required maxLength={24} value={unit} onChange={(event) => setUnit(event.target.value)} placeholder="Введите единицу" /><button className="unit-picker-back" type="button" onClick={() => { setCustomUnit(false); setUnit('шт') }}>Из списка</button></div> : <select value={unit} onChange={(event) => { if (event.target.value === '__custom') { setCustomUnit(true); setUnit('') } else setUnit(event.target.value) }}>{unitOptions.map((option) => <option key={option} value={option}>{option}</option>)}<option value="__custom">Своя единица…</option></select>}</label>
        <label className="field-label">Цена за единицу ({household.base_currency})<GroupedNumberInput value={unitPrice} onValueChange={setUnitPrice} placeholder="Неизвестно" /></label>
        <label className="field-label">Дата закупки<input type="date" value={purchaseDate} onChange={(event) => setPurchaseDate(event.target.value)} /></label>
        <label className="field-label shopping-notes">Заметка<input maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Бренд, размер упаковки и т.п." /></label>
        <div className="shopping-photo-field">
          <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" className="visually-hidden" onChange={(event) => choosePhoto(event.target.files?.[0])} />
          <button className="secondary-button" type="button" onClick={() => photoInput.current?.click()}><ImagePlus size={15} />{photo ? 'Фото выбрано' : editing?.photo && !removePhoto ? 'Сменить фото' : 'Добавить фото'}</button>
          {editing?.photo && !removePhoto && <button className="shopping-remove-photo" type="button" onClick={() => { setRemovePhoto(true); setPhoto(null) }}>Убрать фото</button>}
          {photo && <span className="shopping-photo-name">{photo.name}</span>}
        </div>
      </div>
      <button className="primary-button shopping-submit" type="submit" disabled={saving}>{saving ? <LoaderCircle size={16} className="spin" /> : editing ? <Pencil size={15} /> : <Plus size={16} />}{saving ? 'Сохраняем…' : editing ? 'Сохранить товар' : 'Добавить в список'}</button>
      </form>
    </>}

    <section className="panel shopping-list-card">
      <div className="panel-heading shopping-list-heading"><div><h2>{selectedStore ? `${stores.find((store) => store.id === selectedStore)?.name ?? 'Магазин'} · товары` : 'Корзина покупок'}</h2><p>{visibleItems.length} товаров{selectedStore ? '' : ` · ${stores.length} магазинов`}</p></div><div className="shopping-filter" role="group" aria-label="Фильтр списка покупок">
        {([['planned', 'Купить'], ['purchased', 'Куплено'], ['all', 'Все']] as const).map(([key, label]) => <button key={key} type="button" className={filter === key ? 'active' : ''} aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>)}
      </div></div>
      {loading ? <div className="household-loading"><LoaderCircle size={20} className="spin" />Загружаем список…</div> : visibleItems.length === 0 ? <div className="empty-list"><span className="empty-list-icon"><ShoppingBasket size={17} /></span><strong>{filter === 'purchased' ? 'Покупок пока нет' : 'Список пока пуст'}</strong><span>{filter === 'purchased' ? 'Отмечайте купленные товары, чтобы видеть их здесь.' : 'Добавьте товар — и его фото, магазин и цена появятся здесь.'}</span></div> : <div className="shopping-items">{visibleItems.map((item) => {
        const store = stores.find((candidate) => candidate.id === item.store)
        const imageUrl = item.photo ? pocketbase.files.getURL(item, item.photo, { thumb: '240x240' }) : ''
        const subtotal = Number(item.quantity || 0) * Number(item.unit_price || 0)
        return <article className={`shopping-item ${item.is_purchased ? 'purchased' : ''}`} key={item.id}>
          <button className={`shopping-check ${item.is_purchased ? 'checked' : ''}`} type="button" aria-label={item.is_purchased ? `Вернуть ${item.name} в список` : `Отметить ${item.name} купленным`} onClick={() => void togglePurchased(item)}>{item.is_purchased && <Check size={15} />}</button>
          {imageUrl ? <img className="shopping-item-photo" src={imageUrl} alt={item.name} /> : <span className="shopping-item-photo shopping-item-placeholder"><ImagePlus size={18} /></span>}
          <div className="shopping-item-main"><strong>{item.name}</strong><small>{item.quantity} {item.unit}{item.unit_price ? ` · ${format(item.unit_price, item.currency)} / ${item.unit}` : ''}{item.notes ? ` · ${item.notes}` : ''}</small><span className="shopping-item-store">{store ? <><Store size={12} />{store.name}{store.address && <span><MapPin size={11} />{store.address}</span>}</> : 'Магазин не выбран'}{item.is_purchased && item.purchased_at && <span>Куплено: {new Date(item.purchased_at).toLocaleDateString('ru-RU')}</span>}{!item.is_purchased && item.planned_purchase_date && <span>Закупка: {new Date(item.planned_purchase_date).toLocaleDateString('ru-RU')}</span>}</span></div>
          <div className="shopping-item-price">{item.unit_price ? <><strong>{format(subtotal, item.currency)}</strong><small>за {item.quantity} {item.unit}</small></> : <small>Цена не указана</small>}</div>
          <button className="icon-button" type="button" aria-label={`Изменить ${item.name}`} onClick={() => editItem(item)}><Pencil size={15} /></button>
          <button className="icon-button shopping-delete" type="button" aria-label={`Удалить ${item.name}`} onClick={() => void deleteItem(item)}><Trash2 size={15} /></button>
        </article>
      })}</div>}
    </section>
  </div>
}

function describeError(reason: unknown, fallback: string) {
  if (reason && typeof reason === 'object' && 'status' in reason && reason.status === 0) return 'Нет соединения с сервером PocketBase.'
  if (reason && typeof reason === 'object' && 'response' in reason) {
    const response = reason.response as { message?: string; data?: Record<string, { message?: string }> }
    return Object.values(response.data ?? {}).find((field) => field?.message)?.message ?? response.message ?? fallback
  }
  return reason instanceof Error ? reason.message : fallback
}

function storeLogoUrl(store: StoreRecord) {
  return store.photo ? pocketbase.getFileUrl(store, store.photo) : ''
}
