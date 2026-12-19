import { useEffect, useRef, useState, type TouchEvent as ReactTouchEvent } from 'react'
import { Link, NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import {
  ArrowDownLeft, ArrowRight, ArrowUpRight, Banknote, Bell, ChevronDown, ChevronLeft,
  CreditCard, FileChartColumnIncreasing, Home, LayoutGrid, LogOut,
  ArrowRightLeft, Menu, MoreHorizontal, Plus, RefreshCw, Search, Settings, ShoppingBasket, SlidersHorizontal,
  Tags, Wallet, X, UsersRound, ChefHat,
} from 'lucide-react'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts'
import { AuthProvider, useAuth } from './auth/AuthContext'
import { ForgotPasswordPage, GuestOnly, LoginPage, RegisterPage, RequireAuth } from './auth/AuthPages'
import ProfileSettings from './auth/ProfileSettings'
import { pocketbase } from './lib/pocketbase'
import { ThemeProvider } from './theme/ThemeContext'
import ThemeSettings from './theme/ThemeSettings'
import { householdMemberAvatarUrl, HouseholdProvider, useHousehold } from './household/HouseholdContext'
import { AcceptInvitationPage, HouseholdPage } from './household/HouseholdPage'
import { TransactionPage } from './transactions/TransactionPage'
import { ShoppingPage } from './shopping/ShoppingPage'
import { RecipesPage } from './shopping/RecipesPage'
import { ProductCategoriesPage } from './shopping/ProductCategoriesPage'
import { CurrencyProvider, useDisplayCurrency, type SupportedCurrency } from './currency/CurrencyContext'
import { WalletsPage } from './transactions/WalletsPage'
import { excludeCurrencyExchanges, isCurrencyExchangeTransaction, pickDistinctCategoryColor } from './transactions/transactionUtils'
import { MonthWheelPicker } from './components/MonthWheelPicker'
import { CustomSelect } from './components/CustomSelect'
import { CurrencyFlag } from './components/CurrencyFlag'
import { QuickTransactionModal } from './components/QuickTransactionModal'
import { GlobalSearchModal } from './components/GlobalSearchModal'
import type { RecordModel } from 'pocketbase'

type FamilyNotification = RecordModel & { household: string; actor_name?: string; event_type: 'expense' | 'income' | 'purchase' | 'other'; title: string; body?: string; link?: string; read_by?: string[] }

const navigation = [
  { label: 'Обзор', path: '/', icon: Home },
  { label: 'Операции', path: '/transactions', icon: LayoutGrid },
  { label: 'Кошельки', path: '/wallets', icon: Wallet },
  { label: 'Покупки', path: '/shopping', icon: ShoppingBasket },
  { label: 'Рецепты', path: '/recipes', icon: ChefHat },
  { label: 'Категории', path: '/categories', icon: Tags },
  { label: 'Бюджеты', path: '/budgets', icon: SlidersHorizontal },
  { label: 'Отчёты', path: '/reports', icon: FileChartColumnIncreasing },
  { label: 'Семья', path: '/family', icon: UsersRound },
  { label: 'Настройки', path: '/settings', icon: Settings },
]

const sampleTransactions = [
  { title: 'Продукты', meta: 'Сегодня, 13:17 · Яна', amount: '−1 250 000 ₫', category: 'Продукты', icon: '🛒', tone: 'orange', type: 'expense' },
  { title: 'Кафе и рестораны', meta: 'Сегодня, 12:05 · Руслан', amount: '−480 000 ₫', category: 'Кафе', icon: '☕', tone: 'amber', type: 'expense' },
  { title: 'Транспорт', meta: 'Сегодня, 09:30 · Руслан', amount: '−800 000 ₫', category: 'Транспорт', icon: '🚙', tone: 'blue', type: 'expense' },
  { title: 'Зарплата', meta: '15 дек · Руслан', amount: '+40 000 000 ₫', category: 'Доход', icon: '↗', tone: 'green', type: 'income' },
]

const spendData = [
  { name: '1 дек', value: 2.2 }, { name: '4 дек', value: 2.7 }, { name: '7 дек', value: 2.4 },
  { name: '10 дек', value: 3.1 }, { name: '13 дек', value: 2.6 }, { name: '16 дек', value: 3.4 },
  { name: '19 дек', value: 2.9 }, { name: '22 дек', value: 3.7 }, { name: '25 дек', value: 3.3 }, { name: '29 дек', value: 4.1 },
]

const categoryData = [
  { name: 'Продукты', value: 36, color: '#20a36b' },
  { name: 'Кафе', value: 18, color: '#f4a340' },
  { name: 'Транспорт', value: 11, color: '#7b9df4' },
  { name: 'Жильё', value: 10, color: '#53b8c7' },
  { name: 'Прочее', value: 25, color: '#a68cf2' },
]

function isCashWallet(name: string): boolean {
  const lower = name.toLocaleLowerCase('ru-RU')
  return lower.includes('нал') || lower.includes('cash') || lower.includes('кошел')
}

function timeOfDayGreeting(date = new Date()): string {
  const hour = date.getHours()
  if (hour >= 5 && hour < 12) return 'Доброе утро'
  if (hour >= 12 && hour < 17) return 'Добрый день'
  if (hour >= 17 && hour < 23) return 'Добрый вечер'
  return 'Доброй ночи'
}

const demo = false

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
          <Route path="/register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
          <Route path="/forgot-password" element={<GuestOnly><ForgotPasswordPage /></GuestOnly>} />
          <Route path="/accept-invite" element={<RequireAuth><HouseholdProvider><AcceptInvitationPage /></HouseholdProvider></RequireAuth>} />
          <Route path="/*" element={<RequireAuth><HouseholdProvider><CurrencyProvider><DashboardShell /></CurrencyProvider></HouseholdProvider></RequireAuth>} />
        </Routes>
      </AuthProvider>
    </ThemeProvider>
  )
}

