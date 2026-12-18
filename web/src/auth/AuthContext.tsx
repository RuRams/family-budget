import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { RecordModel } from 'pocketbase'
import { pocketbase } from '../lib/pocketbase'

export type UserRecord = RecordModel & {
  display_name?: string
  email?: string
  avatar?: string
}

type AuthContextValue = {
  record: UserRecord | null
  isAuthenticated: boolean
  isLoading: boolean
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [record, setRecord] = useState<UserRecord | null>(pocketbase.authStore.record as UserRecord | null)
  const [isAuthenticated, setIsAuthenticated] = useState(pocketbase.authStore.isValid)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const unsubscribe = pocketbase.authStore.onChange((token, model) => {
      setRecord((model as UserRecord | null) ?? null)
      setIsAuthenticated(Boolean(token) && pocketbase.authStore.isValid)
    }, true)

    if (!pocketbase.authStore.token) {
      setIsLoading(false)
      return unsubscribe
    }

    // Refresh even a still-valid token so profile fields added or changed since
    // the previous login (display name, avatar) are picked up from PocketBase.
    void pocketbase.collection<UserRecord>('users').authRefresh()
      .catch(() => {
        if (!pocketbase.authStore.isValid) pocketbase.authStore.clear()
      })
      .finally(() => setIsLoading(false))

    return unsubscribe
  }, [])

  const logout = () => pocketbase.authStore.clear()

  return (
    <AuthContext.Provider value={{ record, isAuthenticated, isLoading, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
