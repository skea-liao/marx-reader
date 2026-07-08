import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { Typography, Drawer, List, ListItemButton, ListItemText, IconButton, Chip, Box, Button, Badge, TextField, InputAdornment, useMediaQuery, Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions, Select, MenuItem, FormControl, InputLabel } from '@mui/material'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import BookmarkIcon from '@mui/icons-material/Bookmark'
import BookmarkBorderIcon from '@mui/icons-material/BookmarkBorder'
import TocIcon from '@mui/icons-material/Toc'
import CreateIcon from '@mui/icons-material/Create'
import NotesIcon from '@mui/icons-material/Notes'
import CloseIcon from '@mui/icons-material/Close'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import RemoveIcon from '@mui/icons-material/Remove'
import AddIcon from '@mui/icons-material/Add'
import LightModeIcon from '@mui/icons-material/LightMode'
import DarkModeIcon from '@mui/icons-material/DarkMode'
import SearchIcon from '@mui/icons-material/Search'
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp'
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import EditIcon from '@mui/icons-material/Edit'
import DeleteIcon from '@mui/icons-material/Delete'
import PlaylistAddIcon from '@mui/icons-material/PlaylistAdd'
import { useApp, ANNOTATION_TYPES } from '../store/AppContext'
import { useAdmin } from '../store/AdminContext'
import AnnotationDetail from '../components/AnnotationDetail'
import AnnotationLinkDialog from '../components/AnnotationLinkDialog'

const TYPE_KEYS = Object.keys(ANNOTATION_TYPES)

function HighlightedParagraph({ text, annotations, searchKeyword, currentSearchIdx, onAnnotationClick }) {
  let parts = [{ text, isAnnotated: false }]

  // Apply annotations first
  annotations.forEach(ann => {
    const next = []
    parts.forEach(part => {
      if (part.isAnnotated) { next.push(part); return }
      const idx = part.text.indexOf(ann.selectedText)
      if (idx === -1) { next.push(part) }
      else {
        if (idx > 0) next.push({ text: part.text.slice(0, idx), isAnnotated: false })
        const typeInfo = ANNOTATION_TYPES[ann.annType] || ANNOTATION_TYPES.general
        next.push({ text: ann.selectedText, isAnnotated: true, annotationId: ann.id, comment: ann.comment, typeInfo })
        const rest = part.text.slice(idx + ann.selectedText.length)
        if (rest) next.push({ text: rest, isAnnotated: false })
      }
    })
    parts = next
  })

  // Overlay search highlights on non-annotated parts
  if (searchKeyword && searchKeyword.trim()) {
    const kw = searchKeyword.trim().toLowerCase()
    const searchParts = []
    parts.forEach(part => {
      if (part.isAnnotated) { searchParts.push(part); return }
      const lower = part.text.toLowerCase()
      let start = 0
      while (start < part.text.length) {
        const idx = lower.indexOf(kw, start)
        if (idx === -1) {
          searchParts.push({ text: part.text.slice(start), isAnnotated: false })
          break
        }
        if (idx > start) searchParts.push({ text: part.text.slice(start, idx), isAnnotated: false })
        searchParts.push({ text: part.text.slice(idx, idx + kw.length), isSearchMatch: true })
        start = idx + kw.length
      }
    })
    parts = searchParts
  }

  return (
    <p className="mb-3" style={{ fontFamily: '"Noto Serif SC", serif', lineHeight: 1.9 }}>
      {parts.map((part, i) => {
        if (part.isSearchMatch) {
          return (
            <mark key={i} style={{ backgroundColor: 'rgba(255,152,0,0.35)', borderRadius: 2, padding: '0 1px' }}>
              {part.text}
            </mark>
          )
        }
        if (part.isAnnotated) {
          return (
            <mark key={i} data-annotation-id={part.annotationId} onClick={() => onAnnotationClick(part.annotationId)} className="cursor-pointer"
              style={{ backgroundColor: part.typeInfo.color, borderBottom: `2px solid ${part.typeInfo.border}`, padding: '0 2px', borderRadius: 2, transition: 'background 0.15s' }}
              title={part.comment?.slice(0, 100) || '点击查看批注'}>
              {part.text}
            </mark>
          )
        }
        return <React.Fragment key={i}>{part.text}</React.Fragment>
      })}
    </p>
  )
}