function DashboardShell() {
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const sidebarTouchStart = useRef<{ x: number; y: number } | null>(null)
  const [noticeOpen, setNoticeOpen] = useState(false)
  const [ratesOpen, setRatesOpen] = useState(false)
  const { record, logout } = useAuth()
  const { household, members } = useHousehold()
  const { currency, setCurrency, rates, ratesDate, refreshRates, ratesLoading, rateError } = useDisplayCurrency()
  const displayName = record?.display_name || record?.email || 'Пользователь'
  const initial = displayName.trim().charAt(0).toLocaleUpperCase('ru-RU')
  const avatarUrl = record?.avatar ? pocketbase.files.getURL(record, record.avatar, { thumb: '96x96' }) : ''
  const currentMembership = members.find((member) => member.user === record?.id)
  const otherMember = members.find((member) => member.user !== record?.id)
  const otherMemberAvatar = otherMember ? householdMemberAvatarUrl(otherMember, '64x64') : ''
  const accountRole = currentMembership?.role === 'owner' ? 'Владелец семьи' : household ? 'Участник семьи' : 'Аккаунт PocketBase'
  function startSidebarTouch(event: ReactTouchEvent<HTMLElement>) {
    const touch = event.touches[0]
    sidebarTouchStart.current = event.touches.length === 1 && touch ? { x: touch.clientX, y: touch.clientY } : null
  }
  useEffect(() => {
    const endSidebarTouch = (event: globalThis.TouchEvent) => {
      const start = sidebarTouchStart.current
      const touch = event.changedTouches[0]
      sidebarTouchStart.current = null
      if (!start || !touch) return
      const deltaX = touch.clientX - start.x
      const deltaY = touch.clientY - start.y
      if (deltaX < -50 && Math.abs(deltaX) > Math.abs(deltaY)) setMenuOpen(false)
    }
    const cancelSidebarTouch = () => { sidebarTouchStart.current = null }
    window.addEventListener('touchend', endSidebarTouch, { capture: true, passive: true })
    window.addEventListener('touchcancel', cancelSidebarTouch, { capture: true, passive: true })
    return () => {
      window.removeEventListener('touchend', endSidebarTouch, true)
      window.removeEventListener('touchcancel', cancelSidebarTouch, true)
    }
  }, [])
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLocaleLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
  const [notifications, setNotifications] = useState<FamilyNotification[]>([])
  const [notificationsLoading, setNotificationsLoading] = useState(false)
  const [notificationsError, setNotificationsError] = useState('')
  const [transactionCount, setTransactionCount] = useState<number | null>(null)
  const [transactionCountError, setTransactionCountError] = useState(false)

  useEffect(() => {
    if (!household?.id || !record?.id) { setNotifications([]); return }
    let active = true
    setNotificationsLoading(true)
    const refreshNotifications = async () => {
      try {
        const filter = pocketbase.filter('household = {:household}', { household: household.id })
        const result = await pocketbase.collection<FamilyNotification>('notifications').getList(1, 30, { filter, sort: '-created' })
        if (active) { setNotifications(result.items); setNotificationsError('') }
      } catch { if (active) setNotificationsError('Не удалось загрузить уведомления.') }
      finally { if (active) setNotificationsLoading(false) }
    }
    void refreshNotifications()
    let unsubscribe: (() => void) | undefined
    void pocketbase.collection<FamilyNotification>('notifications').subscribe('*', (event) => {
      if (event.record.household === household.id) void refreshNotifications()
    }).then((stop) => { if (active) unsubscribe = stop; else void stop() }).catch(() => {})
    return () => { active = false; if (unsubscribe) void unsubscribe() }
  }, [household?.id, record?.id])

  useEffect(() => {
    if (!household?.id) {
      setTransactionCount(null)
      setTransactionCountError(false)
      return
    }

    let active = true
    const filter = pocketbase.filter('household = {:household}', { household: household.id })
    const refreshTransactionCount = async () => {
      try {
        const result = await pocketbase.collection('transactions').getList(1, 1, { filter })
        if (active) {
          setTransactionCount(result.totalItems)
          setTransactionCountError(false)
        }
      } catch (reason) {
        if (active) {
          setTransactionCount(null)
          setTransactionCountError(true)
          console.warn('Transaction count could not be loaded.', reason)
        }
      }
    }

    setTransactionCount(null)
    setTransactionCountError(false)
    void refreshTransactionCount()
    let unsubscribe: (() => void) | undefined
    void pocketbase.collection('transactions').subscribe('*', (event) => {
      if (event.record.household === household.id) void refreshTransactionCount()
    }).then((stop) => { if (active) unsubscribe = stop; else void stop() }).catch((reason) => {
      if (active) console.warn('Transaction count updates could not be subscribed to.', reason)
    })

    return () => { active = false; if (unsubscribe) void unsubscribe() }
  }, [household?.id])

  const unreadNotifications = notifications.filter((notification) => !notification.read_by?.includes(record?.id || ''))
  async function openNotification(notification: FamilyNotification) {
    if (record && !notification.read_by?.includes(record.id)) {
      const readBy = [...new Set([...(notification.read_by || []), record.id])]
      try {
        const updated = await pocketbase.collection<FamilyNotification>('notifications').update(notification.id, { read_by: readBy })
        setNotifications((current) => current.map((item) => item.id === updated.id ? updated : item))
      } catch { /* Navigation should still work if marking as read fails. */ }
    }
    setNoticeOpen(false)
    navigate(notification.link || '/transactions')
  }

  return (
    <div className="app-shell" data-build="20261220-3">
      <aside
        className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}
        onTouchStart={startSidebarTouch}
        onTouchCancel={() => { sidebarTouchStart.current = null }}
      >
        <NavLink to="/" className="brand" onClick={() => setMenuOpen(false)}>
          <span className="brand-mark"><Home size={19} strokeWidth={2.4} /></span>
          <span>family<span className="brand-light">budget</span></span>
        </NavLink>
        <div className="household-switch">
          <Link to="/profile" className="family-avatars" aria-label="Открыть личный кабинет" onClick={() => setMenuOpen(false)}><i className={avatarUrl ? 'has-avatar' : ''}>{avatarUrl ? <img src={avatarUrl} alt="" /> : (displayName || 'Я').charAt(0)}</i>{otherMember && <i className={otherMemberAvatar ? 'has-avatar' : ''}>{otherMemberAvatar ? <img src={otherMemberAvatar} alt="" /> : (otherMember.display_name || 'У').charAt(0)}</i>}</Link>
          <NavLink to="/family" className="household-text" onClick={() => setMenuOpen(false)}><strong>{household?.name || 'Создать семью'}</strong><small>{household ? 'Общий бюджет' : 'Настроить'}</small></NavLink>
          <NavLink to="/family" aria-label="Открыть семью" onClick={() => setMenuOpen(false)}><ChevronDown size={16} /></NavLink>
        </div>
        <div className="nav-caption">МЕНЮ</div>
        <nav className="side-nav" aria-label="Основная навигация">
          {navigation.map(({ label, path, icon: Icon }) => (
            <NavLink key={path} to={path} end={path === '/'} onClick={() => setMenuOpen(false)} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <Icon size={19} strokeWidth={1.9} /><span>{label}</span>
              {label === 'Операции' && household && <span className="nav-count" title={transactionCountError ? 'Не удалось загрузить количество операций' : `${transactionCount ?? '…'} операций`} aria-label={transactionCountError ? 'Не удалось загрузить количество операций' : `Количество операций: ${transactionCount ?? 'загружается'}`}>{transactionCountError ? '!' : transactionCount ?? '…'}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-spacer" />
        <div className="profile-row">
          <Link to="/profile" className="profile-avatar" aria-label="Открыть личный кабинет">{avatarUrl ? <img src={avatarUrl} alt="" /> : initial}</Link>
          <span className="profile-name"><strong>{displayName}</strong><small>{accountRole}</small></span>
          <button className="icon-button quiet" aria-label="Выйти" type="button" onClick={logout}><LogOut size={17} /></button>
        </div>
      </aside>

      {menuOpen && <button className="sidebar-scrim" aria-label="Закрыть меню" onClick={() => setMenuOpen(false)} />}
      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu" aria-label="Открыть меню" onClick={() => setMenuOpen(true)}><Menu size={21} /></button>
            <span className="breadcrumb-muted">Семья</span><ChevronLeft className="breadcrumb-chevron" size={14} /><strong>Финансы</strong>
          </div>
          <div className="topbar-actions">
            <div className="rates-control"><div className="display-currency-control" title={rateError || `Курсы на ${ratesDate || 'загрузка'}`}><span>Валюта</span><CustomSelect className="compact currency-select" ariaLabel="Валюта отображения" value={currency} onChange={(value) => setCurrency(value as SupportedCurrency)} options={[{ value: 'USD', label: 'USD $', icon: <CurrencyFlag code="USD" /> }, { value: 'EUR', label: 'EUR €', icon: <CurrencyFlag code="EUR" /> }, { value: 'VND', label: 'VND ₫', icon: <CurrencyFlag code="VND" /> }, { value: 'RUB', label: 'RUB ₽', icon: <CurrencyFlag code="RUB" /> }]} /><button type="button" onClick={() => void refreshRates()} aria-label="Обновить курсы" title={rateError || `Обновить курсы${ratesDate ? ` · дата: ${ratesDate}` : ''}`} disabled={ratesLoading}><RefreshCw size={14} className={ratesLoading ? 'spin' : ''} /></button><button type="button" onClick={() => setRatesOpen((value) => !value)} aria-label="Показать актуальные курсы" title="Показать курсы валют"><ArrowRightLeft size={14} /></button></div>{ratesOpen && <div className="rates-popover"><strong>Справочные курсы</strong><small>{ratesDate ? `Данные на ${ratesDate}` : 'Загружаем курсы…'}</small>{(['EUR', 'VND', 'RUB'] as const).map((code) => <div key={code}><span>1 USD =</span><b>{rates[code] ? `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: code === 'VND' ? 0 : 4 }).format(rates[code])} ${code}` : 'нет данных'}</b></div>)}<small>Официальные справочные значения, обновляются по мере публикации источниками.</small></div>}</div>
            <button className="search-button" type="button" onClick={() => setSearchOpen(true)} aria-label="Поиск"><Search size={17} /><span>Поиск</span></button>
            <div className="notification-center"><button className="icon-button notification-button" aria-label="Уведомления" type="button" onClick={() => setNoticeOpen((open) => !open)}><Bell size={19} />{unreadNotifications.length > 0 && <i />}</button>{noticeOpen && <section className="notification-popover"><div className="notification-popover-heading"><div><strong>Уведомления семьи</strong><small>{unreadNotifications.length ? `${unreadNotifications.length} непрочитанных` : 'Все прочитаны'}</small></div><button className="icon-button" type="button" aria-label="Закрыть уведомления" onClick={() => setNoticeOpen(false)}><X size={15} /></button></div>{notificationsError ? <p className="notification-empty">{notificationsError}</p> : notificationsLoading ? <p className="notification-empty">Загружаем…</p> : notifications.length === 0 ? <p className="notification-empty">Здесь появятся расходы, доходы и покупки участников.</p> : <div className="notification-list">{notifications.map((notification) => <button className={`notification-item ${!notification.read_by?.includes(record?.id || '') ? 'unread' : ''}`} key={notification.id} type="button" onClick={() => void openNotification(notification)}><span className={`notification-item-icon ${notification.event_type}`}>{notification.event_type === 'income' ? '↗' : notification.event_type === 'expense' ? '−' : '•'}</span><span className="notification-item-copy"><strong>{notification.title}</strong><small>{notification.actor_name ? `${notification.actor_name} · ` : ''}{notification.body}</small><time>{new Date(notification.created).toLocaleString('ru-RU')}</time></span></button>)}</div>}</section>}</div>
            <Link to="/profile" className="top-avatar" aria-label="Открыть личный кабинет">{avatarUrl ? <img src={avatarUrl} alt="" /> : initial}</Link>
          </div>
        </header>
        <div className="page-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/family" element={<HouseholdPage />} />
            <Route path="/transactions" element={<TransactionPage />} />
            <Route path="/shopping" element={<ShoppingPage />} />
            <Route path="/recipes" element={<RecipesPage />} />
            <Route path="/categories" element={<ProductCategoriesPage />} />
            <Route path="/wallets" element={<WalletsPage />} />
            <Route path="/profile" element={<AccountPage />} />
            {navigation.filter(({ path }) => path !== '/shopping' && path !== '/recipes' && path !== '/categories' && path !== '/transactions' && path !== '/family' && path !== '/wallets' && path !== '/settings').map(({ label, path, icon: Icon }) => <Route key={path} path={path} element={<SectionPage title={label} icon={<Icon size={22} />} />} />)}
            <Route path="/settings" element={<SettingsPage />} />
          </Routes>
        </div>
        <nav className="mobile-nav" aria-label="Мобильная навигация">
          {navigation.slice(0, 4).map(({ label, path, icon: Icon }) => (
            <NavLink key={path} to={path} end={path === '/'} className={({ isActive }) => `mobile-nav-item ${isActive ? 'active' : ''}`}>
              <Icon size={19} /><span>{label === 'Операции' ? 'Операции' : label}</span>
            </NavLink>
          ))}
          <NavLink to="/settings" className={({ isActive }) => `mobile-nav-item ${isActive ? 'active' : ''}`}><Settings size={19} /><span>Настройки</span></NavLink>
        </nav>
      </main>
      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  )
}

function SettingsPage() {
  const navigate = useNavigate()
  return (
    <div className="section-page">
      <div className="page-heading"><div><div className="eyebrow">ПЕРСОНАЛИЗАЦИЯ</div><h1>Настройки</h1><p>Настройте внешний вид Family Budget под себя.</p></div></div>
      <ProfileSettings />
      <ThemeSettings />
      <button className="secondary-button settings-back" type="button" onClick={() => navigate('/')}><ArrowRight size={16} />Вернуться к обзору</button>
    </div>
  )
}

function AccountPage() {
  const navigate = useNavigate()
  return (
    <div className="section-page account-page">
      <div className="page-heading"><div><div className="eyebrow">ВАШ ПРОФИЛЬ</div><h1>Личный кабинет</h1><p>Имя, почта и фото профиля.</p></div></div>
      <ProfileSettings />
      <button className="secondary-button settings-back" type="button" onClick={() => navigate('/')}><ArrowRight size={16} />Вернуться к обзору</button>
    </div>
  )
}

function Dashboard() {
  const { record } = useAuth()
  const { household } = useHousehold()
  const householdId = household?.id
  const { currency, format, convert } = useDisplayCurrency()
  const [dashboardWallets, setDashboardWallets] = useState<Array<{ id: string; name: string; currency: string; opening_balance: number; is_active: boolean }>>([])
  const [dashboardTransactions, setDashboardTransactions] = useState<Array<{ id: string; title: string; amount: number; currency: string; type: string; occurred_at: string; wallet?: string; category?: string; affects_balance?: boolean }>>([])
  const [dashboardCategories, setDashboardCategories] = useState<Array<{ id: string; name: string; color?: string; operation_type: string }>>([])
  const [chartPeriod, setChartPeriod] = useState<'day' | 'week' | 'month' | 'year'>('week')
  const [chartType, setChartType] = useState<'area' | 'bar' | 'line' | 'pie'>('bar')
  const [categoryChartType, setCategoryChartType] = useState<'pie' | 'bar'>('pie')
  const [categoryChartMenuOpen, setCategoryChartMenuOpen] = useState(false)
  const [selectedMonth, setSelectedMonth] = useState(() => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}` })
  const [dashboardError, setDashboardError] = useState('')
  const [quickTransactionOpen, setQuickTransactionOpen] = useState(false)
  const displayName = record?.display_name?.trim() || record?.email || 'Пользователь'
  const greetingName = displayName.includes('@') ? displayName.split('@')[0] : displayName
  const today = new Intl.DateTimeFormat('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date())

  async function refreshDashboard() {
    if (!householdId) { setDashboardWallets([]); setDashboardTransactions([]); setDashboardCategories([]); return }
    const filter = pocketbase.filter('household = {:household}', { household: householdId })
    try {
      const [wallets, transactions, categories] = await Promise.all([
      pocketbase.collection('wallets').getFullList(),
      pocketbase.collection('transactions').getFullList({ filter, sort: '-occurred_at' }),
      pocketbase.collection('categories').getFullList({ filter, sort: 'sort_order,name' }),
      ])
      setDashboardWallets(wallets as unknown as typeof dashboardWallets)
      setDashboardTransactions(transactions as unknown as typeof dashboardTransactions)
      setDashboardCategories(categories as unknown as typeof dashboardCategories)
      setDashboardError('')
    } catch {
      setDashboardError('Не удалось загрузить сводку. Проверьте соединение и обновите страницу.')
    }
  }

  useEffect(() => {
    if (!householdId) { setDashboardWallets([]); setDashboardTransactions([]); setDashboardCategories([]); return }
    let active = true
    const refresh = async () => {
      if (!active) return
      await refreshDashboard()
    }
    void refresh()
    return () => { active = false }
  }, [householdId])

  useEffect(() => {
    if (!categoryChartMenuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setCategoryChartMenuOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [categoryChartMenuOpen])

  const [selectedYearNumber, selectedMonthNumber] = selectedMonth.split('-').map(Number)
  const selectedMonthDate = new Date(selectedYearNumber, selectedMonthNumber - 1, 1)
  const selectedMonthLabel = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' }).format(selectedMonthDate)
  const summaryTransactions = excludeCurrencyExchanges(dashboardTransactions, dashboardCategories)
  const monthTransactions = summaryTransactions.filter((item) => {
    const date = new Date(item.occurred_at)
    return date.getMonth() === selectedMonthNumber - 1 && date.getFullYear() === selectedYearNumber
  })
  const previousMonthDate = new Date(selectedYearNumber, selectedMonthNumber - 2, 1)
  const previousMonthTransactions = summaryTransactions.filter((item) => {
    const date = new Date(item.occurred_at)
    return date.getMonth() === previousMonthDate.getMonth() && date.getFullYear() === previousMonthDate.getFullYear()
  })
  const monthAmount = (types: string[]) => monthTransactions.reduce((total, item) => {
    if (!types.includes(item.type)) return total
    return total + (convert(item.amount, item.currency, currency) ?? 0)
  }, 0)
  const incomeTotal = monthAmount(['income', 'refund'])
  const expenseTotal = monthAmount(['expense'])
  const previousAmount = (rows: typeof dashboardTransactions, types: string[]) => rows.reduce((total, item) => types.includes(item.type) ? total + (convert(item.amount, item.currency, currency) ?? 0) : total, 0)
  const previousIncomeTotal = previousAmount(previousMonthTransactions, ['income', 'refund'])
  const previousExpenseTotal = previousAmount(previousMonthTransactions, ['expense'])
  const percentChange = (current: number, previous: number) => previous > 0 ? ((current - previous) / previous) * 100 : null
  const incomeChange = percentChange(incomeTotal, previousIncomeTotal)
  const expenseChange = percentChange(expenseTotal, previousExpenseTotal)
  const comparisonLabel = (change: number | null) => change === null ? 'Нет сравнения' : `${change > 0 ? '↑' : change < 0 ? '↓' : '•'} ${Math.abs(change).toFixed(1).replace('.', ',')}%`
  const comparisonTone = (change: number | null, lowerIsBetter = false) => change === null || change === 0 ? '' : (lowerIsBetter ? change < 0 : change > 0) ? 'positive' : 'negative'
  const comparisonTitle = (change: number | null) => change === null ? 'За предыдущий месяц нет операций для сравнения' : `Изменение к предыдущему месяцу: ${change > 0 ? '+' : ''}${change.toFixed(1)}%`
  const metricMax = Math.max(incomeTotal, expenseTotal)
  const netTotal = incomeTotal - expenseTotal
  const range = (() => {
    const today = new Date()
    const isCurrentSelectedMonth = today.getFullYear() === selectedYearNumber && today.getMonth() === selectedMonthNumber - 1
    const start = new Date((chartPeriod === 'day' || chartPeriod === 'week') && isCurrentSelectedMonth ? today : selectedMonthDate)
    start.setHours(0, 0, 0, 0)
    let count = 0
    if (chartPeriod === 'day') count = 6
    else if (chartPeriod === 'week') { start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); count = 7 }
    else if (chartPeriod === 'month') count = new Date(selectedYearNumber, selectedMonthNumber, 0).getDate()
    else { start.setMonth(0, 1); count = 12 }
    const buckets = Array.from({ length: count }, (_, index) => {
      const from = new Date(start)
      if (chartPeriod === 'day') from.setHours(index * 4)
      else if (chartPeriod === 'week' || chartPeriod === 'month') from.setDate(start.getDate() + index)
      else from.setMonth(index)
      const to = new Date(from)
      if (chartPeriod === 'day') to.setHours(to.getHours() + 4)
      else if (chartPeriod === 'week' || chartPeriod === 'month') to.setDate(to.getDate() + 1)
      else to.setMonth(to.getMonth() + 1)
      const label = chartPeriod === 'day' ? `${String(from.getHours()).padStart(2, '0')}:00` : chartPeriod === 'year' ? new Intl.DateTimeFormat('ru-RU', { month: 'short' }).format(from) : chartPeriod === 'week' ? new Intl.DateTimeFormat('ru-RU', { weekday: 'short' }).format(from) : String(from.getDate())
      return { from, to, name: label, value: 0 }
    })
    for (const tx of summaryTransactions) {
      if (tx.type !== 'expense') continue
      const date = new Date(tx.occurred_at)
      const bucket = buckets.find((item) => date >= item.from && date < item.to)
      if (bucket) bucket.value += convert(tx.amount, tx.currency, currency) ?? 0
    }
    return buckets
  })()
  const selectedFrom = range[0]?.from
  const selectedTo = range.at(-1)?.to
  const usedCategoryColors = new Set<string>()
  const categoryTotals = dashboardCategories.filter((category) => category.operation_type === 'expense').map((category, index) => {
    const name = category.name
    const fixedColor = name.toLocaleLowerCase('ru-RU').includes('квартплат')
      ? '#eab308'
      : name.toLocaleLowerCase('ru-RU').includes('продукт')
        ? '#00c709'
        : name.toLocaleLowerCase('ru-RU').includes('дом') && name.toLocaleLowerCase('ru-RU').includes('быт')
          ? '#0088ff'
          : pickDistinctCategoryColor(category.color, usedCategoryColors, index)
    usedCategoryColors.add(fixedColor.toLowerCase())
    return {
      name,
      value: summaryTransactions.filter((tx) => { const date = new Date(tx.occurred_at); return tx.type === 'expense' && tx.category === category.id && (!selectedFrom || date >= selectedFrom) && (!selectedTo || date < selectedTo) }).reduce((sum, tx) => sum + (convert(tx.amount, tx.currency, currency) ?? 0), 0),
      color: fixedColor,
    }
  }).filter((category) => category.value > 0).sort((a, b) => b.value - a.value)
  const periodTotal = range.reduce((sum, item) => sum + item.value, 0)
  const chartPieData = demo ? categoryData : categoryTotals
  const chartData = demo ? spendData : range
  const totalBalance = dashboardWallets.filter((item) => item.is_active).reduce((total, wallet) => {
    const balance = dashboardTransactions.filter((item) => item.wallet === wallet.id).reduce((sum, item) => {
      const amount = convert(item.amount, item.currency, wallet.currency as 'USD' | 'EUR' | 'VND' | 'RUB') ?? 0
      return sum + ((item.type === 'income' && item.affects_balance !== false) || item.type === 'refund' ? amount : item.type === 'expense' && item.affects_balance !== false ? -amount : 0)
    }, Number(wallet.opening_balance || 0))
    return total + (convert(balance, wallet.currency as 'USD' | 'EUR' | 'VND' | 'RUB', currency) ?? 0)
  }, 0)

  const chartPeriodLabel = chartPeriod === 'day'
    ? 'За день'
    : chartPeriod === 'week'
      ? 'За неделю'
      : chartPeriod === 'year'
        ? `За ${selectedYearNumber} год`
        : `За ${selectedMonthLabel}`

  return (
    <>
      <div className="page-heading">
        <div><div className="eyebrow">{today.charAt(0).toLocaleUpperCase('ru-RU') + today.slice(1)}</div><h1>{timeOfDayGreeting()}, {greetingName} <span className="wave">✦</span></h1></div>
        <div className="heading-actions"><MonthWheelPicker value={selectedMonth} onChange={setSelectedMonth} /><button className="primary-button" type="button" onClick={() => setQuickTransactionOpen(true)}><Plus size={18} />Добавить операцию</button></div>
      </div>
      {dashboardError && <div className="form-message error-message" role="alert">{dashboardError}</div>}
      <section className="summary-grid" aria-label="Сводка за месяц">
        <NavLink to="/wallets" className="summary-card balance-card balance-card-link" aria-label="Открыть список счетов">
          <div className="card-label">Общий баланс <span className="info-dot">i</span></div>
          <div className="balance-amount">{demo ? '16 160 000' : new Intl.NumberFormat('ru-RU', { maximumFractionDigits: currency === 'VND' ? 0 : 2 }).format(totalBalance)} <span>{demo ? '₫' : currency}</span></div>
          <div className="balance-caption">Текущие остатки по активным счетам</div>
          <div className="balance-bottom"><span><i className="mini-dot green" />{demo ? '2 кошелька' : `${dashboardWallets.filter((item) => item.is_active).length} счетов`}</span><span>{demo ? 'Обновлено только что' : 'По операциям'}</span></div>
          <div className="balance-art art-one" /><div className="balance-art art-two" />
        </NavLink>
        <NavLink to="/transactions?type=expense" className="summary-card metric-card metric-card-link" aria-label="Открыть расходные операции">
          <div className="metric-top"><span className="metric-icon expense-icon"><ArrowUpRight size={17} /></span><span className={`metric-change ${comparisonTone(expenseChange, true)}`} title={comparisonTitle(expenseChange)}>{comparisonLabel(expenseChange)}</span></div>
          <div className="card-label">Расходы <span className="period-label">за месяц</span></div>
          <div className="metric-amount expense-text">{demo ? '23 840 000' : new Intl.NumberFormat('ru-RU', { maximumFractionDigits: currency === 'VND' ? 0 : 2 }).format(expenseTotal)} <span>{demo ? '₫' : currency}</span></div>
          <div className="metric-foot"><span className="metric-bar expense-bar"><i style={{ width: demo ? '52%' : `${metricMax ? Math.round(expenseTotal / metricMax * 100) : 0}%` }} /></span><span>{demo ? '28 операций' : `${monthTransactions.filter((item) => item.type === 'expense').length} операций`}</span></div>
        </NavLink>
        <NavLink to="/transactions?type=income" className="summary-card metric-card metric-card-link" aria-label="Открыть доходные операции">
          <div className="metric-top"><span className="metric-icon income-icon"><ArrowDownLeft size={17} /></span><span className={`metric-change ${comparisonTone(incomeChange)}`} title={comparisonTitle(incomeChange)}>{comparisonLabel(incomeChange)}</span></div>
          <div className="card-label">Доходы <span className="period-label">за месяц</span></div>
          <div className="metric-amount income-text">{demo ? '40 000 000' : new Intl.NumberFormat('ru-RU', { maximumFractionDigits: currency === 'VND' ? 0 : 2 }).format(incomeTotal)} <span>{demo ? '₫' : currency}</span></div>
          <div className="metric-foot"><span className="metric-bar"><i style={{ width: demo ? '72%' : `${metricMax ? Math.round(incomeTotal / metricMax * 100) : 0}%` }} /></span><span>{demo ? '4 операции' : `${monthTransactions.filter((item) => item.type === 'income' || item.type === 'refund').length} операций`}</span></div>
        </NavLink>
        <article className="summary-card metric-card net-card">
          <div className="metric-top"><span className="metric-icon net-icon"><Wallet size={17} /></span><span className={`metric-change ${netTotal < 0 ? 'negative' : 'positive'}`}>{netTotal < 0 ? 'В минусе' : 'В плюсе'}</span></div>
          <div className="card-label">Итог за месяц</div>
          <div className="metric-amount">{demo ? '+16 160 000' : new Intl.NumberFormat('ru-RU', { maximumFractionDigits: currency === 'VND' ? 0 : 2 }).format(netTotal)} <span>{demo ? '₫' : currency}</span></div>
          <div className="metric-foot"><span className="muted-foot">Доходы минус расходы</span></div>
        </article>
      </section>

      <section className="dashboard-grid">
        <article className="panel chart-panel">
          <div className="panel-heading"><div><h2>Динамика расходов</h2><p>Всего: {format(periodTotal, currency)} · {summaryTransactions.filter((tx) => tx.type === 'expense').length} операций</p></div><div className="chart-controls"><CustomSelect className="compact" ariaLabel="Период графика расходов" value={chartPeriod} onChange={(value) => setChartPeriod(value as typeof chartPeriod)} options={[{ value: 'day', label: 'День' }, { value: 'week', label: 'Неделя' }, { value: 'month', label: 'Месяц' }, { value: 'year', label: 'Год' }]} /><CustomSelect className="compact" ariaLabel="Вид графика расходов" value={chartType} onChange={(value) => setChartType(value as typeof chartType)} options={[{ value: 'area', label: 'Область' }, { value: 'line', label: 'Линия' }, { value: 'bar', label: 'Столбцы' }, { value: 'pie', label: 'Круговая' }]} /></div></div>
          {chartType === 'pie'
            ? (chartPieData.length === 0 ? <ChartEmpty /> : <CategoryDonut items={chartPieData} currency={currency} format={format} isDemo={demo} />)
            : <div className="chart-wrap"><div className="chart-total"><strong>{demo ? "23 840 000 ₫" : format(periodTotal, currency)}</strong></div><SpendChart type={chartType} data={chartData} pieData={chartPieData} currency={currency} isDemo={demo} /></div>}
        </article>
        <article className="panel category-panel">
          <div className="panel-heading"><div><h2>Расходы по категориям</h2><p>{chartPeriodLabel}</p></div><button className="icon-button subtle" type="button" aria-label="Выбрать тип диаграммы расходов" onClick={() => setCategoryChartMenuOpen(true)}><MoreHorizontal size={20} /></button></div>
          {chartPieData.length === 0
            ? <ChartEmpty />
            : categoryChartType === 'pie'
              ? <CategoryDonut items={chartPieData} currency={currency} format={format} isDemo={demo} />
              : <CategoryBars items={chartPieData} currency={currency} format={format} isDemo={demo} />}
        </article>
      </section>

      {categoryChartMenuOpen && <>
        <button type="button" className="category-chart-backdrop" aria-label="Закрыть выбор диаграммы" onClick={() => setCategoryChartMenuOpen(false)} />
        <div className="category-chart-popover" role="dialog" aria-label="Тип диаграммы расходов">
          <div className="category-chart-popover-heading"><strong>Тип диаграммы</strong><button type="button" className="icon-button" aria-label="Закрыть" onClick={() => setCategoryChartMenuOpen(false)}>×</button></div>
          <button type="button" className={categoryChartType === 'pie' ? 'active' : ''} onClick={() => { setCategoryChartType('pie'); setCategoryChartMenuOpen(false) }}>Круговая</button>
          <button type="button" className={categoryChartType === 'bar' ? 'active' : ''} onClick={() => { setCategoryChartType('bar'); setCategoryChartMenuOpen(false) }}>Столбцы</button>
        </div>
      </>}

      <section className="lower-grid">
        <article className="panel transactions-panel">
          <div className="panel-heading"><div><h2>Последние операции</h2><p>Недавние движения по семейным кошелькам</p></div><NavLink to="/transactions" className="text-link">Все операции <ArrowRight size={15} /></NavLink></div>
          {demo ? <div className="transaction-list">{sampleTransactions.slice(0, 3).map((item) => <TransactionRow key={item.title} item={item} />)}</div> : dashboardTransactions.length === 0 ? <EmptyList title="Пока нет операций" text="Добавьте первую операцию — и она появится здесь." /> : <div className="transaction-list">{dashboardTransactions.slice(0, 4).map((item) => { const isIncome = item.type === 'income' || item.type === 'refund'; const walletName = dashboardWallets.find((w) => w.id === item.wallet)?.name || ''; const isCash = isCashWallet(walletName); return <article className="dashboard-transaction-row" key={item.id}><span className={`transaction-icon ${isIncome ? 'tone-green' : 'tone-orange'}`}>{isCash ? <Banknote size={17} /> : <CreditCard size={17} />}</span><span className="transaction-copy"><strong>{item.title}</strong><small>{new Date(item.occurred_at).toLocaleDateString('ru-RU')}</small></span><b className={`transaction-amount ${isIncome ? 'income-text' : 'expense-text'}`}>{isIncome ? '+' : '−'}{format(item.amount, item.currency, isCurrencyExchangeTransaction(item, dashboardCategories) ? item.currency as SupportedCurrency : undefined)}</b></article> })}</div>}
        </article>
        <article className="panel wallets-panel">
          <div className="panel-heading"><div><h2>Ваши кошельки</h2><p>Баланс по счетам</p></div><NavLink to="/wallets" className="text-link">Все <ArrowRight size={15} /></NavLink></div>
          {demo ? <div className="wallet-list"><div className="wallet-row"><span className="wallet-icon wallet-green"><Banknote size={18} /></span><span className="wallet-details"><strong>Наличные</strong><small className="wallet-currency-meta">Основной кошелёк · VND<CurrencyFlag code="VND" /></small></span><b>8 450 000 ₫</b></div><div className="wallet-row"><span className="wallet-icon wallet-blue"><CreditCard size={18} /></span><span className="wallet-details"><strong>Банковская карта</strong><small className="wallet-currency-meta">Общий счёт · VND<CurrencyFlag code="VND" /></small></span><b>7 710 000 ₫</b></div><button className="add-wallet" type="button"><Plus size={16} />Добавить кошелёк</button></div> : dashboardWallets.filter((item) => item.is_active).length === 0 ? <EmptyList title="Нет счетов" text="Добавьте счёт, чтобы видеть его остаток здесь." /> : <div className="wallet-list">{dashboardWallets.filter((item) => item.is_active).slice(0, 4).map((wallet) => { const isCash = isCashWallet(wallet.name); const balance = dashboardTransactions.filter((item) => item.wallet === wallet.id).reduce((sum, item) => { const value = convert(item.amount, item.currency, wallet.currency as 'USD' | 'EUR' | 'VND' | 'RUB') ?? 0; return sum + ((item.type === 'income' && item.affects_balance !== false) || item.type === 'refund' ? value : item.type === 'expense' && item.affects_balance !== false ? -value : 0) }, Number(wallet.opening_balance || 0)); return <div className="wallet-row" key={wallet.id}><span className={`wallet-icon ${isCash ? 'wallet-green' : 'wallet-blue'}`}>{isCash ? <Banknote size={18} /> : <CreditCard size={18} />}</span><span className="wallet-details"><strong>{wallet.name}</strong><small className="wallet-currency-meta">Счёт · {wallet.currency}<CurrencyFlag code={wallet.currency as SupportedCurrency} /></small></span><b>{format(balance, wallet.currency)}</b></div>})}<NavLink to="/wallets" className="add-wallet"><Plus size={16} />Управление счетами</NavLink></div>}
        </article>
      </section>
      {demo && <div className="demo-note"><span className="demo-badge">ДЕМО</span> Пример интерфейса. Эти цифры не сохранены в PocketBase.</div>}
      <QuickTransactionModal open={quickTransactionOpen} onClose={() => setQuickTransactionOpen(false)} onSaved={() => void refreshDashboard()} />
    </>
  )
}

function TransactionRow({ item }: { item: (typeof sampleTransactions)[number] }) {
  return <div className="transaction-row"><span className={`transaction-icon tone-${item.tone}`}>{item.icon}</span><span className="transaction-copy"><strong>{item.title}</strong><small>{item.meta}</small></span><span className={`transaction-amount ${item.type === 'income' ? 'income-text' : ''}`}>{item.amount}</span></div>
}

function CategoryDonut({
  items,
  currency,
  format,
  isDemo,
}: {
  items: Array<{ name: string; value: number; color: string }>
  currency: SupportedCurrency
  format: (value: number, currency: SupportedCurrency) => string
  isDemo: boolean
}) {
  const total = items.reduce((sum, item) => sum + item.value, 0)
  return (
    <>
      <div className="donut-wrap">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={items} dataKey="value" nameKey="name" innerRadius={63} outerRadius={83} paddingAngle={3} stroke="#111111" strokeWidth={1.2}>
              {items.map((item) => <Cell key={item.name} fill={item.color} />)}
            </Pie>
            <Tooltip
              wrapperStyle={{ zIndex: 20, pointerEvents: 'none' }}
              position={{ x: -24, y: -10 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const entry = payload[0]
                const item = entry.payload as { name: string; value: number; color: string }
                return (
                  <div className="chart-tooltip-pill">
                    <span className="chart-tooltip-dot" style={{ background: item.color }} />
                    <div className="chart-tooltip-copy">
                      <span>{item.name}</span>
                      <strong>{isDemo ? `${item.value}%` : format(Number(item.value), currency)}</strong>
                    </div>
                  </div>
                )
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="donut-center">
          <strong>{isDemo ? '23,8' : new Intl.NumberFormat('ru-RU', { notation: 'compact', maximumFractionDigits: 1 }).format(total)}</strong>
          <span>{isDemo ? 'млн ₫' : currency}</span>
        </div>
      </div>
      <div className="category-legend">
        {items.map((item) => (
          <div className="legend-row" key={item.name}>
            <i style={{ background: item.color }} />
            <span>{item.name}</span>
            <strong>{isDemo ? `${item.value}%` : format(item.value, currency)}</strong>
          </div>
        ))}
      </div>
    </>
  )
}

function CategoryBars({
  items,
  currency,
  format,
  isDemo,
}: {
  items: Array<{ name: string; value: number; color: string }>
  currency: SupportedCurrency
  format: (value: number, currency: SupportedCurrency) => string
  isDemo: boolean
}) {
  const tooltipProps = {
    wrapperStyle: { zIndex: 20, pointerEvents: 'none' as const },
    content: ({ active, payload, label }: { active?: boolean; payload?: ReadonlyArray<{ value?: unknown; payload?: { name?: string; color?: string } }>; label?: unknown }) => {
      if (!active || !payload?.length) return null
      const entry = payload[0]
      const item = entry.payload
      return (
        <div className="chart-tooltip-pill">
          <span className="chart-tooltip-dot" style={{ background: item?.color || '#16865a' }} />
          <div className="chart-tooltip-copy">
            <span>{item?.name || String(label)}</span>
            <strong>{isDemo ? `${entry.value}%` : format(Number(entry.value), currency)}</strong>
          </div>
        </div>
      )
    },
  }
  return (
    <div className="category-bars-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={items} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#edf0f3" strokeDasharray="4 5" />
          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#98a0ad', fontSize: 9 }} interval={0} dy={7} />
          <YAxis axisLine={false} tickLine={false} tick={{ fill: '#98a0ad', fontSize: 9 }} tickFormatter={(value) => isDemo ? `${value}%` : new Intl.NumberFormat('ru-RU', { notation: 'compact', maximumFractionDigits: 1 }).format(Number(value))} />
          <Tooltip {...tooltipProps} cursor={{ fill: 'rgba(16,27,45,.05)' }} />
          <Bar dataKey="value" radius={[5, 5, 0, 0]} maxBarSize={38}>
            {items.map((item) => <Cell key={item.name} fill={item.color} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

function ChartEmpty() {
  return <div className="chart-empty"><div className="empty-chart-icon"><FileChartColumnIncreasing size={22} /></div><strong>График появится здесь</strong><span>Данные отобразятся, когда появятся операции.</span></div>
}

function SpendChart({ type, data, pieData, currency, isDemo }: { type: 'area' | 'bar' | 'line' | 'pie'; data: Array<{ name: string; value: number }>; pieData: Array<{ name: string; value: number; color?: string }>; currency: string; isDemo: boolean }) {
  const colors = ['#0088ff', '#00c709', '#ff8d28', '#cb30e0', '#ff383c', '#14b8a6']
  const formatAxis = (value: number) => isDemo ? `${value}м` : new Intl.NumberFormat('ru-RU', { notation: 'compact', maximumFractionDigits: 1 }).format(value)
  const tooltipProps = {
    wrapperStyle: { zIndex: 20, pointerEvents: 'none' as const },
    content: ({ active, payload, label }: { active?: boolean; payload?: ReadonlyArray<{ value?: unknown }>; label?: unknown }) => {
      if (!active || !payload?.length) return null
      const val = payload[0]?.value
      return (
        <div className="chart-tooltip-pill">
          <div className="chart-tooltip-copy">
            {label ? <span>{String(label)}</span> : null}
            <strong>{isDemo ? `${String(val)} млн ₫` : `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: currency === 'VND' ? 0 : 2 }).format(Number(val))} ${currency}`}</strong>
          </div>
        </div>
      )
    },
  }
  const cartesian = <><CartesianGrid vertical={false} stroke="#edf0f3" strokeDasharray="4 5" /><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#98a0ad', fontSize: 11 }} dy={9} /><YAxis axisLine={false} tickLine={false} tickFormatter={formatAxis} /><Tooltip {...tooltipProps} /></>
  return <ResponsiveContainer width="100%" height="100%">{type === 'pie' ? <PieChart><Pie data={pieData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={79} paddingAngle={2} stroke="#111111" strokeWidth={1.2}>{pieData.map((item, index) => <Cell key={item.name} fill={item.color || colors[index % colors.length]} />)}</Pie><Tooltip formatter={(value, name) => [isDemo ? `${value}%` : `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: currency === 'VND' ? 0 : 2 }).format(Number(value))} ${currency}`, name]} /></PieChart> : type === 'bar' ? <BarChart data={data} margin={{ top: 15, right: 8, left: -14, bottom: 0 }}>{cartesian}<defs><linearGradient id="liveBarFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#1fa671" stopOpacity={0.95} /><stop offset="100%" stopColor="#116946" stopOpacity={0.85} /></linearGradient></defs><Bar dataKey="value" fill="url(#liveBarFill)" stroke="#111111" strokeWidth={1.2} radius={[5, 5, 0, 0]} maxBarSize={32} background={{ fill: 'rgba(0, 0, 0, 0.16)', radius: 5 }} /></BarChart> : type === 'line' ? <LineChart data={data} margin={{ top: 15, right: 8, left: -14, bottom: 0 }}>{cartesian}<Line type="monotone" dataKey="value" stroke="#16875b" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} /></LineChart> : <AreaChart data={data} margin={{ top: 15, right: 8, left: -14, bottom: 0 }}>{cartesian}<defs><linearGradient id="liveSpendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#18895d" stopOpacity={0.16} /><stop offset="95%" stopColor="#18895d" stopOpacity={0} /></linearGradient></defs><Area type="monotone" dataKey="value" stroke="#16875b" strokeWidth={2.5} fill="url(#liveSpendFill)" activeDot={{ r: 5, fill: '#16875b', stroke: '#fff', strokeWidth: 3 }} /></AreaChart>}</ResponsiveContainer>
}

function EmptyList({ title, text }: { title: string; text: string }) {
  return <div className="empty-list"><div className="empty-list-icon"><Wallet size={19} /></div><strong>{title}</strong><span>{text}</span></div>
}

function SectionPage({ title, icon }: { title: string; icon: React.ReactNode }) {
  return <div className="section-page"><div className="page-heading"><div><div className="eyebrow">НАША СЕМЬЯ</div><h1>{title}</h1><p>Управляйте семейными финансами в разделе «{title.toLowerCase()}».</p></div></div><article className="panel section-empty"><div className="section-empty-icon">{icon}</div><h2>Раздел готовится к подключению</h2><p>Интерфейс появится здесь по мере реализации следующих этапов проекта.</p><button className="secondary-button" type="button"><ArrowRight size={16} />Вернуться к обзору</button></article></div>
}

export default App

