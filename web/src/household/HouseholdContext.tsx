import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { RecordModel } from 'pocketbase'
import { pocketbase } from '../lib/pocketbase'
import { useAuth } from '../auth/AuthContext'
import { memberProfileChanges } from './memberProfile'

export type HouseholdRecord = RecordModel & {
  name: string
  owner: string
  base_currency: string
  timezone: string
}

export type HouseholdMember = RecordModel & {
  household: string
  user: string
  display_name?: string
  role: 'owner' | 'member'
  status: 'active' | 'pending' | 'revoked'
  joined_at?: string
  avatar_filename?: string
}

export type HouseholdInvitation = RecordModel & {
  household: string
  email: string
  status: 'pending' | 'accepted' | 'expired' | 'revoked'
  expires_at: string
}

type HouseholdContextValue = {
  household: HouseholdRecord | null
  members: HouseholdMember[]
  invitations: HouseholdInvitation[]
  loading: boolean
  error: string
  refresh: () => Promise<void>
  syncProfile: (displayName: string, avatarFilename: string) => Promise<void>
  createHousehold: (name: string, currency: string) => Promise<void>
  createInvitation: (email: string) => Promise<string>
  revokeInvitation: (id: string) => Promise<void>
  acceptInvitation: (invitationId: string, householdId: string, token: string) => Promise<void>
}

const HouseholdContext = createContext<HouseholdContextValue | null>(null)

