import React, { createContext, useContext, useMemo, useEffect } from 'react'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { useAuth } from './AuthContext'
import { useAdmin } from './AdminContext'
import defaultWorks from '../data/works'

const AppContext = createContext(null)

function useUserScopedStorage(key, initialValue) {
  const { session } = useAuth()
  const uid = session?.userId || 'guest'
  return useLocalStorage(`marx-${uid}-${key}`, initialValue)
}

export function AppProvider({ children }) {
  const { currentUser } = useAuth()
  const { getMergedWork, getAdminWorks } = useAdmin()

  const [bookmarks, setBookmarks] = useUserScopedStorage('bookmarks', [])
  const [annotations, setAnnotations] = useUserScopedStorage('annotations', [])
  const [notes, setNotes] = useUserScopedStorage('notes', [])
  const [fontSize, setFontSize] = useUserScopedStorage('fontsize', 18)
  const [darkMode, setDarkMode] = useLocalStorage('marx-darkmode', false)
  const [readingHistory, setReadingHistory] = useUserScopedStorage('history', [])
  const [discussions, setDiscussions] = useLocalStorage('marx-global-discussions', [])

  const displayName = currentUser?.nickname || '同志'

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
  }, [darkMode])

  const works = useMemo(() => {
    const adminWorks = getAdminWorks()
    const merged = defaultWorks.map(w => getMergedWork(w.id, w))
    return [...adminWorks, ...merged]
  }, [getMergedWork, getAdminWorks])

  const getWork = (id) => works.find(w => w.id === id)

  const addBookmark = (workId, chapterId, progress) => {
    setBookmarks(prev => {
      const idx = prev.findIndex(b => b.workId === workId)
      if (idx >= 0) {
        const next = [...prev]
        next[idx] = { workId, chapterId, progress, updatedAt: new Date().toISOString() }
        return next
      }
      return [...prev, { workId, chapterId, progress, updatedAt: new Date().toISOString() }]
    })
  }

  const removeBookmark = (workId) => {
    setBookmarks(prev => prev.filter(b => b.workId !== workId))
  }

  const isBookmarked = (workId) => bookmarks.some(b => b.workId === workId)

  const addAnnotation = (workId, chapterId, selectedText, comment, tags = []) => {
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
  }

  const updateAnnotation = (id, updates) => {
    setAnnotations(prev => prev.map(a =>
      a.id === id ? { ...a, ...updates, updatedAt: new Date().toISOString() } : a
    ))
  }

  const removeAnnotation = (id) => {
    setAnnotations(prev => {
      const filtered = prev.filter(a => a.id !== id)
      return filtered.map(a => ({
        ...a,
        linkedAnnotationIds: a.linkedAnnotationIds.filter(lid => lid !== id)
      }))
    })
  }

  const toggleAnnotationLink = (idA, idB) => {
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
  }

  const addReplyToAnnotation = (annotationId, content, parentReplyId = null) => {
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
  }

  const removeReplyFromAnnotation = (annotationId, replyId) => {
    setAnnotations(prev => prev.map(a => {
      if (a.id === annotationId) {
        return {
          ...a,
          replies: a.replies.filter(r => r.id !== replyId && r.parentReplyId !== replyId)
        }
      }
      return a
    }))
  }

  const addNote = (workId, chapterId, content) => {
    setNotes(prev => [...prev, {
      id: Date.now().toString(),
      workId, chapterId, content,
      createdAt: new Date().toISOString()
    }])
  }

  const removeNote = (id) => {
    setNotes(prev => prev.filter(n => n.id !== id))
  }

  const addToHistory = (workId, chapterId) => {
    setReadingHistory(prev => {
      const filtered = prev.filter(h => h.workId !== workId)
      return [{ workId, chapterId, readAt: new Date().toISOString() }, ...filtered].slice(0, 50)
    })
  }

  const addDiscussion = (title, content) => {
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
  }

  const addReply = (discussionId, content) => {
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
  }

  return (
    <AppContext.Provider value={{
        works, getWork,
        displayName,
      bookmarks, addBookmark, removeBookmark, isBookmarked,
      annotations, addAnnotation, updateAnnotation, removeAnnotation,
      toggleAnnotationLink,
      addReplyToAnnotation, removeReplyFromAnnotation,
      notes, addNote, removeNote,
      fontSize, setFontSize,
      darkMode, setDarkMode,
      readingHistory, addToHistory,
      discussions, addDiscussion, addReply,
    }}>
      {children}
    </AppContext.Provider>
  )
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
