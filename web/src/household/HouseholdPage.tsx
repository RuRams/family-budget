import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Copy, Crown, LoaderCircle, Mail, Plus, RefreshCw, ShieldCheck, UsersRound, X } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { householdMemberAvatarUrl, useHousehold } from './HouseholdContext'

export function HouseholdPage() {
  const { record } = useAuth()
  const { household, members, invitations, loading, error, refresh, createHousehold, createInvitation, revokeInvitation } = useHousehold()
  const [name, setName] = useState('Наша семья')
  const [currency, setCurrency] = useState('VND')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteUrl, setInviteUrl] = useState('')
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')

  if (loading) return <LoadingPage text="Загружаем семейный раздел…" />

  if (!household) {
    return (
      <div className="section-page">
        <div className="page-heading"><div><div className="eyebrow">НАЧАЛО РАБОТЫ</div><h1>Создайте семейный бюджет</h1><p>Семья объединит кошельки и операции участников.</p></div></div>
        <section className="panel family-create-card">
          <div className="family-hero-icon"><UsersRound size={25} /></div>
          <h2>Создать семью</h2>
          <p>Вы станете владельцем и сможете пригласить второго участника.</p>
          <form className="family-form" onSubmit={async (event: FormEvent<HTMLFormElement>) => {
            event.preventDefault()
            setBusy(true)
            setFormError('')
            try {
              await createHousehold(name, currency)
            } catch (reason) {
              setFormError(reason instanceof Error ? reason.message : 'Не удалось создать семью.')
            } finally {
              setBusy(false)
            }
          }}>
            <label className="field-label">Название семьи<input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder="Например, Семья Ивановых" /></label>
            <label className="field-label">Основная валюта<select value={currency} onChange={(event) => setCurrency(event.target.value)}><option value="VND">VND — донг</option><option value="USD">USD — доллар США</option><option value="RUB">RUB — рубль</option></select></label>
            {formError && <div className="form-message error-message" role="alert">{formError}</div>}
            <button className="primary-button family-submit" type="submit" disabled={busy}>{busy ? <LoaderCircle size={17} className="spin" /> : <Plus size={17} />}{busy ? 'Создаём…' : 'Создать семейный бюджет'}</button>
          </form>
          {error && <p className="family-load-error" role="alert">{error}</p>}
          <p className="family-hint"><ShieldCheck size={14} /> Доступ к семейным данным будет только у её активных участников.</p>
        </section>
      </div>
    )
  }

  const myMembership = members.find((member) => member.user === record?.id)
  const isOwner = myMembership?.role === 'owner'
  const displayMemberName = (member: typeof members[number]) => member.display_name || (member.user === record?.id ? record?.display_name : '') || `Участник ${member.id.slice(0, 4)}`

  return (
    <div className="section-page household-page">
      <div className="page-heading">
        <div><div className="eyebrow">СОВМЕСТНЫЕ ФИНАНСЫ</div><h1>{household.name}</h1><p>Участники семьи и приглашения.</p></div>
        <button className="icon-button refresh-household" aria-label="Обновить данные семьи" type="button" onClick={() => void refresh()}><RefreshCw size={17} /></button>
      </div>
      {error && <div className="family-warning" role="alert">{error}</div>}
      {notice && <div className="form-message success-message family-notice" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Закрыть"><X size={15} /></button></div>}
      <div className="family-overview-grid">
        <section className="panel family-info-card">
          <div className="settings-card-heading"><span className="settings-icon"><UsersRound size={18} /></span><div><h2>Семейный бюджет</h2><p>Общие финансовые данные участников</p></div></div>
          <div className="family-info-line"><span>Основная валюта</span><strong>{household.base_currency}</strong></div>
          <div className="family-info-line"><span>Часовой пояс</span><strong>{household.timezone}</strong></div>
          <div className="family-info-line"><span>Участники</span><strong>{members.length}</strong></div>
        </section>
        <section className="panel members-card">
          <div className="panel-heading"><div><h2>Участники</h2><p>Только активные участники видят общий бюджет.</p></div><span className="member-count">{members.length}</span></div>
          <div className="member-list">{members.map((member) => {
            const avatarUrl = householdMemberAvatarUrl(member)
            const avatar = <span className={`member-avatar ${member.role === 'owner' ? 'owner-avatar' : ''}`}>{avatarUrl ? <img src={avatarUrl} alt="" /> : displayMemberName(member).charAt(0).toLocaleUpperCase('ru-RU')}</span>
            return <div className="member-row" key={member.id}>{member.user === record?.id ? <Link to="/profile" className="member-avatar-link" aria-label="Открыть личный кабинет">{avatar}</Link> : avatar}<span className="member-copy"><strong>{displayMemberName(member)}</strong><small>{member.user === record?.id ? 'Вы' : 'Участник семьи'}</small></span><span className={`member-role ${member.role}`}>{member.role === 'owner' ? <><Crown size={13} />Владелец</> : 'Участник'}</span></div>
          })}</div>
        </section>
      </div>
      {isOwner && <section className="panel invitation-card">
        <div className="panel-heading"><div><h2>Пригласить участника</h2><p>Создайте ссылку и отправьте её участнику семьи.</p></div><span className="invite-icon"><Mail size={17} /></span></div>
        <form className="invite-form" onSubmit={async (event: FormEvent<HTMLFormElement>) => {
          event.preventDefault()
          setBusy(true)
          setFormError('')
          setInviteUrl('')
          setNotice('')
          try {
            const link = await createInvitation(inviteEmail)
            setInviteUrl(link)
            setInviteEmail('')
          } catch (reason) {
            setFormError(reason instanceof Error ? reason.message : 'Не удалось создать приглашение.')
          } finally {
            setBusy(false)
          }
        }}>
          <label className="field-label invite-email-field">Почта участника<input required type="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="name@example.com" /></label>
          <button className="primary-button" type="submit" disabled={busy}>{busy ? <LoaderCircle size={16} className="spin" /> : <Plus size={16} />}Создать ссылку</button>
        </form>
        {formError && <div className="form-message error-message invite-error" role="alert">{formError}</div>}
        {inviteUrl && <div className="invite-link-result"><span className="invite-link-text">{inviteUrl}</span><button className="secondary-button" type="button" onClick={async () => { await navigator.clipboard.writeText(inviteUrl); setCopied(true) }}>{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? 'Скопировано' : 'Копировать ссылку'}</button></div>}
        {invitations.length > 0 && <div className="pending-invitations"><h3>Ожидают ответа</h3>{invitations.map((invitation) => <div className="pending-invite-row" key={invitation.id}><span><strong>{invitation.email}</strong><small>Истекает {new Date(invitation.expires_at).toLocaleDateString('ru-RU')}</small></span><button className="revoke-button" type="button" onClick={async () => { try { await revokeInvitation(invitation.id); setNotice('Приглашение отменено.') } catch (reason) { setFormError(reason instanceof Error ? reason.message : 'Не удалось отменить приглашение.') } }}>Отменить</button></div>)}</div>}
        <p className="settings-footnote">Ссылка действует 7 дней и подходит только для указанной почты. Отправка приглашений по почте пока не настроена — поделитесь ссылкой вручную.</p>
      </section>}
      {!isOwner && <section className="panel member-note"><ShieldCheck size={18} /><span>Управлять приглашениями может владелец семейного бюджета.</span></section>}
    </div>
  )
}

