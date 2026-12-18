import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { BookOpen, Check, ChefHat, ImagePlus, LoaderCircle, Pencil, Plus, RefreshCw, ShoppingBasket, Trash2, X } from 'lucide-react'
import type { RecordModel } from 'pocketbase'
import { pocketbase } from '../lib/pocketbase'
import { useAuth } from '../auth/AuthContext'
import { useHousehold } from '../household/HouseholdContext'

type ShoppingProduct = RecordModel & { name: string; unit: string; household: string; photo?: string }
type RecipeIngredient = { product: string; name: string; quantity: number; unit: string }
type RecipeRecord = RecordModel & { household: string; name: string; description?: string; servings: number; ingredients: RecipeIngredient[]; created_by: string; photo?: string }

export function RecipesPage() {
  const { record } = useAuth()
  const { household } = useHousehold()
  const householdId = household?.id
  const photoInput = useRef<HTMLInputElement>(null)
  const [recipes, setRecipes] = useState<RecipeRecord[]>([])
  const [products, setProducts] = useState<ShoppingProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState<RecipeRecord | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [servings, setServings] = useState('2')
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>([])
  const [productId, setProductId] = useState('')
  const [ingredientQuantity, setIngredientQuantity] = useState('1')
  const [photo, setPhoto] = useState<File | null>(null)
  const [removePhoto, setRemovePhoto] = useState(false)
  const photoPreview = useMemo(() => photo ? URL.createObjectURL(photo) : '', [photo])

  useEffect(() => () => { if (photoPreview) URL.revokeObjectURL(photoPreview) }, [photoPreview])

  function productForIngredient(id: string) {
    return products.find((item) => item.id === id)
  }

  function choosePhoto(file?: File) {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setError('Для фото блюда подойдут JPG, PNG или WebP.'); return }
    if (file.size > 5 * 1024 * 1024) { setError('Фото блюда должно быть не больше 5 МБ.'); return }
    setError(''); setPhoto(file); setRemovePhoto(false)
  }

  const refresh = useCallback(async () => {
    if (!householdId) { setRecipes([]); setProducts([]); setLoading(false); return }
    setError('')
    try {
      const [loadedRecipes, loadedProducts] = await Promise.all([
        pocketbase.collection<RecipeRecord>('recipes').getFullList({ filter: pocketbase.filter('household = {:household}', { household: householdId }), sort: 'name' }),
        pocketbase.collection<ShoppingProduct>('shopping_items').getFullList(),
      ])
      setRecipes(loadedRecipes)
      setProducts(loadedProducts)
    } catch (reason) { setError(describeError(reason, 'Не удалось загрузить рецепты.')) }
    finally { setLoading(false) }
  }, [householdId])

  useEffect(() => { void refresh() }, [refresh])

  function resetForm() {
    setEditing(null); setName(''); setDescription(''); setServings('2'); setIngredients([]); setProductId(''); setIngredientQuantity('1')
    setPhoto(null); setRemovePhoto(false)
    if (photoInput.current) photoInput.current.value = ''
  }

  function addIngredient() {
    const product = products.find((item) => item.id === productId)
    const amount = Number(ingredientQuantity)
    if (!product || !Number.isFinite(amount) || amount <= 0) return
    setIngredients((current) => [...current, { product: product.id, name: product.name, quantity: amount, unit: product.unit }])
    setProductId('')
    setIngredientQuantity('1')
  }

  function editRecipe(recipe: RecipeRecord) {
    setEditing(recipe); setName(recipe.name); setDescription(recipe.description ?? ''); setServings(String(recipe.servings || 1))
    setIngredients(Array.isArray(recipe.ingredients) ? recipe.ingredients : [])
    setPhoto(null); setRemovePhoto(false)
    if (photoInput.current) photoInput.current.value = ''
    document.querySelector('.recipes-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function saveRecipe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!household || !record) return
    if (!ingredients.length) { setError('Добавьте хотя бы один товар в состав рецепта.'); return }
    setSaving(true); setError(''); setNotice('')
    try {
      const data = { household: household.id, name: name.trim(), description: description.trim(), servings: Math.max(1, Number(servings) || 1), ingredients, ...(photo ? { photo } : removePhoto ? { photo: '' } : {}) }
      // created_by is immutable after creation under the PocketBase collection rules.
      if (editing) await pocketbase.collection<RecipeRecord>('recipes').update(editing.id, data)
      else await pocketbase.collection<RecipeRecord>('recipes').create({ ...data, created_by: record.id })
      resetForm()
      setNotice(editing ? 'Рецепт обновлён.' : 'Рецепт создан.')
      await refresh()
    } catch (reason) { setError(describeError(reason, 'Не удалось сохранить рецепт.')) }
    finally { setSaving(false) }
  }

  async function deleteRecipe(recipe: RecipeRecord) {
    if (!window.confirm(`Удалить рецепт «${recipe.name}»?`)) return
    setError(''); setNotice('')
    try {
      await pocketbase.collection('recipes').delete(recipe.id)
      setRecipes((current) => current.filter((item) => item.id !== recipe.id))
      if (editing?.id === recipe.id) resetForm()
      setNotice(`Рецепт «${recipe.name}» удалён.`)
    } catch (reason) { setError(describeError(reason, 'Не удалось удалить рецепт.')) }
  }

  if (!household) return <div className="section-page"><div className="page-heading"><div><div className="eyebrow">СЕМЕЙНАЯ КУХНЯ</div><h1>Рецепты</h1><p>Сначала подключите семью в разделе «Семья».</p></div></div></div>

  return <div className="section-page recipes-page">
    <div className="page-heading"><div><div className="eyebrow">СЕМЕЙНАЯ КУХНЯ</div><h1>Рецепты</h1><p>Собирайте рецепты из товаров семейного списка покупок.</p></div><button className="icon-button" type="button" aria-label="Обновить рецепты" onClick={() => void refresh()}><RefreshCw size={17} /></button></div>
    {error && <div className="form-message error-message" role="alert">{error}</div>}
    {notice && <div className="form-message success-message" role="status">{notice}</div>}

    <form className="panel recipes-form" onSubmit={(event) => void saveRecipe(event)}>
      <div className="panel-heading"><div><h2><ChefHat size={16} />{editing ? 'Изменить рецепт' : 'Новый рецепт'}</h2><p>Добавьте продукты из семейного списка и укажите их количество.</p></div>{editing && <button className="icon-button" type="button" aria-label="Отменить редактирование" onClick={resetForm}><X size={17} /></button>}</div>
      <div className="recipes-fields"><label className="field-label">Название рецепта<input required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} placeholder="Например, овощной суп" /></label><label className="field-label">Порций<input required type="number" min="1" max="100" step="1" value={servings} onChange={(event) => setServings(event.target.value)} /></label><label className="field-label recipes-description">Описание<input maxLength={1000} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Короткая заметка или способ приготовления" /></label></div>
      <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" className="visually-hidden" onChange={(event) => choosePhoto(event.target.files?.[0])} />
      <div className="recipe-photo-field"><button className="secondary-button" type="button" onClick={() => photoInput.current?.click()}><ImagePlus size={15} />{photoPreview || (editing?.photo && !removePhoto) ? 'Заменить фото блюда' : 'Добавить фото блюда'}</button>{photoPreview ? <img src={photoPreview} alt="Предпросмотр блюда" /> : editing?.photo && !removePhoto ? <img src={pocketbase.getFileUrl(editing, editing.photo, { thumb: '640x360' })} alt="Фото блюда" /> : null}{(photoPreview || (editing?.photo && !removePhoto)) && <button className="recipe-photo-remove" type="button" onClick={() => { if (photoPreview) { setPhoto(null); if (photoInput.current) photoInput.current.value = '' } else setRemovePhoto(true) }}>Убрать фото</button>}</div>
      <div className="recipe-ingredient-add"><label className="field-label">Товар<select value={productId} onChange={(event) => setProductId(event.target.value)}><option value="">Выберите товар</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name} · {product.unit}</option>)}</select></label><label className="field-label">Количество<input type="number" min="0.01" step="any" value={ingredientQuantity} onChange={(event) => setIngredientQuantity(event.target.value)} /></label><button className="secondary-button" type="button" disabled={!productId} onClick={addIngredient}><Plus size={15} />Добавить продукт</button></div>
      {products.length === 0 && <p className="recipes-hint">Сначала добавьте товары в разделе «Покупки», затем включите их в рецепт.</p>}
      {ingredients.length > 0 && <div className="recipe-ingredient-list"><strong>Состав рецепта</strong>{ingredients.map((ingredient, index) => <div className="recipe-ingredient-row" key={`${ingredient.product}-${index}`}><RecipeIngredientThumbnail product={productForIngredient(ingredient.product)} /><span>{ingredient.name}</span><b>{ingredient.quantity} {ingredient.unit}</b><button className="icon-button" type="button" aria-label={`Убрать ${ingredient.name}`} onClick={() => setIngredients((current) => current.filter((_, rowIndex) => rowIndex !== index))}><X size={15} /></button></div>)}</div>}
      <div className="recipe-form-actions"><button className="primary-button" disabled={saving || products.length === 0}><Check size={15} />{saving ? 'Сохраняем…' : editing ? 'Сохранить рецепт' : 'Создать рецепт'}</button></div>
    </form>

    <section className="panel recipes-list"><div className="panel-heading"><div><h2><BookOpen size={16} />Мои рецепты</h2><p>{recipes.length} рецептов</p></div></div>
      {loading ? <div className="household-loading"><LoaderCircle size={20} className="spin" />Загружаем рецепты…</div> : recipes.length === 0 ? <div className="empty-list"><span className="empty-list-icon"><ChefHat size={17} /></span><strong>Рецептов пока нет</strong><span>Добавьте название и выберите продукты, которые входят в блюдо.</span></div> : <div className="recipes-grid">{recipes.map((recipe) => <article className="recipe-card" key={recipe.id}>{recipe.photo && <img className="recipe-dish-photo" src={pocketbase.getFileUrl(recipe, recipe.photo, { thumb: '640x360' })} alt={recipe.name} />}<div className="recipe-card-heading"><div><h3>{recipe.name}</h3><small>{recipe.servings} порц.</small></div><div className="recipe-actions"><button className="icon-button" type="button" aria-label={`Изменить рецепт ${recipe.name}`} onClick={() => editRecipe(recipe)}><Pencil size={15} /></button><button className="icon-button shopping-delete" type="button" aria-label={`Удалить рецепт ${recipe.name}`} onClick={() => void deleteRecipe(recipe)}><Trash2 size={15} /></button></div></div>{recipe.description && <p className="recipe-description-text">{recipe.description}</p>}<div className="recipe-card-ingredients"><strong>Ингредиенты</strong>{(Array.isArray(recipe.ingredients) ? recipe.ingredients : []).map((ingredient, index) => <div key={`${ingredient.product}-${index}`}><RecipeIngredientThumbnail product={productForIngredient(ingredient.product)} /><span>{ingredient.name}</span><b>{ingredient.quantity} {ingredient.unit}</b></div>)}</div></article>)}</div>}
    </section>
  </div>
}

function describeError(reason: unknown, fallback: string) {
  if (reason && typeof reason === 'object' && 'response' in reason) {
    const response = reason.response as { message?: string; data?: Record<string, { message?: string }> }
    const fieldError = Object.values(response.data ?? {}).find((item) => item?.message)?.message
    return fieldError ?? response.message ?? fallback
  }
  return reason instanceof Error ? reason.message : fallback
}

function RecipeIngredientThumbnail({ product }: { product?: ShoppingProduct }) {
  const [useOriginal, setUseOriginal] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => { setUseOriginal(false); setFailed(false) }, [product?.photo])
  if (!product?.photo || failed) return <span className="recipe-ingredient-image"><ShoppingBasket size={15} /></span>
  const src = pocketbase.getFileUrl(product, product.photo, useOriginal ? {} : { thumb: '240x240' })
  return <span className="recipe-ingredient-image"><img src={src} alt="" onError={() => { if (useOriginal) setFailed(true); else setUseOriginal(true) }} /></span>
}
