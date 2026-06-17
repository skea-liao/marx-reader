import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Typography, Drawer, List, ListItemButton, ListItemText, IconButton, Slider, Chip, Tooltip, Box, Button, Badge, TextField, Divider } from '@mui/material'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import KeyboardArrowLeftIcon from '@mui/icons-material/KeyboardArrowLeft'
import KeyboardArrowRightIcon from '@mui/icons-material/KeyboardArrowRight'
import FormatSizeIcon from '@mui/icons-material/FormatSize'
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
import { useApp } from '../store/AppContext'
import AnnotationDetail from '../components/AnnotationDetail'
import AnnotationLinkDialog from '../components/AnnotationLinkDialog'

function HighlightedParagraph({ text, annotations, fontSize, onAnnotationClick }) {
  if (!annotations || annotations.length === 0) {
    return <p className="mb-3">{text}</p>
  }
  let parts = [{ text, isAnnotated: false }]
  annotations.forEach(ann => {
    const next = []
    parts.forEach(part => {
      if (part.isAnnotated) { next.push(part); return }
      const idx = part.text.indexOf(ann.selectedText)
      if (idx === -1) { next.push(part) }
      else {
        if (idx > 0) next.push({ text: part.text.slice(0, idx), isAnnotated: false })
        next.push({ text: ann.selectedText, isAnnotated: true, annotationId: ann.id, comment: ann.comment })
        const rest = part.text.slice(idx + ann.selectedText.length)
        if (rest) next.push({ text: rest, isAnnotated: false })
      }
    })
    parts = next
  })
  return (
    <p className="mb-3">
      {parts.map((part, i) => {
        if (part.isAnnotated) {
          return (
            <mark key={i} onClick={() => onAnnotationClick(part.annotationId)} className="cursor-pointer"
              style={{ backgroundColor: 'rgba(196,30,58,0.15)', borderBottom: '2px solid #C41E3A', padding: '0 2px', borderRadius: 2, transition: 'background 0.15s' }}
              onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'rgba(196,30,58,0.3)' }}
              onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'rgba(196,30,58,0.15)' }}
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
  const { addBookmark, removeBookmark, isBookmarked, annotations, addAnnotation, fontSize, setFontSize, addToHistory, notes, addNote, displayName, works, getWork, darkMode, setDarkMode } = useApp()
  const work = getWork(id)
  const bookmarked = isBookmarked(id)
  const contentRef = useRef(null)

  const iconColor = darkMode ? '#aaa' : '#2C1810'
  const goldColor = '#D4A843'

  const allChapters = work?.chapters || []
  const flatChapters = useMemo(() => {
    const flat = []
    const flatten = (parentId, depth) => {
      allChapters.filter(c => (c.parentId || null) === (parentId || null)).forEach(c => {
        flat.push({ ...c, _depth: depth })
        flatten(c.id, depth + 1)
      })
    }
    flatten(null, 0)
    return flat
  }, [allChapters])

  const chapterTree = useMemo(() => {
    const buildTree = (parentId) => {
      return allChapters
        .filter(c => (c.parentId || null) === (parentId || null))
        .sort((a, b) => (a.order || 0) - (b.order || 0))
        .map(c => ({ ...c, children: buildTree(c.id) }))
    }
    return buildTree(null)
  }, [allChapters])

  const [chapterIdx, setChapterIdx] = useState(0)
  const [tocOpen, setTocOpen] = useState(false)
  const [collapsedToc, setCollapsedToc] = useState({})
  const [annotationSidebar, setAnnotationSidebar] = useState(false)
  const [showPopover, setShowPopover] = useState(false)
  const [popoverStyle, setPopoverStyle] = useState({})
  const [selText, setSelText] = useState('')
  const [popComment, setPopComment] = useState('')
  const [popTagInput, setPopTagInput] = useState('')
  const [popTags, setPopTags] = useState([])
  const [detailAnnotation, setDetailAnnotation] = useState(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [linkOpen, setLinkOpen] = useState(false)
  const [noteOpen, setNoteOpen] = useState(false)
  const [noteText, setNoteText] = useState('')
  const [toolbarVisible, setToolbarVisible] = useState(false)

  const chapter = flatChapters[chapterIdx]

  useEffect(() => {
    setChapterIdx(0)
    if (work) addToHistory(work.id, work.chapters[0]?.id || '')
  }, [id])

  useEffect(() => {
    if (work && chapter) addToHistory(work.id, chapter.id)
  }, [chapterIdx])

  const chapterAnnotations = useMemo(() =>
    annotations.filter(a => a.workId === work?.id && a.chapterId === chapter?.id),
    [annotations, work, chapter]
  )

  // Click content area toggles toolbar visibility
  const toggleToolbar = useCallback(() => {
    setToolbarVisible(v => !v)
  }, [])

  const handleContentClick = useCallback((e) => {
    if (e.target.tagName === 'MARK') return
    toggleToolbar()
  }, [toggleToolbar])

  // Selection detection via native events, block system context menu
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
        setPopoverStyle({
          position: 'fixed',
          left: Math.max(8, Math.min(rect.left + rect.width / 2 - 175, window.innerWidth - 370)),
          top: Math.min(rect.bottom + 12, window.innerHeight - 360),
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
    if (!selText || !work || !chapter) return
    const ann = addAnnotation(work.id, chapter.id, selText, popComment, popTags)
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

  const handleAddNote = () => {
    if (!noteText.trim() || !work || !chapter) return
    addNote(work.id, chapter.id, noteText.trim())
    setNoteText('')
    setNoteOpen(false)
    setToolbarVisible(true)
  }

  const handleOpenDetail = (annId) => {
    const ann = chapterAnnotations.find(a => a.id === annId) || annotations.find(a => a.id === annId)
    if (ann) { setDetailAnnotation(ann); setDetailOpen(true) }
  }

  const handleAddTag = () => {
    const t = popTagInput.trim()
    if (t && !popTags.includes(t)) { setPopTags(prev => [...prev, t]) }
    setPopTagInput('')
  }

  if (!work) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <Typography sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 20, color: '#8B0000' }}>著作未找到</Typography>
        <Button onClick={() => navigate('/library')} sx={{ mt: 2, fontFamily: '"Noto Serif SC", serif', color: '#C41E3A' }}>返回书库</Button>
      </div>
    )
  }

  const paragraphs = chapter?.content.split('\n\n') || []

  return (
    <div className="min-h-screen bg-marx-warm">
      {/* ============ Minimal Top Bar ============ */}
      <div className="fixed top-0 left-0 right-0 z-40 backdrop-blur-sm bg-marx-warm/90 border-b border-marx-dim/30">
        <div className="max-w-6xl mx-auto px-4 h-12 flex items-center gap-3">
          <IconButton size="small" onClick={() => navigate(-1)} sx={{ color: darkMode ? '#aaa' : '#8B0000' }}>
            <ArrowBackIcon fontSize="small" />
          </IconButton>
          <Typography variant="body2" noWrap
            sx={{ flex: 1, fontFamily: '"Noto Serif SC", serif', fontWeight: 600, color: '#2C1810', opacity: 0.7 }}>
            {work.title}
          </Typography>
          <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.4, mr: 1 }}>
            {chapterIdx + 1}/{flatChapters.length}
          </Typography>
          <IconButton size="small" onClick={() => setTocOpen(true)} sx={{ color: darkMode ? '#aaa' : '#8B0000', opacity: 0.6 }}>
            <TocIcon fontSize="small" />
          </IconButton>
        </div>
      </div>

      {/* ============ Content Area ============ */}
      <div className="pt-14 pb-20 px-4">
        <div className="max-w-3xl mx-auto">
          {/* Book metadata line */}
          <div className="text-center mb-8 text-xs text-marx-ink/30 font-serif tracking-widest">
            {work.author} · {work.year || ''}
          </div>

          <article ref={contentRef} className="reader-content bg-marx-paper rounded-lg p-8 md:p-12 shadow-sm cursor-default"
            style={{ minHeight: '60vh' }}
            onClick={handleContentClick}
            onContextMenu={(e) => e.preventDefault()}>

            {/* Chapter title */}
            <h1 className="font-serif text-marx-darkred text-2xl text-center mb-10 pb-6 border-b border-marx-dim/50">
              {chapter?.title}
            </h1>

            {/* Body text */}
            <div className="reader-content" style={{ fontSize: `${fontSize}px` }}>
              {paragraphs.map((para, i) => (
                <HighlightedParagraph key={i} text={para}
                  annotations={chapterAnnotations.filter(a => para.includes(a.selectedText))}
                  fontSize={fontSize} onAnnotationClick={handleOpenDetail} />
              ))}
            </div>
          </article>

          {/* Chapter navigation */}
          <div className="flex justify-between items-center mt-8 px-2">
            <Button disabled={chapterIdx === 0} onClick={() => { setChapterIdx(i => i - 1); setToolbarVisible(true) }}
              startIcon={<KeyboardArrowLeftIcon />}
              sx={{ fontFamily: '"Noto Serif SC", serif', color: chapterIdx === 0 ? (darkMode ? '#444' : '#ccc') : (darkMode ? '#ff8a95' : '#8B0000'), textTransform: 'none' }}>
              上一章
            </Button>
            <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.3 }}>
              {chapterIdx + 1} / {flatChapters.length}
            </Typography>
            <Button disabled={chapterIdx >= flatChapters.length - 1} onClick={() => { setChapterIdx(i => i + 1); setToolbarVisible(true) }}
              endIcon={<KeyboardArrowRightIcon />}
              sx={{ fontFamily: '"Noto Serif SC", serif', color: chapterIdx >= flatChapters.length - 1 ? (darkMode ? '#444' : '#ccc') : (darkMode ? '#ff8a95' : '#8B0000'), textTransform: 'none' }}>
              下一章
            </Button>
          </div>

          {/* Reading progress bar */}
          <div className="mt-8 w-full h-0.5 bg-marx-dim/30 rounded overflow-hidden">
            <div className="h-full bg-marx-red/30 rounded transition-all duration-300"
              style={{ width: `${((chapterIdx + 1) / flatChapters.length) * 100}%` }} />
          </div>
        </div>
      </div>

      {/* ============ Floating Toolbar ============ */}
      <div className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-50 transition-all duration-300 ${toolbarVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6 pointer-events-none'}`}>
        <div className="flex flex-col items-center gap-0.5">
          {/* Upper row: main functions */}
          <div className="flex items-center gap-0.5 bg-white/95 backdrop-blur-md rounded-full px-2 py-1.5 shadow-lg border border-marx-dim/20">
            <IconButton onClick={() => { setTocOpen(true); setToolbarVisible(false) }}
              sx={{ color: iconColor, p: 1 }}>
              <TocIcon />
            </IconButton>

            <IconButton
              onClick={() => {
                if (bookmarked) removeBookmark(work.id)
                else addBookmark(work.id, chapter?.id || '', chapterIdx)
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
              <Badge badgeContent={chapterAnnotations.length} color="error"
                sx={{ '& .MuiBadge-badge': { bgcolor: '#C41E3A', fontSize: 9, height: 16, minWidth: 16 } }}>
                <NotesIcon />
              </Badge>
            </IconButton>

            <IconButton onClick={() => { setNoteOpen(prev => !prev) }}
              sx={{ color: iconColor, p: 1 }}>
              <CreateIcon />
            </IconButton>
          </div>

          {/* Lower row: font size */}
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
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-[360px] max-w-[90vw]">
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

      {/* ============ TOC Drawer (Left) ============ */}
      <Drawer anchor="left" open={tocOpen} onClose={() => setTocOpen(false)}>
        <Box sx={{ width: 300, p: 2, bgcolor: '#FDF8F0', height: '100%', overflow: 'auto' }}>
          <div className="flex items-center justify-between mb-3">
            <Typography variant="h6" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000' }}>目录</Typography>
            <IconButton size="small" onClick={() => setTocOpen(false)}><CloseIcon fontSize="small" /></IconButton>
          </div>
          <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5, display: 'block', mb: 2 }}>
            {work.title} · {work.author}
          </Typography>
          <List disablePadding>
            {(() => {
              const TocItem = ({ node, depth }) => {
                const hasChildren = node.children && node.children.length > 0
                const isCollapsed = collapsedToc[node.id]
                const flatIdx = flatChapters.findIndex(fc => fc.id === node.id)
                const isActive = flatIdx === chapterIdx
                return (
                  <React.Fragment key={node.id}>
                    <ListItemButton
                      onClick={() => { setChapterIdx(flatIdx); setTocOpen(false); setToolbarVisible(true) }}
                      selected={isActive}
                      sx={{
                        pl: depth * 2.5, py: 0.6, borderRadius: 1, mb: 0.25,
                        '&.Mui-selected': { bgcolor: 'rgba(196,30,58,0.08)', borderLeft: '3px solid #C41E3A' },
                        '&:hover': { bgcolor: isActive ? 'rgba(196,30,58,0.12)' : '#F5F0E8' },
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
                          sx: { color: isActive ? '#C41E3A' : (depth > 0 ? '#555' : '#2C1810'), fontWeight: (!hasChildren || depth > 0) ? 400 : 600 }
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

      {/* ============ Annotations Sidebar (Right) ============ */}
      <Drawer anchor="right" open={annotationSidebar} onClose={() => setAnnotationSidebar(false)}>
        <Box sx={{ width: 320, p: 2, bgcolor: '#FDF8F0', height: '100%', overflow: 'auto' }}>
          <div className="flex items-center justify-between mb-3">
            <Typography variant="h6" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000' }}>本章批注</Typography>
            <IconButton size="small" onClick={() => setAnnotationSidebar(false)}><CloseIcon fontSize="small" /></IconButton>
          </div>
          <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5, display: 'block', mb: 2 }}>
            共 {chapterAnnotations.length} 条
          </Typography>
          {chapterAnnotations.length === 0 ? (
            <Typography variant="body2" sx={{ color: '#2C1810', opacity: 0.4, fontFamily: '"Noto Serif SC", serif', textAlign: 'center', mt: 4 }}>
              选中正文文字即可创建批注
            </Typography>
          ) : (
            chapterAnnotations.map(ann => (
              <Box key={ann.id} onClick={() => { handleOpenDetail(ann.id); setAnnotationSidebar(false) }}
                sx={{ p: 1.5, mb: 1.5, bgcolor: 'white', borderRadius: 1, cursor: 'pointer', borderLeft: '3px solid #C41E3A',
                  '&:hover': { borderColor: '#D4A843', bgcolor: '#FFF5E8' } }}>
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
            ))
          )}
        </Box>
      </Drawer>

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
              <textarea value={popComment} onChange={e => setPopComment(e.target.value)}
                placeholder="写下你的批注..."
                autoFocus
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

      {/* Backdrop for popover */}
      {showPopover && <div className="fixed inset-0 z-[1299]" onClick={handleClosePopover} />}

      <AnnotationDetail annotation={detailAnnotation} open={detailOpen}
        onClose={() => { setDetailOpen(false); setDetailAnnotation(null) }} />
      <AnnotationLinkDialog annotation={detailAnnotation} open={linkOpen}
        onClose={() => setLinkOpen(false)} />
    </div>
  )
}