export function AcceptInvitationPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { record } = useAuth()
  const { household, acceptInvitation, loading } = useHousehold()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [complete, setComplete] = useState(false)
  const invitationId = searchParams.get('invitation') ?? ''
  const householdId = searchParams.get('household') ?? ''
  const token = searchParams.get('token') ?? ''
  const validLink = /^[a-zA-Z0-9]{15}$/.test(invitationId) && /^[a-zA-Z0-9]{15}$/.test(householdId) && /^[a-f0-9]{64}$/i.test(token)

  return (
    <main className="auth-page">
      <Link to="/" className="auth-brand"><span className="brand-mark"><UsersRound size={19} /></span><span>family<span>budget</span></span></Link>
      <section className="auth-card accept-invite-card">
        <div className="auth-eyebrow"><UsersRound size={14} />ПРИГЛАШЕНИЕ В СЕМЬЮ</div>
        <h1>{complete ? 'Вы присоединились' : 'Общий бюджет семьи'}</h1>
        <p className="auth-description">{complete ? 'Теперь вы можете вести общий семейный бюджет.' : 'Приглашение привязано к аккаунту, в который вы вошли.'}</p>
        {!validLink && <div className="form-message error-message" role="alert">Ссылка приглашения некорректна или неполная.</div>}
        {validLink && <div className="invite-account"><span className="profile-avatar">{(record?.display_name || record?.email || 'У').charAt(0).toLocaleUpperCase('ru-RU')}</span><span><strong>{record?.display_name || record?.email}</strong><small>{record?.email}</small></span></div>}
        {error && <div className="form-message error-message" role="alert">{error}</div>}
        {complete ? <button className="auth-submit" type="button" onClick={() => navigate('/family', { replace: true })}>Открыть семейный раздел<ArrowRight size={16} /></button> : validLink && <button className="auth-submit" type="button" disabled={busy || loading} onClick={async () => {
          if (household?.id === householdId) {
            setError('Этот аккаунт уже состоит в указанной семье.')
            return
          }
          setBusy(true)
          setError('')
          try {
            await acceptInvitation(invitationId, householdId, token)
            setComplete(true)
          } catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Приглашение недействительно или уже использовано.')
          } finally {
            setBusy(false)
          }
        }}>{busy ? <LoaderCircle size={17} className="spin" /> : <Check size={17} />}{busy ? 'Принимаем…' : 'Принять приглашение'}<ArrowRight size={16} /></button>}
        <div className="auth-footer"><Link to="/family"><ArrowLeft size={14} /> К семейному разделу</Link></div>
      </section>
      <div className="auth-privacy"><ShieldCheck size={14} /> Только активные участники могут видеть общие данные</div>
    </main>
  )
}

function LoadingPage({ text }: { text: string }) {
  return <div className="household-loading"><LoaderCircle size={22} className="spin" /><span>{text}</span></div>
}