export default function Read() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const annotationJumpTarget = searchParams.get('annotation')
  const { addBookmark, removeBookmark, isBookmarked, annotations, addAnnotation, fontSize, setFontSize, addToHistory, addNote, getWork, darkMode, setDarkMode, readingProgress, setReadingProgress } = useApp()
  const { adminMode, updateChapter, removeChapter, addChapter } = useAdmin()
  const work = getWork(id)
  const bookmarked = isBookmarked(id)
  const contentRef = useRef(null)
  const searchInputRef = useRef(null)
  const popoverTextareaRef = useRef(null)

  const iconColor = darkMode ? '#aaa' : '#2C1810'
  const goldColor = '#D4A843'

  const allChapters = work?.chapters || []

  const chapterTree = useMemo(() => {
    const buildTree = (parentId) => {
      return allChapters
        .filter(c => (c.parentId || null) === (parentId || null))
        .sort((a, b) => (a.order || 0) - (b.order || 0))
        .map(c => ({ ...c, children: buildTree(c.id) }))
    }
    return buildTree(null)
  }, [allChapters])

  const collectAllIds = (nodes) => {
    const ids = {}
    nodes.forEach(n => {
      if (n.children && n.children.length > 0) ids[n.id] = true
      Object.assign(ids, collectAllIds(n.children))
    })
    return ids
  }

  const handleTocExpandAll = () => setCollapsedToc({})
  const handleTocCollapseAll = () => setCollapsedToc(collectAllIds(chapterTree))

  const [tocOpen, setTocOpen] = useState(false)
  const [collapsedToc, setCollapsedToc] = useState({})
  const [currentChapter, setCurrentChapter] = useState('')
  const [currentChapterIdx, setCurrentChapterIdx] = useState(0)
  const [scrollProgress, setScrollProgress] = useState(0)
  const [annotationSidebar, setAnnotationSidebar] = useState(false)
  const [showPopover, setShowPopover] = useState(false)
  const [popoverStyle, setPopoverStyle] = useState({})
  const [selText, setSelText] = useState('')
  const [popComment, setPopComment] = useState('')
  const [popTagInput, setPopTagInput] = useState('')
  const [popTags, setPopTags] = useState([])
  const [popType, setPopType] = useState('general')
  const [detailAnnotation, setDetailAnnotation] = useState(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [linkOpen, setLinkOpen] = useState(false)
  const [noteOpen, setNoteOpen] = useState(false)
  const [noteText, setNoteText] = useState('')
  const [toolbarVisible, setToolbarVisible] = useState(false)
  const isDesktop = useMediaQuery('(min-width:1024px)')

  // Chapter editor state
  const [chapterEditOpen, setChapterEditOpen] = useState(false)
  const [chapterEditData, setChapterEditData] = useState({ chapterId: '', title: '', content: '', isNew: false, parentId: '' })
  const [chapterDeleteId, setChapterDeleteId] = useState(null)

  const handleOpenChapterEdit = (ch, isNew) => {
    setChapterEditData({
      chapterId: ch?.id || '',
      title: ch?.title || '',
      content: ch?.content || '',
      isNew,
      parentId: ch?.parentId || '',
    })
    setChapterEditOpen(true)
  }

  const handleSaveChapter = () => {
    if (!chapterEditData.title.trim()) return
    const data = {
      title: chapterEditData.title.trim(),
      content: chapterEditData.content,
      parentId: chapterEditData.parentId || null,
    }
    if (chapterEditData.isNew) {
      addChapter(work.id, data)
    } else {
      updateChapter(work.id, chapterEditData.chapterId, data)
    }
    setChapterEditOpen(false)
  }

  const handleDeleteChapter = () => {
    if (chapterDeleteId) {
      removeChapter(work.id, chapterDeleteId)
      setChapterDeleteId(null)
    }
  }

  // Search state
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchIdx, setSearchIdx] = useState(0)
  const searchRefMap = useRef(new Map())

  useEffect(() => {
    if (work) addToHistory(work.id, work.id)
  }, [id])

  // Restore reading progress
  useEffect(() => {
    if (!work) return
    const saved = readingProgress[work.id]
    if (saved !== undefined && saved > 0) {
      setTimeout(() => {
        window.scrollTo({ top: saved, behavior: 'instant' })
      }, 200)
    }
  }, [id])

  // Auto-scroll to annotation when arriving with ?annotation=<id>
  useEffect(() => {
    if (!annotationJumpTarget || !work) return
    let cancelled = false
    let attempts = 0
    const maxAttempts = 30

    const tryScroll = () => {
      if (cancelled) return
      const el = document.querySelector(`mark[data-annotation-id="${annotationJumpTarget}"]`)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        el.style.transition = 'box-shadow 0.3s'
        el.style.boxShadow = '0 0 0 4px rgba(212,168,67,0.5)'
        setTimeout(() => { if (el) el.style.boxShadow = '' }, 2000)
        return
      }
      attempts++
      if (attempts < maxAttempts) {
        requestAnimationFrame(tryScroll)
      }
    }
    setTimeout(tryScroll, 100)

    return () => { cancelled = true }
  }, [annotationJumpTarget, work?.id])

  // Save reading progress on scroll + track chapter
  useEffect(() => {
    if (!work) return
    let timer
    const onScroll = () => {
      const scrollY = window.scrollY
      const docH = document.documentElement.scrollHeight - window.innerHeight
      const pct = docH > 0 ? Math.min(Math.round((scrollY / docH) * 100), 100) : 0
      setScrollProgress(pct)

      clearTimeout(timer)
      timer = setTimeout(() => {
        setReadingProgress(prev => ({ ...prev, [work.id]: scrollY }))
      }, 500)

      // Track current chapter
      for (let i = allChapters.length - 1; i >= 0; i--) {
        const el = document.getElementById(`ch-${allChapters[i].id}`)
        if (el && el.getBoundingClientRect().top <= 120) {
          setCurrentChapter(allChapters[i].title)
          setCurrentChapterIdx(i)
          return
        }
      }
      setCurrentChapter(work.title)
      setCurrentChapterIdx(0)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      clearTimeout(timer)
    }
  }, [work?.id, setReadingProgress, allChapters])

  const workAnnotations = useMemo(() =>
    annotations.filter(a => a.workId === work?.id),
    [annotations, work]
  )

  // Search logic
  const searchResults = useMemo(() => {
    if (!searchQuery.trim() || !allChapters.length) return []
    const kw = searchQuery.trim().toLowerCase()
    const results = []
    allChapters.forEach(ch => {
      const content = ch.content || ''
      const lower = content.toLowerCase()
      let idx = 0
      while ((idx = lower.indexOf(kw, idx)) !== -1) {
        results.push({ chapterId: ch.id, chapterTitle: ch.title, position: idx, keyword: searchQuery.trim() })
        idx += kw.length
      }
    })
    return results
  }, [searchQuery, allChapters])

  useEffect(() => {
    setSearchIdx(0)
  }, [searchQuery])

  const navigateSearch = (dir) => {
    if (!searchResults.length || !searchOpen) return
    const newIdx = searchIdx + dir
    if (newIdx < 0 || newIdx >= searchResults.length) return
    setSearchIdx(newIdx)
    const chId = searchResults[newIdx].chapterId
    const el = document.getElementById(`ch-${chId}`)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  // Global keyboard shortcut
  useEffect(() => {
    const onKeyDown = (e) => {
      // Don't interfere with text input
      const tag = document.activeElement?.tagName
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable

      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault()
        setSearchOpen(true)
        setTimeout(() => searchInputRef.current?.focus(), 100)
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'g' && searchOpen) {
        e.preventDefault()
        navigateSearch(e.shiftKey ? -1 : 1)
      }

      if (isInput) return

      // / opens search
      if (e.key === '/') {
        e.preventDefault()
        setSearchOpen(true)
        setTimeout(() => searchInputRef.current?.focus(), 100)
      }

      // Escape closes panels
      if (e.key === 'Escape') {
        if (searchOpen) { setSearchOpen(false); setSearchQuery(''); return }
        if (tocOpen) { setTocOpen(false); return }
        if (annotationSidebar) { setAnnotationSidebar(false); return }
        if (showPopover) { setShowPopover(false); return }
        if (noteOpen) { setNoteOpen(false); return }
        if (detailOpen) { setDetailOpen(false); return }
      }

      // b toggles bookmark
      if (e.key === 'b') {
        e.preventDefault()
        if (bookmarked) removeBookmark(work.id)
        else addBookmark(work.id, work.id, 0)
      }

      // t toggles table of contents
      if (e.key === 't') {
        e.preventDefault()
        setTocOpen(v => !v)
      }

      // j/k chapter navigation
      if (e.key === 'j') {
        e.preventDefault()
        const nextIdx = Math.min(currentChapterIdx + 1, allChapters.length - 1)
        const el = document.getElementById(`ch-${allChapters[nextIdx]?.id}`)
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
      if (e.key === 'k') {
        e.preventDefault()
        const prevIdx = Math.max(currentChapterIdx - 1, 0)
        const el = document.getElementById(`ch-${allChapters[prevIdx]?.id}`)
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [searchOpen, searchIdx, searchResults.length, tocOpen, annotationSidebar, showPopover, noteOpen, detailOpen, bookmarked, currentChapterIdx, allChapters, work, addBookmark, removeBookmark])

  const toggleToolbar = useCallback(() => {
    setToolbarVisible(v => !v)
  }, [])

  const handleContentClick = useCallback((e) => {
    if (e.target.tagName === 'MARK') return
    toggleToolbar()
  }, [toggleToolbar])

  useEffect(() => {
    function onPointerUp(e) {
      setTimeout(() => {
        const sel = window.getSelection()
        if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return
        const text = sel.toString().trim()
        if (text.length < 1) return
        const range = sel.getRangeAt(0)
        if (contentRef.current && !contentRef.current.contains(range.commonAncestorContainer)) return
        const rect = range.getBoundingClientRect()
        if (!rect || (rect.width === 0 && rect.height === 0)) return

        setSelText(text)
        setPopComment('')
        setPopTags([])
        setPopTagInput('')
        setPopType('general')
        setPopoverStyle({
          position: 'fixed',
          left: Math.max(8, Math.min(rect.left + rect.width / 2 - 175, window.innerWidth - 370)),
          top: Math.min(rect.bottom + 12, window.innerHeight - 440),
          zIndex: 1300,
        })
        setShowPopover(true)
      }, 20)
    }

    function blockContextMenu(e) {
      if (contentRef.current && contentRef.current.contains(e.target)) {
        e.preventDefault()
      }
    }

    document.addEventListener('mouseup', onPointerUp)
    document.addEventListener('touchend', onPointerUp)
    document.addEventListener('contextmenu', blockContextMenu)
    return () => {
      document.removeEventListener('mouseup', onPointerUp)
      document.removeEventListener('touchend', onPointerUp)
      document.removeEventListener('contextmenu', blockContextMenu)
    }
  }, [])

  const handleSubmitAnnotation = () => {
    if (!selText || !work) return
    const ann = addAnnotation(work.id, work.id, selText, popComment, popTags, popType)
    window.getSelection()?.removeAllRanges()
    setShowPopover(false)
    setSelText('')
    setTimeout(() => { setDetailAnnotation(ann); setDetailOpen(true) }, 100)
  }

  const handleClosePopover = useCallback(() => {
    setShowPopover(false)
    setSelText('')
    window.getSelection()?.removeAllRanges()
  }, [])

  useEffect(() => {
    if (!showPopover) return
    function onKeyDown(e) { if (e.key === 'Escape') handleClosePopover() }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [showPopover, handleClosePopover])

  useEffect(() => {
    if (showPopover) {
      setTimeout(() => popoverTextareaRef.current?.focus({ preventScroll: true }), 50)
    }
  }, [showPopover])

  const handleAddNote = () => {
    if (!noteText.trim() || !work) return
    addNote(work.id, work.id, noteText.trim())
    setNoteText('')
    setNoteOpen(false)
    setToolbarVisible(true)
  }

  const handleOpenDetail = (annId) => {
    const ann = workAnnotations.find(a => a.id === annId) || annotations.find(a => a.id === annId)
    if (ann) { setDetailAnnotation(ann); setDetailOpen(true) }
  }

  const handleAddTag = () => {
    const t = popTagInput.trim()
    if (t && !popTags.includes(t)) { setPopTags(prev => [...prev, t]) }
    setPopTagInput('')
  }

  const scrollToChapter = (chapterId) => {
    setTocOpen(false)
    setToolbarVisible(true)
    setTimeout(() => {
      const el = document.getElementById(`ch-${chapterId}`)
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 150)
  }

  if (!work) {
    return (
      <div className="mx-auto px-4 lg:px-12 py-16 text-center">
        <Typography sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 20, color: '#8B0000' }}>著作未找到</Typography>
        <Button onClick={() => navigate('/library')} sx={{ mt: 2, fontFamily: '"Noto Serif SC", serif', color: '#C41E3A' }}>返回书库</Button>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-marx-warm">
      {/* ============ Minimal Top Bar ============ */}
      <div className="fixed top-0 left-0 lg:left-[240px] right-0 z-40 backdrop-blur-sm bg-marx-warm/90 border-b border-marx-dim/30">
        <div className="h-1 bg-marx-dim/20">
          <div className="h-full bg-marx-red transition-all duration-300 ease-out"
            style={{ width: `${scrollProgress}%` }} />
        </div>
        <div className="mx-auto px-4 lg:px-12 h-11 flex items-center gap-3">
          <IconButton size="small" onClick={() => navigate(-1)} sx={{ color: darkMode ? '#aaa' : '#8B0000' }}>
            <ArrowBackIcon fontSize="small" />
          </IconButton>
          <Typography variant="body2" noWrap
            sx={{ flex: 1, fontFamily: '"Noto Serif SC", serif', fontWeight: 600, color: '#2C1810', opacity: 0.7 }}>
            {currentChapter || work.title}
          </Typography>
          <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#C41E3A', opacity: 0.6, minWidth: 36, textAlign: 'right' }}>
            {scrollProgress}%
          </Typography>
          <IconButton size="small" onClick={() => { setSearchOpen(true); setTimeout(() => searchInputRef.current?.focus(), 100) }} sx={{ color: darkMode ? '#aaa' : '#8B0000', opacity: 0.6 }}>
            <SearchIcon fontSize="small" />
          </IconButton>
          <IconButton size="small" onClick={() => setTocOpen(true)} sx={{ color: darkMode ? '#aaa' : '#8B0000', opacity: 0.6 }}>
            <TocIcon fontSize="small" />
          </IconButton>
          <IconButton size="small"
            onClick={() => {
              const msg = [
                '键盘快捷键:',
                '/  打开搜索',
                'Esc  关闭面板',
                'b  添加/取消书签',
                't  目录',
                'j  下一章',
                'k  上一章',
                'Ctrl+F  全文搜索',
              ].join('  ·  ')
              alert(msg)
            }}
            sx={{ color: darkMode ? '#aaa' : '#8B0000', opacity: 0.5, fontSize: 12, p: 0.5 }}>
            ?
          </IconButton>
        </div>
      </div>

      {/* ============ Search Bar ============ */}
      {searchOpen && (
        <div className="fixed top-12 left-0 lg:left-[240px] right-0 z-40 bg-white/95 backdrop-blur-sm border-b border-marx-dim/20 px-4 py-2">
          <div className="mx-auto px-4 lg:px-12 py-8 flex items-center gap-2">
            <TextField
              inputRef={searchInputRef}
              size="small"
              fullWidth
              autoFocus
              placeholder="搜索全书..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') navigateSearch(e.shiftKey ? -1 : 1)
                if (e.key === 'Escape') { setSearchOpen(false); setSearchQuery('') }
              }}
              InputProps={{
                startAdornment: <InputAdornment position="start"><SearchIcon sx={{ fontSize: 18, color: '#999' }} /></InputAdornment>,
                sx: { fontFamily: '"Noto Serif SC", serif', fontSize: 14 },
              }}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />
            {searchQuery && (
              <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5, whiteSpace: 'nowrap', minWidth: 50 }}>
                {searchResults.length > 0 ? `${searchIdx + 1}/${searchResults.length}` : '0'}
              </Typography>
            )}
            <IconButton size="small" onClick={() => navigateSearch(-1)} disabled={!searchResults.length}
              sx={{ color: darkMode ? '#888' : '#8B0000' }}>
              <KeyboardArrowUpIcon fontSize="small" />
            </IconButton>
            <IconButton size="small" onClick={() => navigateSearch(1)} disabled={!searchResults.length}
              sx={{ color: darkMode ? '#888' : '#8B0000' }}>
              <KeyboardArrowDownIcon fontSize="small" />
            </IconButton>
            <IconButton size="small" onClick={() => { setSearchOpen(false); setSearchQuery('') }} sx={{ color: darkMode ? '#888' : '#8B0000' }}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </div>
        </div>
      )}

      {/* ============ Content Area ============ */}
      <div className={`${searchOpen ? 'pt-24' : 'pt-14'} pb-20 lg:flex lg:items-start lg:gap-0`}>

        {/* Desktop TOC Panel */}
        <aside className="hidden lg:block w-[200px] flex-shrink-0 sticky top-14 self-start">
          <div className="overflow-y-auto max-h-[calc(100vh-3.5rem)] p-3 bg-[#FDF8F0] border-r border-marx-dim/20">
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
              <Typography variant="subtitle2" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', fontWeight: 700, flex: 1 }}>
                目录
              </Typography>
              <Box sx={{ display: 'flex', gap: 0.3 }}>
                <IconButton size="small" onClick={handleTocExpandAll} title="全部展开"
                  sx={{ p: 0.3, color: '#8B0000', '&:hover': { color: '#C41E3A' } }}>
                  <ExpandLessIcon sx={{ fontSize: 16 }} />
                </IconButton>
                <IconButton size="small" onClick={handleTocCollapseAll} title="全部折叠"
                  sx={{ p: 0.3, color: '#8B0000', '&:hover': { color: '#C41E3A' } }}>
                  <ExpandMoreIcon sx={{ fontSize: 16 }} />
                </IconButton>
              </Box>
            </Box>
            <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5, display: 'block', mb: 1 }}>
              {work.title} · {work.author}
            </Typography>
            <List disablePadding>
              {(() => {
                const TocItem = ({ node, depth }) => {
                  const hasChildren = node.children && node.children.length > 0
                  const isCollapsed = collapsedToc[node.id]
                  return (
                    <React.Fragment key={node.id}>
                      <ListItemButton
                        onClick={() => scrollToChapter(node.id)}
                        sx={{
                          pl: depth * 1.5, py: 0.4, borderRadius: 0.5, mb: 0.15,
                          '&:hover': { bgcolor: '#F5F0E8' },
                          borderLeft: '3px solid transparent',
                        }}>
                        {hasChildren ? (
                          <IconButton size="small" onClick={(e) => { e.stopPropagation(); setCollapsedToc(prev => ({ ...prev, [node.id]: !prev[node.id] })) }}
                            sx={{ mr: 0.25, p: 0, color: '#8B0000' }}>
                            {isCollapsed ? <ExpandMoreIcon sx={{ fontSize: 14 }} /> : <ExpandLessIcon sx={{ fontSize: 14 }} />}
                          </IconButton>
                        ) : (
                          <Box sx={{ width: 16, mr: 0.25 }} />
                        )}
                        <ListItemText primary={node.title}
                          primaryTypographyProps={{
                            fontFamily: '"Noto Serif SC", serif',
                            fontSize: depth > 0 ? 11 : 12,
                            sx: { color: depth > 0 ? '#555' : '#2C1810', fontWeight: (!hasChildren || depth > 0) ? 400 : 600 }
                          }} />
                      </ListItemButton>
                      {hasChildren && !isCollapsed && node.children.map(child => (
                        <TocItem key={child.id} node={child} depth={depth + 1} />
                      ))}
                    </React.Fragment>
                  )
                }
                return chapterTree.map(node => <TocItem key={node.id} node={node} depth={0} />)
              })()}
            </List>
          </div>
        </aside>

        {/* Content Column */}
        <div className="flex-1 min-w-0 px-4">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-8 text-xs text-marx-ink/30 font-serif tracking-widest">
              {work.author} · {work.year || ''}
            </div>

            <article ref={contentRef} className="reader-content bg-marx-paper rounded-lg p-8 md:p-12 shadow-sm cursor-default"
              style={{ minHeight: '60vh' }}
              onClick={handleContentClick}
              onContextMenu={(e) => e.preventDefault()}>

              <h1 className="font-serif text-marx-darkred text-2xl text-center mb-10 pb-6 border-b border-marx-dim/50">
                {work.title}
              </h1>

              <div className="reader-content" style={{ fontSize: `${fontSize}px` }}>
                {allChapters.map((ch, ci) => {
                  const paragraphs = ch.content?.split('\n\n') || []
                  return (
                    <div key={ch.id} id={`ch-${ch.id}`}>
                      {allChapters.length > 1 && ch.title && (
                        <div className="relative group">
                          <h2 className="font-serif text-marx-darkred text-xl text-center mt-12 mb-6 pb-4 border-b border-marx-dim/30" style={{ fontFamily: '"Noto Serif SC", serif' }}>
                            {ch.title}
                          </h2>
                          {adminMode && (
                            <div className="absolute right-0 top-0 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <IconButton size="small" onClick={() => handleOpenChapterEdit(ch, false)}
                                sx={{ color: '#C41E3A', p: 0.5 }}>
                                <EditIcon sx={{ fontSize: 16 }} />
                              </IconButton>
                              <IconButton size="small" onClick={() => setChapterDeleteId(ch.id)}
                                sx={{ color: '#999', p: 0.5 }}>
                                <DeleteIcon sx={{ fontSize: 16 }} />
                              </IconButton>
                            </div>
                          )}
                        </div>
                      )}
                      {paragraphs.map((para, i) => (
                        <HighlightedParagraph key={i} text={para}
                          annotations={workAnnotations.filter(a => para.includes(a.selectedText))}
                          searchKeyword={searchQuery}
                          fontSize={fontSize} onAnnotationClick={handleOpenDetail} />
                      ))}
                    </div>
                  )
                })}
                {adminMode && (
                  <div className="text-center mt-8 pt-4 border-t border-dashed border-marx-dim/50">
                    <Button
                      startIcon={<PlaylistAddIcon />}
                      onClick={() => handleOpenChapterEdit(null, true)}
                      variant="outlined"
                      size="small"
                      sx={{
                        fontFamily: '"Noto Serif SC", serif',
                        color: '#C41E3A',
                        borderColor: '#C41E3A',
                        '&:hover': { borderColor: '#8B0000', bgcolor: 'rgba(196,30,58,0.04)' },
                      }}>
                      新增章节
                    </Button>
                  </div>
                )}
              </div>
            </article>
          </div>
        </div>

        {/* Desktop Annotations Panel */}
        <aside className="hidden lg:block w-[240px] flex-shrink-0 sticky top-14 self-start">
          <div className="overflow-y-auto max-h-[calc(100vh-3.5rem)] p-3 bg-[#FDF8F0] border-l border-marx-dim/20">
            <Typography variant="subtitle2" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: 1, fontWeight: 700 }}>
              全部批注
            </Typography>
            <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5, display: 'block', mb: 2 }}>
              共 {workAnnotations.length} 条
            </Typography>
            {workAnnotations.length === 0 ? (
              <Typography variant="body2" sx={{ color: '#2C1810', opacity: 0.4, fontFamily: '"Noto Serif SC", serif', textAlign: 'center', mt: 4, fontSize: 12 }}>
                选中正文文字即可创建批注
              </Typography>
            ) : (
              workAnnotations.map(ann => {
                const typeInfo = ANNOTATION_TYPES[ann.annType] || ANNOTATION_TYPES.general
                return (
                  <Box key={ann.id} onClick={() => handleOpenDetail(ann.id)}
                    sx={{ p: 1.5, mb: 1.5, bgcolor: 'white', borderRadius: 1, cursor: 'pointer', borderLeft: `3px solid ${typeInfo.border}`,
                      '&:hover': { borderColor: '#D4A843', bgcolor: '#FFF5E8' } }}>
                    <div className="flex items-center gap-1 mb-0.5">
                      <span style={{ fontFamily: '"Noto Serif SC", serif', fontSize: 10, background: typeInfo.color, color: typeInfo.border, padding: '0 6px', borderRadius: 10 }}>{typeInfo.label}</span>
                    </div>
                    <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', fontStyle: 'italic', display: 'block', mb: 0.5 }}>
                      "{ann.selectedText?.slice(0, 40)}{ann.selectedText?.length > 40 ? '...' : ''}"
                    </Typography>
                    <Typography variant="caption" sx={{ fontFamily: '"Noto Sans SC", sans-serif', color: '#2C1810', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {ann.comment || '(无批注内容)'}
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 0.5, mt: 0.5, flexWrap: 'wrap' }}>
                      {ann.tags?.slice(0, 3).map(tag => (<Chip key={tag} label={tag} size="small" sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 10, height: 18, bgcolor: '#F5F0E8', color: '#8B0000' }} />))}
                    </Box>
                    {ann.replies?.length > 0 && <Typography variant="caption" sx={{ color: '#C41E3A', mt: 0.5, display: 'block' }}>{ann.replies.length} 条回复</Typography>}
                  </Box>
                )
              })
            )}
          </div>
        </aside>

      </div>

      {/* ============ Floating Toolbar ============ */}
      <div className={`fixed bottom-5 left-1/2 lg:left-[calc(50%+120px)] -translate-x-1/2 z-50 transition-all duration-300 ${toolbarVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6 pointer-events-none'}`}>
        <div className="flex flex-col items-center gap-0.5">
          <div className="flex items-center gap-0.5 bg-white/95 backdrop-blur-md rounded-full px-2 py-1.5 shadow-lg border border-marx-dim/20">
            <IconButton onClick={() => { setTocOpen(true); setToolbarVisible(false) }}
              sx={{ color: iconColor, p: 1 }}>
              <TocIcon />
            </IconButton>

            <IconButton
              onClick={() => {
                if (bookmarked) removeBookmark(work.id)
                else addBookmark(work.id, work.id, 0)
              }}
              sx={{ color: bookmarked ? goldColor : iconColor, p: 1 }}>
              {bookmarked ? <BookmarkIcon /> : <BookmarkBorderIcon />}
            </IconButton>

            <IconButton
              onClick={() => setDarkMode(!darkMode)}
              sx={{ color: iconColor, p: 1 }}>
              {darkMode ? <LightModeIcon /> : <DarkModeIcon />}
            </IconButton>

            <IconButton onClick={() => setAnnotationSidebar(true)}
              sx={{ color: iconColor, p: 1 }}>
              <Badge badgeContent={workAnnotations.length} color="error"
                sx={{ '& .MuiBadge-badge': { bgcolor: '#C41E3A', fontSize: 9, height: 16, minWidth: 16 } }}>
                <NotesIcon />
              </Badge>
            </IconButton>

            <IconButton onClick={() => { setNoteOpen(prev => !prev) }}
              sx={{ color: iconColor, p: 1 }}>
              <CreateIcon />
            </IconButton>
          </div>

          <div className="flex items-center gap-1 bg-white/90 backdrop-blur-md rounded-full px-1.5 py-0.5 shadow-md border border-marx-dim/15">
            <IconButton size="small" onClick={() => setFontSize(Math.max(14, fontSize - 1))}
              sx={{ color: iconColor, p: 0.5 }}>
              <RemoveIcon fontSize="small" />
            </IconButton>
            <span className="font-serif text-xs text-marx-ink/40 select-none">A</span>
            <IconButton size="small" onClick={() => setFontSize(Math.min(24, fontSize + 1))}
              sx={{ color: iconColor, p: 0.5 }}>
              <AddIcon fontSize="small" />
            </IconButton>
          </div>
        </div>
      </div>

      {/* Note editor */}
      {noteOpen && (
        <div className="fixed bottom-20 left-1/2 lg:left-[calc(50%+120px)] -translate-x-1/2 z-50 w-[360px] max-w-[90vw]">
          <Box sx={{ p: 2, bgcolor: 'white', borderRadius: 3, boxShadow: '0 8px 32px rgba(0,0,0,0.2)', border: '1px solid #E8DDD0' }}>
            <TextField fullWidth multiline rows={3} placeholder="写下你的读书笔记..."
              autoFocus
              value={noteText} onChange={(e) => setNoteText(e.target.value)}
              sx={{ '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif', fontSize: 14 } }} />
            <div className="flex justify-end gap-2 mt-2">
              <Button onClick={() => setNoteOpen(false)} size="small" sx={{ color: '#2C1810' }}>取消</Button>
              <Button onClick={handleAddNote} variant="contained" size="small" sx={{ bgcolor: '#C41E3A', '&:hover': { bgcolor: '#8B0000' } }}>保存</Button>
            </div>
          </Box>
        </div>
      )}

      {/* ============ TOC Drawer (mobile) ============ */}
      {!isDesktop && (
        <Drawer anchor="left" open={tocOpen} onClose={() => setTocOpen(false)}>
        <Box sx={{ width: 300, p: 2, bgcolor: '#FDF8F0', height: '100%', overflow: 'auto' }}>
          <div className="flex items-center justify-between mb-3">
            <Typography variant="h6" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000' }}>目录</Typography>
            <Box sx={{ display: 'flex', gap: 0.5 }}>
              <IconButton size="small" onClick={handleTocExpandAll} title="全部展开"
                sx={{ color: '#8B0000' }}><ExpandLessIcon sx={{ fontSize: 18 }} /></IconButton>
              <IconButton size="small" onClick={handleTocCollapseAll} title="全部折叠"
                sx={{ color: '#8B0000' }}><ExpandMoreIcon sx={{ fontSize: 18 }} /></IconButton>
              <IconButton size="small" onClick={() => setTocOpen(false)}><CloseIcon fontSize="small" /></IconButton>
            </Box>
          </div>
          <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5, display: 'block', mb: 2 }}>
            {work.title} · {work.author}
          </Typography>
          <List disablePadding>
            {(() => {
              const TocItem = ({ node, depth }) => {
                const hasChildren = node.children && node.children.length > 0
                const isCollapsed = collapsedToc[node.id]
                return (
                  <React.Fragment key={node.id}>
                    <ListItemButton
                      onClick={() => scrollToChapter(node.id)}
                      sx={{
                        pl: depth * 2.5, py: 0.6, borderRadius: 1, mb: 0.25,
                        '&:hover': { bgcolor: '#F5F0E8' },
                        borderLeft: '3px solid transparent',
                      }}>
                      {hasChildren ? (
                        <IconButton size="small" onClick={(e) => { e.stopPropagation(); setCollapsedToc(prev => ({ ...prev, [node.id]: !prev[node.id] })) }}
                          sx={{ mr: 0.5, p: 0, color: '#8B0000' }}>
                          {isCollapsed ? <ExpandMoreIcon sx={{ fontSize: 16 }} /> : <ExpandLessIcon sx={{ fontSize: 16 }} />}
                        </IconButton>
                      ) : (
                        <Box sx={{ width: 20, mr: 0.5 }} />
                      )}
                      <ListItemText primary={node.title}
                        primaryTypographyProps={{
                          fontFamily: '"Noto Serif SC", serif',
                          fontSize: depth > 0 ? 13 : 14,
                          sx: { color: depth > 0 ? '#555' : '#2C1810', fontWeight: (!hasChildren || depth > 0) ? 400 : 600 }
                        }} />
                      {hasChildren && (
                        <Typography variant="caption" sx={{ color: '#999', fontFamily: '"Noto Serif SC", serif', mr: 1 }}>
                          {node.children.length}
                        </Typography>
                      )}
                    </ListItemButton>
                    {hasChildren && !isCollapsed && node.children.map(child => (
                      <TocItem key={child.id} node={child} depth={depth + 1} />
                    ))}
                  </React.Fragment>
                )
              }
              return chapterTree.map(node => <TocItem key={node.id} node={node} depth={0} />)
            })()}
          </List>
        </Box>
      </Drawer>
      )}

      {/* ============ Annotations Sidebar (mobile) ============ */}
      {!isDesktop && (
        <Drawer anchor="right" open={annotationSidebar} onClose={() => setAnnotationSidebar(false)}>
        <Box sx={{ width: 320, p: 2, bgcolor: '#FDF8F0', height: '100%', overflow: 'auto' }}>
          <div className="flex items-center justify-between mb-3">
            <Typography variant="h6" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000' }}>全部批注</Typography>
            <IconButton size="small" onClick={() => setAnnotationSidebar(false)}><CloseIcon fontSize="small" /></IconButton>
          </div>
          <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5, display: 'block', mb: 2 }}>
            共 {workAnnotations.length} 条
          </Typography>
          {workAnnotations.length === 0 ? (
            <Typography variant="body2" sx={{ color: '#2C1810', opacity: 0.4, fontFamily: '"Noto Serif SC", serif', textAlign: 'center', mt: 4 }}>
              选中正文文字即可创建批注
            </Typography>
          ) : (
            workAnnotations.map(ann => {
              const typeInfo = ANNOTATION_TYPES[ann.annType] || ANNOTATION_TYPES.general
              return (
                <Box key={ann.id} onClick={() => { handleOpenDetail(ann.id); setAnnotationSidebar(false) }}
                  sx={{ p: 1.5, mb: 1.5, bgcolor: 'white', borderRadius: 1, cursor: 'pointer', borderLeft: `3px solid ${typeInfo.border}`,
                    '&:hover': { borderColor: '#D4A843', bgcolor: '#FFF5E8' } }}>
                  <div className="flex items-center gap-1 mb-0.5">
                    <span style={{ fontFamily: '"Noto Serif SC", serif', fontSize: 10, background: typeInfo.color, color: typeInfo.border, padding: '0 6px', borderRadius: 10 }}>{typeInfo.label}</span>
                  </div>
                  <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', fontStyle: 'italic', display: 'block', mb: 0.5 }}>
                    "{ann.selectedText?.slice(0, 40)}{ann.selectedText?.length > 40 ? '...' : ''}"
                  </Typography>
                  <Typography variant="caption" sx={{ fontFamily: '"Noto Sans SC", sans-serif', color: '#2C1810', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {ann.comment || '(无批注内容)'}
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 0.5, mt: 0.5, flexWrap: 'wrap' }}>
                    {ann.tags?.slice(0, 3).map(tag => (<Chip key={tag} label={tag} size="small" sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 10, height: 18, bgcolor: '#F5F0E8', color: '#8B0000' }} />))}
                  </Box>
                  {ann.replies?.length > 0 && <Typography variant="caption" sx={{ color: '#C41E3A', mt: 0.5, display: 'block' }}>{ann.replies.length} 条回复</Typography>}
                </Box>
              )
            })
          )}
        </Box>
      </Drawer>
      )}

      {/* ============ Inline Annotation Popover ============ */}
      {showPopover && (
        <div style={popoverStyle}>
          <div style={{ width: 350, background: 'white', borderRadius: 8, boxShadow: '0 8px 32px rgba(0,0,0,0.25)', border: '1px solid #E8DDD0', overflow: 'hidden' }}>
            <div style={{ padding: '12px 16px', background: '#FDF8F0', borderBottom: '1px solid #E8DDD0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', fontStyle: 'italic', fontWeight: 600, fontSize: 13, wordBreak: 'break-all' }}>
                "{selText?.slice(0, 60)}{(selText?.length || 0) > 60 ? '...' : ''}"
              </span>
              <IconButton size="small" onClick={handleClosePopover}><CloseIcon sx={{ fontSize: 16 }} /></IconButton>
            </div>
            <div style={{ padding: 16 }}>
              {/* Annotation type selector */}
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 10 }}>
                {TYPE_KEYS.map(key => {
                  const t = ANNOTATION_TYPES[key]
                  const active = popType === key
                  return (
                    <button key={key} onClick={() => setPopType(key)}
                      style={{
                        fontFamily: '"Noto Serif SC", serif', fontSize: 11, padding: '2px 8px',
                        borderRadius: 12, border: `1.5px solid ${active ? t.border : '#E8DDD0'}`,
                        background: active ? t.color : 'white',
                        color: active ? t.border : '#888',
                        cursor: 'pointer', fontWeight: active ? 600 : 400,
                      }}>
                      {t.label}
                    </button>
                  )
                })}
              </div>

              <textarea ref={popoverTextareaRef} value={popComment} onChange={e => setPopComment(e.target.value)}
                placeholder="写下你的批注..."
                rows={3}
                style={{ width: '100%', padding: 8, fontFamily: '"Noto Sans SC", sans-serif', fontSize: 14, border: '1px solid #E8DDD0', borderRadius: 4, resize: 'vertical', outline: 'none' }}
                onFocus={e => e.target.style.borderColor = '#C41E3A'}
                onBlur={e => e.target.style.borderColor = '#E8DDD0'}
              />
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <input value={popTagInput} onChange={e => setPopTagInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddTag() } }}
                  placeholder="添加标签"
                  style={{ flex: 1, padding: '4px 8px', fontFamily: '"Noto Serif SC", serif', fontSize: 13, border: '1px solid #E8DDD0', borderRadius: 4, outline: 'none' }} />
                <button onClick={handleAddTag}
                  style={{ padding: '4px 12px', fontFamily: '"Noto Serif SC", serif', fontSize: 12, background: 'white', color: '#C41E3A', border: '1px solid #C41E3A', borderRadius: 4, cursor: 'pointer' }}>
                  添加
                </button>
              </div>
              {popTags.length > 0 && (
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
                  {popTags.map(tag => (
                    <span key={tag} style={{ fontFamily: '"Noto Serif SC", serif', fontSize: 11, padding: '2px 8px', background: '#F5F0E8', color: '#8B0000', borderRadius: 12, display: 'flex', alignItems: 'center', gap: 4 }}>
                      {tag}
                      <span onClick={() => setPopTags(popTags.filter(t => t !== tag))} style={{ cursor: 'pointer', fontWeight: 'bold' }}>&times;</span>
                    </span>
                  ))}
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
                <button onClick={handleClosePopover}
                  style={{ padding: '6px 16px', fontFamily: '"Noto Serif SC", serif', fontSize: 13, background: 'white', border: '1px solid #E8DDD0', borderRadius: 4, cursor: 'pointer', color: '#2C1810' }}>
                  取消
                </button>
                <button onClick={handleSubmitAnnotation}
                  style={{ padding: '6px 16px', fontFamily: '"Noto Serif SC", serif', fontSize: 13, background: '#C41E3A', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer', fontWeight: 600 }}>
                  创建批注
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showPopover && <div className="fixed inset-0 z-[1299]" onClick={handleClosePopover} />}

      <AnnotationDetail annotation={detailAnnotation} open={detailOpen}
        onClose={() => { setDetailOpen(false); setDetailAnnotation(null) }} />
      <AnnotationLinkDialog annotation={detailAnnotation} open={linkOpen}
        onClose={() => setLinkOpen(false)} />

      {/* Chapter Edit Dialog */}
      <Dialog open={chapterEditOpen} onClose={() => setChapterEditOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000' }}>
          {chapterEditData.isNew ? '新增章节' : '编辑章节'}
        </DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            label="章节标题"
            value={chapterEditData.title}
            onChange={(e) => setChapterEditData(prev => ({ ...prev, title: e.target.value }))}
            sx={{ mb: 2, mt: 1, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }}
          />
          <FormControl fullWidth size="small" sx={{ mb: 2 }}>
            <InputLabel sx={{ fontFamily: '"Noto Serif SC", serif' }}>父级章节</InputLabel>
            <Select
              value={chapterEditData.parentId}
              label="父级章节"
              onChange={(e) => setChapterEditData(prev => ({ ...prev, parentId: e.target.value }))}
              sx={{ fontFamily: '"Noto Serif SC", serif' }}
            >
              <MenuItem value="">
                <em>无（顶层章节）</em>
              </MenuItem>
              {allChapters
                .filter(c => c.id !== chapterEditData.chapterId)
                .map(c => (
                  <MenuItem key={c.id} value={c.id}>{c.title || '未命名'}</MenuItem>
                ))}
            </Select>
          </FormControl>
          <TextField
            fullWidth
            multiline
            rows={12}
            label="章节内容"
            value={chapterEditData.content}
            onChange={(e) => setChapterEditData(prev => ({ ...prev, content: e.target.value }))}
            sx={{ '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif', fontSize: 14 } }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setChapterEditOpen(false)} sx={{ fontFamily: '"Noto Serif SC", serif' }}>取消</Button>
          <Button onClick={handleSaveChapter} variant="contained"
            disabled={!chapterEditData.title.trim()}
            sx={{ bgcolor: '#C41E3A', fontFamily: '"Noto Serif SC", serif', '&:hover': { bgcolor: '#8B0000' } }}>
            保存
          </Button>
        </DialogActions>
      </Dialog>

      {/* Chapter Delete Confirmation */}
      <Dialog open={!!chapterDeleteId} onClose={() => setChapterDeleteId(null)}>
        <DialogTitle sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000' }}>删除章节</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ fontFamily: '"Noto Serif SC", serif' }}>
            确定要删除此章节吗？此操作不可撤销。
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setChapterDeleteId(null)} sx={{ fontFamily: '"Noto Serif SC", serif' }}>取消</Button>
          <Button onClick={handleDeleteChapter} variant="contained"
            sx={{ bgcolor: '#C41E3A', fontFamily: '"Noto Serif SC", serif', '&:hover': { bgcolor: '#8B0000' } }}>
            删除
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}
