import React, { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react'

const ADMIN_STORAGE_KEY = 'marx-admin-works'
const TRASH_STORAGE_KEY = 'marx-admin-trash'

const AdminContext = createContext(null)

function loadAdminData() {
  try {
    const raw = localStorage.getItem(ADMIN_STORAGE_KEY)
    if (!raw) return { works: {} }
    const parsed = JSON.parse(raw)
    if (parsed.works) return parsed
    // Migrate old format: { workId: {chapters:...} } -> { works: { workId: {...} } }
    return { works: parsed }
  } catch {
    return { works: {} }
  }
}

function saveAdminData(data) {
  localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(data))
  window.dispatchEvent(new CustomEvent('marx-admin-works-changed'))
}

function genId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8) }

let saveTimer = null
function debouncedSave(data) {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => saveAdminData(data), 300)
}

export function AdminProvider({ children }) {
  const [adminData, setAdminData] = useState(loadAdminData)
  const [adminMode, setAdminMode] = useState(false)

  const persist = (next) => {
    setAdminData(next)
    debouncedSave(next)
  }

  const update = (updater) => {
    setAdminData(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      debouncedSave(next)
      return next
    })
  }

  // Create a brand new work (from EPUB import or manual)
  const createWork = useCallback((meta) => {
    const id = genId()
    update(prev => {
      const next = { ...prev, works: { ...prev.works } }
      next.works[id] = {
        __isNew: true,
        id,
        title: meta.title || '未命名著作',
        author: meta.author || '',
        year: meta.year || new Date().getFullYear(),
        category: meta.category || '政治',
        cover: meta.cover || 'linear-gradient(135deg, #C41E3A, #8B0000)',
        description: meta.description || '',
        chapters: meta.chapters || {},
        epubSource: meta.epubSource || false,
        lastEdited: Date.now(),
      }
      return next
    })
    return id
  }, [])

  const updateWorkMeta = useCallback((workId, meta) => {
    update(prev => {
      const next = { ...prev, works: { ...prev.works } }
      const w = next.works[workId]
      if (w) {
        next.works[workId] = { ...w, ...meta, lastEdited: Date.now() }
      }
      return next
    })
  }, [])

  const deleteWork = useCallback((workId) => {
    update(prev => {
      const next = { ...prev, works: { ...prev.works } }
      delete next.works[workId]
      return next
    })
  }, [])

  // Chapter operations - works for both admin-created and existing works
  const ensureWork = (prev, workId) => {
    const works = { ...prev.works }
    if (!works[workId]) works[workId] = {}
    if (!works[workId].chapters) works[workId].chapters = {}
    return { ...prev, works }
  }

  const addChapter = useCallback((workId, chapterData) => {
    const cid = genId()
    update(prev => {
      const next = ensureWork(prev, workId)
      next.works[workId].chapters[cid] = {
        title: chapterData.title || '新章节',
        content: chapterData.content || '',
        parentId: chapterData.parentId || null,
        order: chapterData.order != null ? chapterData.order : Object.keys(next.works[workId].chapters).length,
        lastEdited: Date.now(),
      }
      return next
    })
    return cid
  }, [])

  const updateChapter = useCallback((workId, chapterId, chapterData) => {
    update(prev => {
      const next = ensureWork(prev, workId)
      next.works[workId].chapters[chapterId] = {
        ...(next.works[workId].chapters[chapterId] || {}),
        ...chapterData,
        lastEdited: Date.now(),
      }
      return next
    })
  }, [])

  const removeChapter = useCallback((workId, chapterId) => {
    update(prev => {
      const next = ensureWork(prev, workId)
      const chs = next.works[workId].chapters
      delete chs[chapterId]
      // Remove children too
      Object.keys(chs).forEach(cid => {
        if (chs[cid].parentId === chapterId) delete chs[cid]
      })
      return next
    })
  }, [])

  const setChapters = useCallback((workId, chapters) => {
    update(prev => {
      const next = ensureWork(prev, workId)
      const chs = {}
      chapters.forEach((ch, i) => {
        const cid = ch.id || `ch_${genId()}`
        chs[cid] = {
          title: ch.title || `第${i + 1}章`,
          content: ch.content || '',
          parentId: ch.parentId || null,
          order: ch.order != null ? ch.order : i,
          lastEdited: Date.now(),
        }
      })
      next.works[workId].chapters = chs
      return next
    })
  }, [])

  const importChaptersFromEpub = useCallback((workId, chapters) => {
    update(prev => {
      const next = ensureWork(prev, workId)
      if (!next.works[workId].__isNew) {
        next.works[workId] = { ...next.works[workId], __isNew: false }
      }
      chapters.forEach((ch, i) => {
        const cid = ch.id || `epub_${genId()}`
        next.works[workId].chapters[cid] = {
          title: ch.title || `第${i + 1}章`,
          content: ch.content || '',
          parentId: ch.parentId || null,
          order: ch.order != null ? ch.order : i,
          lastEdited: Date.now(),
        }
      })
      next.works[workId].epubSource = true
      return next
    })
  }, [])

  // ==================== Trash / Recycle Bin ====================
  const getTrash = useCallback(() => {
    try { return JSON.parse(localStorage.getItem(TRASH_STORAGE_KEY)) || [] }
    catch { return [] }
  }, [])

  const trashWork = useCallback((workId) => {
    update(prev => {
      const work = prev.works[workId]
      if (!work) return prev
      const trash = getTrash()
      trash.push({ ...work, id: workId, trashedAt: Date.now() })
      localStorage.setItem(TRASH_STORAGE_KEY, JSON.stringify(trash))
      const next = { ...prev, works: { ...prev.works } }
      delete next.works[workId]
      return next
    })
  }, [getTrash])

  const restoreWork = useCallback((workId) => {
    const trash = getTrash()
    const idx = trash.findIndex(w => w.id === workId)
    if (idx < 0) return false
    const work = trash[idx]
    trash.splice(idx, 1)
    localStorage.setItem(TRASH_STORAGE_KEY, JSON.stringify(trash))
    update(prev => {
      const next = { ...prev, works: { ...prev.works } }
      next.works[workId] = work
      return next
    })
    return true
  }, [getTrash])

  const purgeWork = useCallback((workId) => {
    const trash = getTrash()
    const filtered = trash.filter(w => w.id !== workId)
    localStorage.setItem(TRASH_STORAGE_KEY, JSON.stringify(filtered))
  }, [getTrash])

  // Get merged works list for AppContext
  const getAdminWorks = useCallback(() => {
    const aw = []
    Object.entries(adminData.works).forEach(([workId, w]) => {
      if (w.__isNew) {
        aw.push({
          ...w,
          id: workId,
          _isAdmin: true,
          chapters: Object.entries(w.chapters || {}).map(([id, data]) => ({
            id,
            title: data.title || id,
            content: data.content || '',
            parentId: data.parentId || null,
            order: data.order || 0,
          })).sort((a, b) => a.order - b.order),
        })
      }
    })
    return aw
  }, [adminData])

  const getWorkOverride = useCallback((workId) => {
    return adminData.works[workId] || null
  }, [adminData])

  const getMergedWork = useCallback((workId, defaultWork) => {
    const override = adminData.works[workId]
    if (!override) return defaultWork

    if (override.__isNew) {
      return {
        ...override,
        id: workId,
        chapters: Object.entries(override.chapters || {}).map(([id, data]) => ({
          id,
          title: data.title || id,
          content: data.content || '',
          parentId: data.parentId || null,
          order: data.order || 0,
        })).sort((a, b) => a.order - b.order),
        hasAdminOverride: true,
      }
    }

    if (!override.chapters || !Object.keys(override.chapters).length) {
      if (override.title || override.description || override.category || override.tags) {
        return {
          ...defaultWork,
          title: override.title || defaultWork.title,
          description: override.description !== undefined ? override.description : defaultWork.description,
          category: override.category || defaultWork.category,
          tags: override.tags || defaultWork.tags || [],
          hasAdminOverride: true,
        }
      }
      return defaultWork
    }

    const mergedChapters = {}
    if (defaultWork?.chapters) {
      defaultWork.chapters.forEach(ch => {
        mergedChapters[ch.id] = { title: ch.title, content: ch.content, parentId: null, order: 0 }
      })
    }
    Object.entries(override.chapters).forEach(([cid, data]) => {
      if (mergedChapters[cid]) {
        mergedChapters[cid] = { ...mergedChapters[cid], ...data }
      } else {
        mergedChapters[cid] = { title: data.title || cid, content: data.content || '', parentId: data.parentId || null, order: data.order || 0 }
      }
    })
    return {
      ...defaultWork,
      title: override.title || defaultWork.title,
      description: override.description !== undefined ? override.description : defaultWork.description,
      category: override.category || defaultWork.category,
      tags: override.tags || defaultWork.tags || [],
      chapters: Object.entries(mergedChapters)
        .map(([id, data]) => ({ id, ...data }))
        .sort((a, b) => a.order - b.order),
      hasAdminOverride: true,
    }
  }, [adminData])

  const ctx = useMemo(() => ({
      adminData,
      adminMode,
      setAdminMode,
      createWork,
      updateWorkMeta,
      deleteWork,
      addChapter,
      updateChapter,
      removeChapter,
      setChapters,
      importChaptersFromEpub,
      getAdminWorks,
      getWorkOverride,
      getMergedWork,
      getTrash, trashWork, restoreWork, purgeWork,
  }), [
      adminData,
      adminMode,
      createWork,
      updateWorkMeta,
      deleteWork,
      addChapter,
      updateChapter,
      removeChapter,
      setChapters,
      importChaptersFromEpub,
      getAdminWorks,
      getWorkOverride,
      getMergedWork,
      getTrash, trashWork, restoreWork, purgeWork,
  ])

  return (
    <AdminContext.Provider value={ctx}>
      {children}
    </AdminContext.Provider>
  )
}

export function useAdmin() {
  const ctx = useContext(AdminContext)
  if (!ctx) throw new Error('useAdmin must be used within AdminProvider')
  return ctx
}
