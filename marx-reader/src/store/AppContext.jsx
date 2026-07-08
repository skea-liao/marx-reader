import React, { createContext, useContext, useMemo, useEffect, useCallback, useRef, useState } from 'react'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { useAuth } from './AuthContext'
import { useAdmin } from './AdminContext'
import defaultWorks from '../data/works'
import * as gistSync from '../services/gistSync'

const AppContext = createContext(null)

function useUserScopedStorage(key, initialValue) {
  const { session } = useAuth()
  const uid = session?.userId || 'guest'
  return useLocalStorage(`marx-${uid}-${key}`, initialValue)
}

export const ANNOTATION_TYPES = {
  general:   { label: '通用', color: 'rgba(196,30,58,0.15)', border: '#C41E3A' },
  question:  { label: '疑问', color: 'rgba(212,168,67,0.18)', border: '#D4A843' },
  agree:     { label: '赞同', color: 'rgba(76,175,80,0.15)', border: '#4CAF50' },
  critique:  { label: '批判', color: 'rgba(244,67,54,0.12)', border: '#F44336' },
  extend:    { label: '引申', color: 'rgba(33,150,243,0.15)', border: '#2196F3' },
  excerpt:   { label: '摘录', color: 'rgba(156,39,176,0.12)', border: '#9C27B0' },
}

