import { createContext, useContext, useCallback, useMemo } from 'react'
import { useLocalStorage } from '../hooks/useLocalStorage'

const AuthContext = createContext(null)

const API_BASE = '/api'

async function apiCall(url, options = {}) {
  const res = await fetch(`${API_BASE}${url}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || '请求失败')
  return data
}

export function AuthProvider({ children }) {
  const [users, setUsers] = useLocalStorage('marx-all-users', [])
  const [session, setSession] = useLocalStorage('marx-session', null)

  const currentUser = session ? users.find(u => u.id === session.userId) : null

  const login = useCallback(async (phone, password) => {
    const localUser = users.find(u => u.phone === phone)
    if (!localUser) return { success: false, error: '手机号未注册' }
    if (localUser.password !== password) return { success: false, error: '密码错误' }

    // Try server login (non-blocking)
    try {
      await apiCall('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ phone, password }),
      })
    } catch {
      // server unreachable, continue with local auth
    }

    setSession({ userId: localUser.id, loginAt: new Date().toISOString() })
    return { success: true }
  }, [users, setSession])

  const register = useCallback(async (phone, password, nickname) => {
    if (users.find(u => u.phone === phone)) {
      return { success: false, error: '该手机号已注册' }
    }
    const newUser = {
      id: Date.now().toString(),
      phone,
      password,
      nickname,
      createdAt: new Date().toISOString(),
    }
    setUsers(prev => [...prev, newUser])
    setSession({ userId: newUser.id, loginAt: new Date().toISOString() })

    // Try server registration (non-blocking)
    try {
      await apiCall('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ phone, password, nickname }),
      })
    } catch {
      // server unreachable, continue with local auth
    }

    return { success: true }
  }, [users, setUsers, setSession])

  const logout = useCallback(() => {
    setSession(null)
  }, [setSession])

  const updateNickname = useCallback((nickname) => {
    if (!session) return
    setUsers(prev => prev.map(u =>
      u.id === session.userId ? { ...u, nickname } : u
    ))
  }, [session, setUsers])

  const pullFromServer = useCallback(async (userId) => {
    try {
      const result = await apiCall(`/sync/pull?userId=${encodeURIComponent(userId)}`)
      return result.data
    } catch {
      return null
    }
  }, [])

  const pushToServer = useCallback(async (userId, data) => {
    try {
      await apiCall('/sync/push', {
        method: 'POST',
        body: JSON.stringify({ userId, data }),
      })
      return true
    } catch {
      return false
    }
  }, [])

  const ctx = useMemo(() => ({
      users,
      currentUser,
      session,
      login,
      register,
      logout,
      updateNickname,
      pullFromServer,
      pushToServer,
  }), [
      users,
      currentUser,
      session,
      login,
      register,
      logout,
      updateNickname,
      pullFromServer,
      pushToServer,
  ])

  return (
    <AuthContext.Provider value={ctx}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