export function HouseholdProvider({ children }: { children: ReactNode }) {
  const { record } = useAuth()
  const [household, setHousehold] = useState<HouseholdRecord | null>(null)
  const [members, setMembers] = useState<HouseholdMember[]>([])
  const [invitations, setInvitations] = useState<HouseholdInvitation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const warnedMissingAvatarField = useRef(false)

  const refresh = useCallback(async () => {
    if (!record?.id) {
      setHousehold(null)
      setMembers([])
      setInvitations([])
      setLoading(false)
      return
    }

    setError('')
    try {
      const membershipFilter = pocketbase.filter('user = {:user} && status = {:status}', { user: record.id, status: 'active' })
      const ownMemberships = await pocketbase.collection<HouseholdMember>('household_members').getFullList({
        filter: membershipFilter,
        expand: 'household',
        sort: 'joined_at',
      })

      let activeHousehold = (ownMemberships[0]?.expand as { household?: HouseholdRecord } | undefined)?.household ?? null
      if (!activeHousehold && ownMemberships[0]?.household) {
        activeHousehold = await pocketbase.collection<HouseholdRecord>('households').getOne(ownMemberships[0].household)
      }

      // Recover one interrupted creation only when the account has no active household.
      if (!activeHousehold && ownMemberships.length === 0) {
        const owned = await pocketbase.collection<HouseholdRecord>('households').getFullList({
          filter: pocketbase.filter('owner = {:owner}', { owner: record.id }),
          sort: '-created',
        })
        const orphaned = owned[0]
        if (orphaned) {
          await pocketbase.collection('household_members').create({
            household: orphaned.id,
            user: record.id,
            role: 'owner',
            status: 'active',
            display_name: record.display_name ?? '',
            joined_at: new Date().toISOString(),
          })
          activeHousehold = orphaned
        }
      }

      setHousehold((current) => {
        if (!activeHousehold) return current === null ? current : null
        if (current && current.id === activeHousehold.id && current.name === activeHousehold.name && current.owner === activeHousehold.owner && current.base_currency === activeHousehold.base_currency && current.timezone === activeHousehold.timezone) return current
        return activeHousehold
      })
      if (!activeHousehold) {
        setMembers([])
        setInvitations([])
        return
      }
      // Resolve the shared household first so one slow secondary request can't keep every route loading.
      setLoading(false)

      const visibleMembers = await pocketbase.collection<HouseholdMember>('household_members').getFullList({ expand: 'user' })
      const activeMembers = visibleMembers
        .filter((member) => member.household === activeHousehold.id && member.status === 'active')
        .map((member) => {
          const expandedUser = (member.expand as { user?: RecordModel & { display_name?: string; avatar?: string } } | undefined)?.user
          if (!expandedUser) return member
          return {
            ...member,
            display_name: member.display_name || expandedUser.display_name || '',
            avatar_filename: expandedUser.avatar || member.avatar_filename || '',
          }
        })
        .sort((first, second) => (first.joined_at ?? '').localeCompare(second.joined_at ?? ''))
      const resolvedMembers = await Promise.all(activeMembers.map(async (member) => {
        if (member.avatar_filename) return member
        try {
          const user = await pocketbase.collection<RecordModel & { display_name?: string; avatar?: string }>('users').getOne(member.user)
          return {
            ...member,
            display_name: member.display_name || user.display_name || '',
            avatar_filename: user.avatar || '',
          }
        } catch {
          return member
        }
      }))
      activeMembers.splice(0, activeMembers.length, ...resolvedMembers)
      const ownMember = activeMembers.find((member) => member.user === record.id)
      if (ownMember && ownMember.avatar_filename === undefined && !warnedMissingAvatarField.current) {
        console.warn('Household member avatar field is missing; avatar synchronization is unavailable.')
        warnedMissingAvatarField.current = true
      }
      const profileChanges = ownMember && memberProfileChanges(ownMember, record.display_name ?? '', record.avatar ?? '')
      if (ownMember && profileChanges && Object.keys(profileChanges).length > 0) {
        try {
          const updatedMember = await pocketbase.collection<HouseholdMember>('household_members').update(ownMember.id, profileChanges)
          activeMembers[activeMembers.indexOf(ownMember)] = updatedMember
        } catch { /* Profile fields still render locally if membership sync is unavailable. */ }
      }
      setMembers((current) => current.length === activeMembers.length && current.every((member, index) => member.id === activeMembers[index]?.id && member.display_name === activeMembers[index]?.display_name && member.avatar_filename === activeMembers[index]?.avatar_filename && member.role === activeMembers[index]?.role && member.status === activeMembers[index]?.status) ? current : activeMembers)
      if (ownMemberships[0]?.role === 'owner') {
        try {
          const pendingInvitations = await pocketbase.collection<HouseholdInvitation>('invitations').getFullList({
            filter: pocketbase.filter('household = {:household}', { household: activeHousehold.id }),
          })
          setInvitations(pendingInvitations.filter((invitation) => invitation.status === 'pending').sort((first, second) => second.created.localeCompare(first.created)))
        } catch (reason) {
          setInvitations([])
          setError(describeError(reason, 'Не удалось загрузить приглашения. Участников семьи можно просматривать и добавлять.'))
        }
      } else setInvitations([])
    } catch (reason) {
      setError(describeError(reason, 'Не удалось загрузить семейный раздел.'))
    } finally {
      setLoading(false)
    }
  }, [record?.id, record?.display_name, record?.avatar])

  const syncProfile = useCallback(async (displayName: string, avatarFilename: string) => {
    if (!record?.id) return
    const ownMembers = members.filter((member) => member.user === record.id && member.status === 'active')
    const updatedMembers = await Promise.all(ownMembers.map((member) => pocketbase.collection<HouseholdMember>('household_members').update(member.id, {
      display_name: displayName,
      avatar_filename: avatarFilename,
    })))
    if (updatedMembers.length) {
      setMembers((current) => current.map((member) => updatedMembers.find((updated) => updated.id === member.id) ?? member))
    }
  }, [members, record?.id])

  useEffect(() => { void refresh() }, [refresh])

  useEffect(() => {
    if (!household?.id) return
    let cancelled = false
    const unsubscribers: Array<() => void> = []
    const subscribe = async (collectionName: 'household_members' | 'invitations') => {
      try {
        const unsubscribe = await pocketbase.collection(collectionName).subscribe('*', (event) => {
          if (!cancelled && event.record.household === household.id) void refresh()
        })
        if (cancelled) void unsubscribe()
        else unsubscribers.push(unsubscribe)
      } catch {
        // Manual refresh remains available if realtime is unavailable.
      }
    }
    void subscribe('household_members')
    void subscribe('invitations')
    return () => {
      cancelled = true
      unsubscribers.forEach((unsubscribe) => void unsubscribe())
    }
  }, [household?.id, refresh])

  async function createHousehold(name: string, currency: string) {
    if (!record?.id) throw new Error('Войдите в аккаунт и попробуйте снова.')
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Ho_Chi_Minh'
    const created = await pocketbase.collection<HouseholdRecord>('households').create({
      name: name.trim(),
      owner: record.id,
      base_currency: currency,
      default_report_currency: currency,
      timezone,
      is_active: true,
    })
    await pocketbase.collection('household_members').create({
      household: created.id,
      user: record.id,
      role: 'owner',
      status: 'active',
      display_name: record.display_name ?? '',
      joined_at: new Date().toISOString(),
    })
    await refresh()
  }

  async function createInvitation(email: string) {
    if (!record?.id || !household) throw new Error('Сначала создайте семью.')
    const tokenBytes = crypto.getRandomValues(new Uint8Array(32))
    const token = Array.from(tokenBytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
    const tokenHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    const invite = await pocketbase.collection<HouseholdInvitation>('invitations').create({
      household: household.id,
      email: email.trim().toLowerCase(),
      invited_by: record.id,
      token_hash: tokenHash,
      status: 'pending',
      expires_at: expiresAt,
    })
    await refresh()
    const inviteUrl = new URL('/accept-invite', window.location.origin)
    inviteUrl.searchParams.set('invitation', invite.id)
    inviteUrl.searchParams.set('household', household.id)
    inviteUrl.searchParams.set('token', token)
    return inviteUrl.toString()
  }

  async function revokeInvitation(id: string) {
    await pocketbase.collection('invitations').update(id, { status: 'revoked' })
    await refresh()
  }

  async function acceptInvitation(invitationId: string, householdId: string, token: string) {
    if (!record?.id) throw new Error('Войдите в аккаунт, указанный в приглашении.')
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
    const tokenHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
    await pocketbase.collection('household_members').create({
      household: householdId,
      user: record.id,
      role: 'member',
      status: 'active',
      display_name: record.display_name ?? '',
      joined_at: new Date().toISOString(),
      invite_token_hash: tokenHash,
    })
    await pocketbase.collection('invitations').update(invitationId, {
      status: 'accepted',
      token_hash: tokenHash,
    })
    await refresh()
  }

  return (
    <HouseholdContext.Provider value={{ household, members, invitations, loading, error, refresh, syncProfile, createHousehold, createInvitation, revokeInvitation, acceptInvitation }}>
      {children}
    </HouseholdContext.Provider>
  )
}

export function householdMemberAvatarUrl(member: Pick<HouseholdMember, 'user' | 'avatar_filename'>, thumb = '96x96') {
  if (!member.avatar_filename) return ''
  return pocketbase.files.getURL({ id: member.user, collectionName: 'users' }, member.avatar_filename, { thumb })
}

export function useHousehold() {
  const value = useContext(HouseholdContext)
  if (!value) throw new Error('useHousehold must be used inside HouseholdProvider')
  return value
}

function describeError(reason: unknown, fallback: string) {
  if (reason && typeof reason === 'object' && 'status' in reason && reason.status === 0) {
    return 'Не удалось подключиться к PocketBase. Проверьте адрес сервера.'
  }
  if (reason && typeof reason === 'object' && 'response' in reason) {
    const response = reason.response as { message?: string; data?: Record<string, { message?: string }> }
    const fieldError = Object.values(response.data ?? {}).find((item) => item?.message)?.message
    return fieldError ?? response.message ?? fallback
  }
  return reason instanceof Error ? reason.message : fallback
}