export function AppProvider({ children }) {
  const { currentUser, session } = useAuth()
  const { getMergedWork, getAdminWorks } = useAdmin()

  const [bookmarks, setBookmarks] = useUserScopedStorage('bookmarks', [])
  const [annotations, setAnnotations] = useUserScopedStorage('annotations', [])
  const [notes, setNotes] = useUserScopedStorage('notes', [])
  const [fontSize, setFontSize] = useUserScopedStorage('fontsize', 18)
  const [darkMode, setDarkMode] = useLocalStorage('marx-darkmode', false)
  const [readingHistory, setReadingHistory] = useUserScopedStorage('history', [])
  const [discussions, setDiscussions] = useLocalStorage('marx-global-discussions', [])
  const [readingProgress, setReadingProgress] = useUserScopedStorage('progress', {})
  const [tagMeta, setTagMeta] = useUserScopedStorage('tagmeta', {})

  const displayName = currentUser?.nickname || '同志'
  const syncTimerRef = useRef(null)
  const lastSyncedRef = useRef(null)
  const syncPushRef = useRef(null)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
  }, [darkMode])

  const works = useMemo(() => {
    const adminWorks = getAdminWorks()
    const merged = defaultWorks.map(w => getMergedWork(w.id, w))
    return [...adminWorks, ...merged]
  }, [getMergedWork, getAdminWorks])

  const getWork = (id) => works.find(w => w.id === id)

  const addBookmark = useCallback((workId, chapterId, progress) => {
    setBookmarks(prev => {
      const idx = prev.findIndex(b => b.workId === workId)
      if (idx >= 0) {
        const next = [...prev]
        next[idx] = { workId, chapterId, progress, updatedAt: new Date().toISOString() }
        return next
      }
      return [...prev, { workId, chapterId, progress, updatedAt: new Date().toISOString() }]
    })
  }, [setBookmarks])

  const removeBookmark = useCallback((workId) => {
    setBookmarks(prev => prev.filter(b => b.workId !== workId))
  }, [setBookmarks])

  const isBookmarked = useCallback((workId) => bookmarks.some(b => b.workId === workId), [bookmarks])

  const addAnnotation = useCallback((workId, chapterId, selectedText, comment, tags = []) => {
    const ann = {
      id: Date.now().toString(),
      workId, chapterId, selectedText,
      comment,
      tags,
      linkedAnnotationIds: [],
      linkedWorkIds: [],
      replies: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      authorId: currentUser?.id || 'guest',
      authorName: displayName,
    }
    setAnnotations(prev => [ann, ...prev])
    return ann
  }, [currentUser, displayName, setAnnotations])

  const updateAnnotation = useCallback((id, updates) => {
    setAnnotations(prev => prev.map(a =>
      a.id === id ? { ...a, ...updates, updatedAt: new Date().toISOString() } : a
    ))
  }, [setAnnotations])

  const removeAnnotation = useCallback((id) => {
    setAnnotations(prev => {
      const found = prev.find(a => a.id === id)
      if (found) {
        const uid = currentUser?.id || 'guest'
        const trashKey = `marx-${uid}-annotation-trash`
        try {
          const trash = JSON.parse(localStorage.getItem(trashKey) || '[]')
          trash.push({ ...found, trashedAt: Date.now() })
          localStorage.setItem(trashKey, JSON.stringify(trash))
        } catch {}
      }
      const filtered = prev.filter(a => a.id !== id)
      return filtered.map(a => ({
        ...a,
        linkedAnnotationIds: a.linkedAnnotationIds.filter(lid => lid !== id)
      }))
    })
  }, [setAnnotations, currentUser])

  const getAnnotationTrash = useCallback(() => {
    const uid = currentUser?.id || 'guest'
    try { return JSON.parse(localStorage.getItem(`marx-${uid}-annotation-trash`) || '[]') }
    catch { return [] }
  }, [currentUser])

  const restoreAnnotationTrash = useCallback((id) => {
    const uid = currentUser?.id || 'guest'
    const trashKey = `marx-${uid}-annotation-trash`
    try {
      const trash = JSON.parse(localStorage.getItem(trashKey) || '[]')
      const idx = trash.findIndex(a => a.id === id)
      if (idx < 0) return false
      const restored = trash[idx]
      trash.splice(idx, 1)
      localStorage.setItem(trashKey, JSON.stringify(trash))
      setAnnotations(prev => [restored, ...prev])
      return true
    } catch { return false }
  }, [setAnnotations, currentUser])

  const purgeAnnotationTrash = useCallback((id) => {
    const uid = currentUser?.id || 'guest'
    const trashKey = `marx-${uid}-annotation-trash`
    try {
      const trash = JSON.parse(localStorage.getItem(trashKey) || '[]')
      const filtered = trash.filter(a => a.id !== id)
      localStorage.setItem(trashKey, JSON.stringify(filtered))
    } catch {}
  }, [currentUser])

  const toggleAnnotationLink = useCallback((idA, idB) => {
    setAnnotations(prev => prev.map(a => {
      if (a.id === idA) {
        const hasB = a.linkedAnnotationIds.includes(idB)
        return {
          ...a,
          linkedAnnotationIds: hasB
            ? a.linkedAnnotationIds.filter(lid => lid !== idB)
            : [...a.linkedAnnotationIds, idB]
        }
      }
      if (a.id === idB) {
        const hasA = a.linkedAnnotationIds.includes(idA)
        return {
          ...a,
          linkedAnnotationIds: hasA
            ? a.linkedAnnotationIds.filter(lid => lid !== idA)
            : [...a.linkedAnnotationIds, idA]
        }
      }
      return a
    }))
  }, [setAnnotations])

  const toggleFeaturedAnnotation = useCallback((id) => {
    setAnnotations(prev => prev.map(a =>
      a.id === id ? { ...a, featured: !a.featured, updatedAt: new Date().toISOString() } : a
    ))
  }, [setAnnotations])

  const addReplyToAnnotation = useCallback((annotationId, content, parentReplyId = null) => {
    setAnnotations(prev => prev.map(a => {
      if (a.id === annotationId) {
        return {
          ...a,
          replies: [...a.replies, {
            id: Date.now().toString(),
            content,
            parentReplyId,
            authorId: currentUser?.id || 'guest',
            authorName: displayName,
            createdAt: new Date().toISOString()
          }],
          updatedAt: new Date().toISOString(),
        }
      }
      return a
    }))
  }, [currentUser, displayName, setAnnotations])

  const removeReplyFromAnnotation = useCallback((annotationId, replyId) => {
    setAnnotations(prev => prev.map(a => {
      if (a.id === annotationId) {
        return {
          ...a,
          replies: a.replies.filter(r => r.id !== replyId && r.parentReplyId !== replyId)
        }
      }
      return a
    }))
  }, [setAnnotations])

  const addNote = useCallback((workId, chapterId, content) => {
    setNotes(prev => [...prev, {
      id: Date.now().toString(),
      workId, chapterId, content,
      createdAt: new Date().toISOString()
    }])
  }, [setNotes])

  const removeNote = useCallback((id) => {
    setNotes(prev => prev.filter(n => n.id !== id))
  }, [setNotes])

  const addToHistory = useCallback((workId, chapterId) => {
    setReadingHistory(prev => {
      const filtered = prev.filter(h => h.workId !== workId)
      return [{ workId, chapterId, readAt: new Date().toISOString() }, ...filtered].slice(0, 50)
    })
  }, [setReadingHistory])

  const removeHistoryEntry = useCallback((workId) => {
    setReadingHistory(prev => prev.filter(h => h.workId !== workId))
  }, [setReadingHistory])

  const addDiscussion = useCallback((title, content) => {
    const d = {
      id: Date.now().toString(),
      title,
      content,
      author: displayName,
      authorId: currentUser?.id || 'guest',
      replies: [],
      createdAt: new Date().toISOString()
    }
    setDiscussions(prev => [d, ...prev])
    return d
  }, [currentUser, displayName, setDiscussions])

  const addReply = useCallback((discussionId, content) => {
    setDiscussions(prev => prev.map(d => {
      if (d.id === discussionId) {
        return {
          ...d,
          replies: [...d.replies, {
            id: Date.now().toString(),
            content,
            author: displayName,
            authorId: currentUser?.id || 'guest',
            createdAt: new Date().toISOString()
          }]
        }
      }
      return d
    }))
  }, [currentUser, displayName, setDiscussions])

  const removeDiscussion = useCallback((id) => {
    setDiscussions(prev => prev.filter(d => d.id !== id))
  }, [setDiscussions])

  const removeDiscussionReply = useCallback((discussionId, replyId) => {
    setDiscussions(prev => prev.map(d => {
      if (d.id === discussionId) {
        return { ...d, replies: d.replies.filter(r => r.id !== replyId && r.parentReplyId !== replyId) }
      }
      return d
    }))
  }, [setDiscussions])

  const exportAnnotations = useCallback(() => {
    const exportData = {
      version: 1,
      exportedAt: new Date().toISOString(),
      userName: displayName,
      annotations,
      bookmarks,
      notes,
    }
    const json = JSON.stringify(exportData, null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `marx-reader-export-${Date.now()}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }, [annotations, bookmarks, notes, displayName])

  const importAnnotations = useCallback((file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = (e) => {
        try {
          const data = JSON.parse(e.target.result)
          if (data.annotations?.length) {
            setAnnotations(prev => {
              const map = new Map()
              prev.forEach(a => map.set(a.id, a))
              data.annotations.forEach(a => { map.set(a.id, a) })
              return Array.from(map.values()).sort((a, b) =>
                new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
            })
          }
          if (data.bookmarks?.length) {
            setBookmarks(prev => {
              const map = new Map()
              prev.forEach(b => map.set(b.workId, b))
              data.bookmarks.forEach(b => { map.set(b.workId, b) })
              return Array.from(map.values())
            })
          }
          if (data.notes?.length) {
            setNotes(prev => {
              const map = new Map()
              prev.forEach(n => map.set(n.id, n))
              data.notes.forEach(n => { map.set(n.id, n) })
              return Array.from(map.values())
            })
          }
          resolve(true)
        } catch (err) {
          reject(err)
        }
      }
      reader.onerror = () => reject(new Error('文件读取失败'))
      reader.readAsText(file)
    })
  }, [setAnnotations, setBookmarks, setNotes])

  const updateTagMeta = useCallback((tagName, meta) => {
    setTagMeta(prev => ({ ...prev, [tagName]: { ...prev[tagName], ...meta } }))
  }, [setTagMeta])

  const renameTag = useCallback((oldName, newName) => {
    setTagMeta(prev => {
      const next = { ...prev }
      next[newName] = next[oldName]
      delete next[oldName]
      return next
    })
  }, [setTagMeta])

  const deleteTagMeta = useCallback((tagName) => {
    setTagMeta(prev => {
      const next = { ...prev }
      delete next[tagName]
      return next
    })
  }, [setTagMeta])

  // ================ Gist Cloud Sync ================

  const [gistSyncStatus, setGistSyncStatus] = useState(() => {
    const config = gistSync.getSyncConfig()
    return config?.gistId ? 'synced' : config?.token ? 'pending' : 'disabled'
  })
  const [gistSyncError, setGistSyncError] = useState('')

  const collectSyncData = useCallback(() => {
    let adminWorks = ''
    try {
      adminWorks = localStorage.getItem('marx-admin-works') || ''
    } catch {}
    return {
      annotations,
      bookmarks,
      notes,
      history: readingHistory,
      discussions,
      readingProgress,
      tagMeta,
      adminWorks,
    }
  }, [annotations, bookmarks, notes, readingHistory, discussions, readingProgress, tagMeta])

  const gistPush = useCallback(async () => {
    const config = gistSync.getSyncConfig()
    if (!config?.token) return
    if (lastSyncedRef.current && Date.now() - lastSyncedRef.current < 5000) {
      clearTimeout(syncTimerRef.current)
      syncTimerRef.current = setTimeout(() => { syncPushRef.current?.() }, 5000)
      return
    }
    try {
      setGistSyncStatus('syncing')
      setGistSyncError('')
      await gistSync.pushToGist(collectSyncData())
      lastSyncedRef.current = Date.now()
      setGistSyncStatus('synced')
    } catch (e) {
      console.warn('Gist push failed:', e)
      setGistSyncError(e.message || '同步失败')
      setGistSyncStatus('error')
    }
  }, [collectSyncData])

  useEffect(() => {
    syncPushRef.current = gistPush
  })

  const syncPullAndMerge = useCallback(async () => {
    const config = gistSync.getSyncConfig()
    if (!config?.token || !config?.gistId) return
    try {
      const remoteData = await gistSync.pullFromGist()
      if (!remoteData) return

      if (remoteData.annotations?.length) {
        setAnnotations(prev => {
          const map = new Map()
          prev.forEach(a => map.set(a.id, a))
          remoteData.annotations.forEach(a => { map.set(a.id, a) })
          return Array.from(map.values()).sort((a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        })
      }
      if (remoteData.bookmarks?.length) {
        setBookmarks(prev => {
          const map = new Map()
          prev.forEach(b => map.set(b.workId, b))
          remoteData.bookmarks.forEach(b => { map.set(b.workId, b) })
          return Array.from(map.values())
        })
      }
      if (remoteData.notes?.length) {
        setNotes(prev => {
          const map = new Map()
          prev.forEach(n => map.set(n.id, n))
          remoteData.notes.forEach(n => { map.set(n.id, n) })
          return Array.from(map.values())
        })
      }
      if (remoteData.history?.length) {
        setReadingHistory(prev => {
          const map = new Map()
          prev.forEach(h => map.set(h.workId, h))
          remoteData.history.forEach(h => { map.set(h.workId, h) })
          return Array.from(map.values()).sort((a, b) =>
            new Date(b.readAt).getTime() - new Date(a.readAt).getTime())
        })
      }
      if (remoteData.discussions?.length) {
        setDiscussions(prev => {
          const map = new Map()
          prev.forEach(d => map.set(d.id, d))
          remoteData.discussions.forEach(d => { map.set(d.id, d) })
          return Array.from(map.values()).sort((a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        })
      }
      if (remoteData.readingProgress) {
        setReadingProgress(prev => ({ ...remoteData.readingProgress, ...prev }))
      }
      if (remoteData.tagMeta) {
        setTagMeta(prev => ({ ...prev, ...remoteData.tagMeta }))
      }
      if (remoteData.adminWorks) {
        try {
          const remote = JSON.parse(remoteData.adminWorks)
          const localStr = localStorage.getItem('marx-admin-works')
          const local = localStr ? JSON.parse(localStr) : { works: {} }
          if (remote.works && Object.keys(remote.works).length) {
            const merged = { works: { ...remote.works, ...local.works } }
            localStorage.setItem('marx-admin-works', JSON.stringify(merged))
          }
        } catch {}
      }
      lastSyncedRef.current = Date.now()
      setGistSyncStatus('synced')
      setGistSyncError('')
    } catch (e) {
      console.warn('Gist pull failed:', e)
      setGistSyncError(e.message || '同步失败')
    }
  }, [setAnnotations, setBookmarks, setNotes, setReadingHistory, setDiscussions, setReadingProgress, setTagMeta])

  useEffect(() => {
    syncPullAndMerge()

    const pollInterval = setInterval(() => {
      const config = gistSync.getSyncConfig()
      if (config?.token && config?.gistId) {
        syncPullAndMerge()
      }
    }, 30000)

    const handleFocus = () => {
      const config = gistSync.getSyncConfig()
      if (config?.token && config?.gistId) {
        syncPullAndMerge()
      }
    }
    window.addEventListener('focus', handleFocus)

    return () => {
      clearInterval(pollInterval)
      window.removeEventListener('focus', handleFocus)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const config = gistSync.getSyncConfig()
    if (!config?.token) return
    clearTimeout(syncTimerRef.current)
    syncTimerRef.current = setTimeout(() => gistPush(), 3000)
    return () => clearTimeout(syncTimerRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [annotations, bookmarks, notes, readingHistory, discussions, readingProgress, tagMeta])

  useEffect(() => {
    const handleAdminChange = () => {
      const config = gistSync.getSyncConfig()
      if (!config?.token) return
      clearTimeout(syncTimerRef.current)
      syncTimerRef.current = setTimeout(() => gistPush(), 3000)
    }
    const handleStorage = (e) => {
      if (e.key === 'marx-admin-works') handleAdminChange()
    }
    window.addEventListener('marx-admin-works-changed', handleAdminChange)
    window.addEventListener('storage', handleStorage)
    return () => {
      window.removeEventListener('marx-admin-works-changed', handleAdminChange)
      window.removeEventListener('storage', handleStorage)
    }
  }, [gistPush])

  const ctx = useMemo(() => ({
    works, getWork,
    displayName,
    bookmarks, addBookmark, removeBookmark, isBookmarked,
    annotations, addAnnotation, updateAnnotation, removeAnnotation,
    toggleAnnotationLink, toggleFeaturedAnnotation,
    addReplyToAnnotation, removeReplyFromAnnotation,
    notes, addNote, removeNote,
    fontSize, setFontSize,
    darkMode, setDarkMode,
    readingHistory, addToHistory, removeHistoryEntry,
    discussions, addDiscussion, addReply, removeDiscussion, removeDiscussionReply,
    exportAnnotations, importAnnotations,
    syncPullAndMerge, gistSyncStatus, gistSyncError,
    readingProgress, setReadingProgress,
    tagMeta, updateTagMeta, renameTag, deleteTagMeta,
    getAnnotationTrash, restoreAnnotationTrash, purgeAnnotationTrash,
  }), [
    works, getWork,
    displayName,
    bookmarks, addBookmark, removeBookmark, isBookmarked,
    annotations, addAnnotation, updateAnnotation, removeAnnotation,
    toggleAnnotationLink, toggleFeaturedAnnotation,
    addReplyToAnnotation, removeReplyFromAnnotation,
    notes, addNote, removeNote,
    fontSize, setFontSize,
    darkMode, setDarkMode,
    readingHistory, addToHistory, removeHistoryEntry,
    discussions, addDiscussion, addReply, removeDiscussion, removeDiscussionReply,
    exportAnnotations, importAnnotations,
    syncPullAndMerge, gistSyncStatus, gistSyncError,
    readingProgress, setReadingProgress,
    tagMeta, updateTagMeta, renameTag, deleteTagMeta,
    getAnnotationTrash, restoreAnnotationTrash, purgeAnnotationTrash,
  ])

  return (
    <AppContext.Provider value={ctx}>
      {children}
    </AppContext.Provider>
  )
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
