import React, { createContext, useContext, useState, useCallback } from 'react'
import { useLocalStorage } from '../hooks/useLocalStorage'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [users, setUsers] = useLocalStorage('marx-all-users', [])
  const [session, setSession] = useLocalStorage('marx-session', null)

  const currentUser = session ? users.find(u => u.id === session.userId) : null

  const login = useCallback((phone, password) => {
    const user = users.find(u => u.phone === phone)
    if (!user) return { success: false, error: '手机号未注册' }
    if (user.password !== password) return { success: false, error: '密码错误' }
    setSession({ userId: user.id, loginAt: new Date().toISOString() })
    return { success: true }
  }, [users, setSession])

  const register = useCallback((phone, password, nickname) => {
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

  return (
    <AuthContext.Provider value={{
      users,
      currentUser,
      session,
      login,
      register,
      logout,
      updateNickname,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
