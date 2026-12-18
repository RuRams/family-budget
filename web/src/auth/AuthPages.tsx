import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Eye, EyeOff, Home, LoaderCircle, ShieldCheck } from 'lucide-react'
import { ClientResponseError } from 'pocketbase'
import { useAuth } from './AuthContext'
import { pocketbase } from '../lib/pocketbase'

export function GuestOnly({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth()
  if (isLoading) return <AuthLoading />
  return isAuthenticated ? <Navigate to="/" replace /> : children
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth()
  const location = useLocation()
  if (isLoading) return <AuthLoading />
  return isAuthenticated ? children : <Navigate to="/login" replace state={{ from: location }} />
}

function AuthLoading() {
  return <main className="auth-loading"><LoaderCircle size={24} className="spin" /><span>Проверяем сессию…</span></main>
}

function AuthLayout({ children, eyebrow, title, description, footer }: {
  children: ReactNode
  eyebrow: string
  title: string
  description: string
  footer: ReactNode
}) {
  return (
    <main className="auth-page">
      <div className="auth-orb auth-orb-one" /><div className="auth-orb auth-orb-two" />
      <Link to="/login" className="auth-brand"><span className="brand-mark"><Home size={19} /></span><span>family<span>budget</span></span></Link>
      <section className="auth-card">
        <div className="auth-eyebrow"><ShieldCheck size={14} />{eyebrow}</div>
        <h1>{title}</h1>
        <p className="auth-description">{description}</p>
        {children}
        <div className="auth-footer">{footer}</div>
      </section>
      <div className="auth-privacy"><ShieldCheck size={14} /> Ваши данные доступны только участникам семьи</div>
    </main>
  )
}

function PasswordInput({ value, onChange, label = 'Пароль', autoComplete = 'current-password' }: {
  value: string
  onChange: (value: string) => void
  label?: string
  autoComplete?: string
}) {
  const [visible, setVisible] = useState(false)
  return (
    <label className="field-label">
      {label}
      <span className="password-field"><input required type={visible ? 'text' : 'password'} value={value} onChange={(event) => onChange(event.target.value)} autoComplete={autoComplete} minLength={8} /><button type="button" aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button></span>
    </label>
  )
}

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const notice = (location.state as { notice?: string } | null)?.notice

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await pocketbase.collection('users').authWithPassword(email.trim(), password)
      const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from
      navigate(from ? `${from.pathname ?? '/'}${from.search ?? ''}` : '/', { replace: true })
    } catch (reason) {
      setError(formatAuthError(reason, 'Не удалось войти. Проверьте почту и пароль.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout eyebrow="С возвращением" title="Войти в аккаунт" description="Войдите, чтобы продолжить вести общий бюджет семьи." footer={<>Впервые с нами? <Link to="/register" state={{ from: (location.state as { from?: unknown } | null)?.from }}>Создать аккаунт <ArrowRight size={14} /></Link></>}>
      <form className="auth-form" onSubmit={submit}>
        <label className="field-label">Электронная почта<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder="name@example.com" /></label>
        <PasswordInput value={password} onChange={setPassword} />
        <div className="auth-form-options"><span>Минимум 8 символов</span><Link to="/forgot-password">Забыли пароль?</Link></div>
        {notice && <div className="form-message success-message" role="status">{notice}</div>}
        {error && <div className="form-message error-message" role="alert">{error}</div>}
        <button className="auth-submit" type="submit" disabled={busy}>{busy ? <LoaderCircle size={17} className="spin" /> : null}{busy ? 'Входим…' : 'Войти'}<ArrowRight size={17} /></button>
      </form>
    </AuthLayout>
  )
}

export function RegisterPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from
  const returnTo = from ? `${from.pathname ?? '/'}${from.search ?? ''}` : '/'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (password !== confirm) {
      setError('Пароли не совпадают.')
      return
    }
    setBusy(true)
    try {
      await pocketbase.collection('users').create({
        email: email.trim(),
        password,
        passwordConfirm: confirm,
        display_name: name.trim(),
        preferred_currency: 'VND',
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Ho_Chi_Minh',
      })
      try {
        await pocketbase.collection('users').authWithPassword(email.trim(), password)
        navigate(returnTo, { replace: true })
      } catch {
        navigate('/login', { replace: true, state: { notice: 'Аккаунт создан. Теперь войдите с указанной почтой и паролем.', from } })
      }
    } catch (reason) {
      setError(formatAuthError(reason, 'Не удалось создать аккаунт. Проверьте введённые данные.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout eyebrow="Начните вместе" title="Создать аккаунт" description="Зарегистрируйтесь, чтобы создать семейный бюджет или присоединиться к семье." footer={<>Уже есть аккаунт? <Link to="/login" state={{ from }}>Войти <ArrowRight size={14} /></Link></>}>
      <form className="auth-form" onSubmit={submit}>
        <label className="field-label">Ваше имя<input required type="text" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" maxLength={80} placeholder="Например, Яна" /></label>
        <label className="field-label">Электронная почта<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder="name@example.com" /></label>
        <PasswordInput value={password} onChange={setPassword} label="Придумайте пароль" autoComplete="new-password" />
        <PasswordInput value={confirm} onChange={setConfirm} label="Повторите пароль" autoComplete="new-password" />
        {error && <div className="form-message error-message" role="alert">{error}</div>}
        <button className="auth-submit" type="submit" disabled={busy}>{busy ? <LoaderCircle size={17} className="spin" /> : null}{busy ? 'Создаём аккаунт…' : 'Создать аккаунт'}<ArrowRight size={17} /></button>
        <p className="auth-consent">Создавая аккаунт, вы соглашаетесь использовать семейный бюджет совместно только с приглашёнными участниками.</p>
      </form>
    </AuthLayout>
  )
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await pocketbase.collection('users').requestPasswordReset(email.trim())
      setMessage('Если аккаунт с таким адресом существует, на почту придёт письмо со ссылкой для сброса пароля.')
    } catch (reason) {
      setError(formatAuthError(reason, 'Не удалось отправить письмо. Проверьте настройки почты PocketBase.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout eyebrow="Восстановление доступа" title="Сбросить пароль" description="Укажите почту аккаунта — отправим ссылку для создания нового пароля." footer={<Link to="/login"><ArrowLeft size={14} /> Вернуться ко входу</Link>}>
      <form className="auth-form" onSubmit={submit}>
        <label className="field-label">Электронная почта<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder="name@example.com" /></label>
        {message && <div className="form-message success-message" role="status">{message}</div>}
        {error && <div className="form-message error-message" role="alert">{error}</div>}
        <button className="auth-submit" type="submit" disabled={busy}>{busy ? <LoaderCircle size={17} className="spin" /> : null}{busy ? 'Отправляем…' : 'Отправить ссылку'}<ArrowRight size={17} /></button>
      </form>
    </AuthLayout>
  )
}

function formatAuthError(reason: unknown, fallback: string) {
  if (!(reason instanceof ClientResponseError)) return fallback
  if (reason.status === 0) return 'Не удаётся подключиться к PocketBase. Проверьте адрес сервера и попробуйте снова.'

  const response = reason.response as { message?: string; data?: Record<string, { message?: string }> }
  const validationError = Object.values(response.data ?? {}).find((item) => item?.message)?.message
  if (validationError) return validationError
  if (reason.status === 400 && response.message) return response.message
  return fallback
}
