import React, { useState, useMemo, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Typography, Chip, Box, TextField, IconButton, Dialog, DialogTitle,
  DialogContent, DialogActions, Button, InputAdornment, Checkbox,
  Select, MenuItem, FormControl, InputLabel, Autocomplete, useMediaQuery, useTheme,
} from '@mui/material'
import SearchIcon from '@mui/icons-material/Search'
import LockIcon from '@mui/icons-material/Lock'
import LockOpenIcon from '@mui/icons-material/LockOpen'
import EditIcon from '@mui/icons-material/Edit'
import DeleteIcon from '@mui/icons-material/Delete'
import CloseIcon from '@mui/icons-material/Close'
import BookmarkIcon from '@mui/icons-material/Bookmark'
import BookmarkBorderIcon from '@mui/icons-material/BookmarkBorder'
import NotesIcon from '@mui/icons-material/Notes'
import EditNoteIcon from '@mui/icons-material/EditNote'
import AutoStoriesIcon from '@mui/icons-material/AutoStories'
import CategoryIcon from '@mui/icons-material/Category'
import AddIcon from '@mui/icons-material/Add'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import { useApp } from '../store/AppContext'
import { useAdmin } from '../store/AdminContext'

const DEFAULT_CATEGORIES = ['哲学', '政治', '军事', '经济', '文艺']
const AUTHORS = ['马克思', '恩格斯', '列宁', '毛泽东']
const ADMIN_PASSWORD = 'admin'

const CAT_PALETTE = ['#8B0000', '#C41E3A', '#6B0F0F', '#D4A843', '#2E7D32', '#1A5276', '#7D3C98', '#1E8449', '#B9770E', '#283747']

export default function Library() {
  const { works, annotations, notes, isBookmarked, addBookmark, removeBookmark, readingProgress } = useApp()
  const { updateWorkMeta, deleteWork, adminMode, setAdminMode, addChapter, updateChapter, removeChapter } = useAdmin()
  const navigate = useNavigate()
  const theme = useTheme()
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'))

  const [category, setCategory] = useState('全部')
  const [author, setAuthor] = useState('全部')
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('year')
  const [showFilters, setShowFilters] = useState(false)

  const [pwOpen, setPwOpen] = useState(false)
  const [pwInput, setPwInput] = useState('')
  const [pwError, setPwError] = useState(false)
  const [batchMode, setBatchMode] = useState(false)
  const [selected, setSelected] = useState(new Set())
  const [batchDialog, setBatchDialog] = useState({ open: false, cat: '', tags: '' })
  const [deleteDialog, setDeleteDialog] = useState({ open: false, work: null })

  const [editDialog, setEditDialog] = useState({ open: false, work: null, title: '', desc: '', cat: '', tags: [] })

  const [contentDialog, setContentDialog] = useState({ open: false, work: null, chapters: [], editingId: null, editTitle: '', editContent: '', editParentId: '', collapsed: {} })

  const [categories, setCategories] = useState(() => {
    try {
      const saved = localStorage.getItem('marx_categories')
      if (saved) { const arr = JSON.parse(saved); if (Array.isArray(arr) && arr.length > 0) return arr }
    } catch (_) {}
    return [...DEFAULT_CATEGORIES]
  })
  const [catDialog, setCatDialog] = useState({ open: false, editIdx: -1, newName: '' })
  const [catAddName, setCatAddName] = useState('')

  const categoryColors = useMemo(() => {
    const map = {}
    categories.forEach((c, i) => { map[c] = CAT_PALETTE[i % CAT_PALETTE.length] })
    return map
  }, [categories])

  const workStats = useMemo(() => {
    const map = {}
    works.forEach(w => {
      map[w.id] = {
        annCount: annotations.filter(a => a.workId === w.id).length,
        noteCount: notes.filter(n => n.workId === w.id).length,
        progress: readingProgress[w.id] || 0,
      }
    })
    return map
  }, [works, annotations, notes, readingProgress])

  useEffect(() => {
    if (category !== '全部' && !categories.includes(category)) {
      setCategory('全部')
    }
  }, [categories, category])

  const filtered = useMemo(() => {
    let result = [...works]
    if (category !== '全部') result = result.filter(w => w.category === category)
    if (author !== '全部') result = result.filter(w => w.author === author || w.coAuthor === author)
    if (search.trim()) {
      const s = search.trim().toLowerCase()
      result = result.filter(w =>
        w.title.toLowerCase().includes(s) ||
        w.author.toLowerCase().includes(s) ||
        (w.coAuthor || '').toLowerCase().includes(s) ||
        (w.description || '').toLowerCase().includes(s)
      )
    }
    if (sortBy === 'year') result.sort((a, b) => (a.year || 0) - (b.year || 0))
    if (sortBy === 'title') result.sort((a, b) => a.title.localeCompare(b.title, 'zh'))
    return result
  }, [works, category, author, search, sortBy])

  const handlePwSubmit = () => {
    if (pwInput === ADMIN_PASSWORD) {
      setAdminMode(true)
      setPwOpen(false)
      setPwInput('')
      setPwError(false)
    } else {
      setPwError(true)
    }
  }

  const handleExitAdmin = () => {
    setAdminMode(false)
    setBatchMode(false)
    setSelected(new Set())
  }

  const handleOpenEdit = (w) => {
    setEditDialog({
      open: true, work: w,
      title: w.title || '', desc: w.description || '',
      cat: w.category || '', tags: w.tags || [],
    })
  }

  const handleSaveEdit = () => {
    if (!editDialog.work) return
    updateWorkMeta(editDialog.work.id, {
      title: editDialog.title.trim(),
      description: editDialog.desc.trim(),
      category: editDialog.cat,
      tags: editDialog.tags,
    })
    setEditDialog({ open: false, work: null, title: '', desc: '', cat: '', tags: [] })
  }

  const buildChapterTree = (chapters) => {
    const map = {}
    const roots = []
    chapters.forEach(ch => { map[ch.id] = { ...ch, children: [] } })
    chapters.forEach(ch => {
      if (ch.parentId && map[ch.parentId]) map[ch.parentId].children.push(map[ch.id])
      else roots.push(map[ch.id])
    })
    return roots
  }

  const handleOpenContent = (w) => {
    setContentDialog({
      open: true, work: w,
      chapters: (w.chapters || []).map(ch => ({ ...ch })),
      editingId: null, editTitle: '', editContent: '', editParentId: '', collapsed: {},
    })
  }

  const handleContentEdit = (ch) => {
    setContentDialog(prev => ({
      ...prev, editingId: ch.id, editTitle: ch.title, editContent: ch.content, editParentId: ch.parentId || '',
    }))
  }

  const handleContentSave = () => {
    const { work, editingId, editParentId } = contentDialog
    if (!work || !editingId) return
    const title = contentDialog.editTitle.trim()
    const content = contentDialog.editContent
    if (!title) return
    updateChapter(work.id, editingId, { title, content, parentId: editParentId || null })
    setContentDialog(prev => ({
      ...prev, editingId: null,
      chapters: prev.chapters.map(ch =>
        ch.id === editingId ? { ...ch, title, content, parentId: editParentId || null } : ch
      ),
    }))
  }

  const handleContentDelete = (chapterId) => {
    const { work } = contentDialog
    if (!work) return
    removeChapter(work.id, chapterId)
    setContentDialog(prev => ({
      ...prev,
      editingId: prev.editingId === chapterId ? null : prev.editingId,
      chapters: prev.chapters.filter(ch => ch.id !== chapterId),
    }))
  }

  const handleContentAdd = (parentId = null) => {
    const { work } = contentDialog
    if (!work) return
    const cid = addChapter(work.id, { title: '新章节', content: '', order: contentDialog.chapters.length, parentId })
    const newCh = { id: cid, title: '新章节', content: '', parentId }
    setContentDialog(prev => ({
      ...prev,
      chapters: [...prev.chapters, newCh],
      editingId: cid, editTitle: '新章节', editContent: '', editParentId: parentId || '',
    }))
  }

  const handleDeleteConfirm = () => {
    if (!deleteDialog.work) return
    deleteWork(deleteDialog.work.id)
    setDeleteDialog({ open: false, work: null })
  }

  const handleToggleSelect = (id) => {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleBatchApply = () => {
    const { cat, tags } = batchDialog
    const tagList = tags.split(/[,，、\s]+/).filter(Boolean)
    selected.forEach(id => {
      const meta = {}
      if (cat) meta.category = cat
      if (tagList.length > 0) {
        const w = works.find(w => w.id === id)
        meta.tags = [...new Set([...(w?.tags || []), ...tagList])]
      }
      if (Object.keys(meta).length > 0) updateWorkMeta(id, meta)
    })
    setBatchDialog({ open: false, cat: '', tags: '' })
    setSelected(new Set())
  }

  const handleBookmarkToggle = (e, work) => {
    e.stopPropagation()
    if (isBookmarked(work.id)) removeBookmark(work.id)
    else addBookmark(work.id, (work.chapters || [])[0]?.id || '', 0)
  }

  const handleSaveCategories = (newCats) => {
    setCategories(newCats)
    localStorage.setItem('marx_categories', JSON.stringify(newCats))
  }

  const handleRenameCategory = (idx) => {
    const newName = catDialog.newName.trim()
    if (!newName || newName === categories[idx]) { setCatDialog({ open: true, editIdx: -1, newName: '' }); return }
    const oldName = categories[idx]
    const newCats = [...categories]
    newCats[idx] = newName
    handleSaveCategories(newCats)
    // Update affected works whose category === oldName
    works.filter(w => w.category === oldName).forEach(w => {
      updateWorkMeta(w.id, { category: newName })
    })
    setCatDialog({ open: true, editIdx: -1, newName: '' })
  }

  const handleDeleteCategory = (idx) => {
    if (categories.length <= 1) return
    const removed = categories[idx]
    const newCats = categories.filter((_, i) => i !== idx)
    handleSaveCategories(newCats)
    // Reassign works with this category to first remaining category
    const fallback = newCats[0]
    works.filter(w => w.category === removed).forEach(w => {
      updateWorkMeta(w.id, { category: fallback })
    })
  }

  const handleAddCategory = () => {
    const name = catAddName.trim()
    if (!name || categories.includes(name)) return
    handleSaveCategories([...categories, name])
    setCatAddName('')
  }

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-4 lg:max-w-none lg:px-12 py-3 sm:py-8" style={{ backgroundColor: '#FDF8F0' }}>
      {/* Header */}
      <Box sx={{ textAlign: 'center', mb: 1 }}>
        {!isMobile && (
          <Typography sx={{
            fontFamily: '"Noto Serif SC", serif', fontSize: 11, color: '#B0A090',
            letterSpacing: 4, textTransform: 'uppercase', mb: 0.5,
          }}>
            CLASSIC · LIBRARY
          </Typography>
        )}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
          <Typography sx={{
            fontFamily: '"Noto Serif SC", serif', fontWeight: 900, color: '#8B0000',
            fontSize: isMobile ? 26 : 36, letterSpacing: isMobile ? 4 : 6,
          }}>
            经典书库
          </Typography>
          <IconButton onClick={() => adminMode ? handleExitAdmin() : setPwOpen(true)}
            sx={{ position: 'absolute', right: 0, color: adminMode ? '#C41E3A' : '#D0C8B8' }}>
            {adminMode ? <LockOpenIcon sx={{ fontSize: 18 }} /> : <LockIcon sx={{ fontSize: 16 }} />}
          </IconButton>
        </Box>
      </Box>

      <Box sx={{ borderBottom: '1px solid #E8DDD0', mb: 2 }} />

      {/* Category pills */}
      <Box sx={{ display: 'flex', gap: 1, mb: 2, overflowX: 'auto', pb: 0.5, alignItems: 'center', '&::-webkit-scrollbar': { display: 'none' } }}>
        <Chip label="全部" onClick={() => setCategory('全部')}
          sx={{
            fontFamily: '"Noto Serif SC", serif', fontSize: 13, fontWeight: 600, px: 0.5,
            bgcolor: category === '全部' ? '#C41E3A' : '#F5F0E8',
            color: category === '全部' ? '#FFF' : '#6D5D4B',
            borderRadius: 3, height: 32, flexShrink: 0,
            '&:hover': { bgcolor: category === '全部' ? '#C41E3A' : '#EDE5D8' },
          }} />
        {categories.map(c => (
          <Chip key={c} label={c} onClick={() => setCategory(c === category ? '全部' : c)}
            sx={{
              fontFamily: '"Noto Serif SC", serif', fontSize: 13, fontWeight: 600, px: 0.5,
              bgcolor: category === c ? '#C41E3A' : '#F5F0E8',
              color: category === c ? '#FFF' : '#6D5D4B',
              borderRadius: 3, height: 32, flexShrink: 0,
              '&:hover': { bgcolor: category === c ? '#C41E3A' : '#EDE5D8' },
            }} />
        ))}
        {adminMode && (
          <IconButton size="small" onClick={() => setCatDialog({ open: true, editIdx: -1, newName: '' })}
            sx={{ color: '#C0B0A0', flexShrink: 0, '&:hover': { color: '#C41E3A' } }}>
            <CategoryIcon sx={{ fontSize: 16 }} />
          </IconButton>
        )}
      </Box>

      {/* Toolbar: search + stats + admin */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
        <TextField
          fullWidth size="small" placeholder="搜索书名、作者..."
          value={search} onChange={(e) => setSearch(e.target.value)}
          slotProps={{
            input: {
              startAdornment: <InputAdornment position="start"><SearchIcon sx={{ fontSize: 18, color: '#B0A090' }} /></InputAdornment>,
              endAdornment: search ? (
                <InputAdornment position="end">
                  <IconButton size="small" onClick={() => setSearch('')}><CloseIcon sx={{ fontSize: 16 }} /></IconButton>
                </InputAdornment>
              ) : null,
            },
          }}
          sx={{
            '& .MuiOutlinedInput-root': {
              borderRadius: 2.5, bgcolor:         '#F5F0E8', fontFamily: '"Noto Serif SC", serif', fontSize: 14,
              '& fieldset': { borderColor: 'transparent' },
              '&:hover fieldset': { borderColor: '#D4C8B0' },
              '&.Mui-focused fieldset': { borderColor: '#C41E3A' },
            },
          }}
        />
        {!isMobile && (
          <Box sx={{ display: 'flex', gap: 0.5, flexShrink: 0 }}>
            <Chip label={sortBy === 'year' ? '按年代' : '按标题'} size="small"
              onClick={() => setSortBy(sortBy === 'year' ? 'title' : 'year')}
              sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 11, bgcolor:         '#F5F0E8', color: '#6D5D4B' }} />
          </Box>
        )}
        {adminMode && !batchMode && (
          <Chip label="批量" size="small"
            onClick={() => { setBatchMode(true); setSelected(new Set()) }}
            sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 11, bgcolor:         '#F5F0E8', color: '#C41E3A', flexShrink: 0 }} />
        )}
        {adminMode && batchMode && (
          <Box sx={{ display: 'flex', gap: 0.5, flexShrink: 0, alignItems: 'center' }}>
            <Chip label="取消" size="small" onDelete={() => { setBatchMode(false); setSelected(new Set()) }}
              sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 11, bgcolor: '#E8DDD0', color: '#6D5D4B' }} />
            {selected.size > 0 && (
              <Chip label={`${selected.size}部`} size="small"
                onClick={() => setBatchDialog({ open: true, cat: '', tags: '' })}
                sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 11, bgcolor: '#C41E3A', color: 'white' }} />
            )}
          </Box>
        )}
      </Box>

      <Typography sx={{
        fontFamily: '"Noto Serif SC", serif', color: '#B0A090', fontSize: 12, mb: 2,
      }}>
        共 {filtered.length} 部
      </Typography>

      {/* Book list */}
      <Box className="md:grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {filtered.map(w => {
          const st = workStats[w.id] || {}
          const bookmark = isBookmarked(w.id)
          const catColor = categoryColors[w.category] || '#8B0000'

          return (
            <Box key={w.id}
              onClick={() => navigate(`/read/${w.id}`)}
              sx={{
                display: 'flex', alignItems: 'flex-start', gap: 1.5, py: { xs: 1.75, sm: 2 }, px: 1.5,
                bgcolor: '#F5F0E8', borderRadius: 2, cursor: 'pointer',
                border: '1px solid transparent',
                transition: 'all 0.2s',
                '&:hover': { bgcolor:         '#F5F0E8', borderColor: '#E8DDD0' },
                position: 'relative',
              }}>
              {adminMode && batchMode && (
                <Checkbox size="small" checked={selected.has(w.id)}
                  onChange={(e) => { e.stopPropagation(); handleToggleSelect(w.id) }}
                  sx={{ p: 0, mt: 0.5, color: '#C41E3A', '&.Mui-checked': { color: '#C41E3A' } }} />
              )}
              <Box sx={{ flex: 1, minWidth: 0 }}>
                {/* Category tag + stats */}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, mb: 0.5 }}>
                  <Chip label={w.category} size="small"
                    sx={{
                      bgcolor: 'transparent', color: catColor, fontFamily: '"Noto Serif SC", serif',
                      fontSize: 10, height: 20, fontWeight: 600, border: `1px solid ${catColor}40`,
                    }} />
                  {st.annCount > 0 && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.3, color: '#C41E3A', opacity: 0.7 }}>
                      <NotesIcon sx={{ fontSize: 12 }} />
                      <Typography sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 11 }}>{st.annCount}</Typography>
                    </Box>
                  )}
                  {st.noteCount > 0 && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.3, color: '#8B0000', opacity: 0.7 }}>
                      <EditNoteIcon sx={{ fontSize: 12 }} />
                      <Typography sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 11 }}>{st.noteCount}</Typography>
                    </Box>
                  )}
                </Box>

                {/* Title */}
                <Typography sx={{
                  fontFamily: '"Noto Serif SC", serif', fontWeight: 700, fontSize: isMobile ? 17 : 20,
                  color: '#8B0000', lineHeight: 1.4,
                }}>
                  {w.title}
                </Typography>

                {/* Author + year */}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, mt: 0.3 }}>
                  <Typography sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 12, color: '#8D7B6B' }}>
                    {w.author}{w.coAuthor ? `、${w.coAuthor}` : ''}
                  </Typography>
                  <Typography sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 12, color: '#C0B0A0' }}>
                    {w.year || ''}
                  </Typography>
                </Box>

                {/* Description - only on desktop */}
                {!isMobile && w.description && (
                  <Typography sx={{
                    fontFamily: '"Noto Sans SC", sans-serif', fontSize: 12, color: '#B0A090',
                    mt: 0.5, lineHeight: 1.6, display: '-webkit-box',
                    WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                  }}>
                    {w.description}
                  </Typography>
                )}

                {/* Tags */}
                {w.tags && w.tags.length > 0 && (
                  <Box sx={{ display: 'flex', gap: 0.5, mt: 0.8, flexWrap: 'wrap' }}>
                    {w.tags.slice(0, 4).map(t => (
                      <Chip key={t} label={t} size="small"
                        sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 10, height: 20, bgcolor:         '#F5F0E8', color: '#6D5D4B' }} />
                    ))}
                    {w.tags.length > 4 && (
                      <Typography sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 10, color: '#C0B0A0', lineHeight: '20px' }}>
                        +{w.tags.length - 4}
                      </Typography>
                    )}
                  </Box>
                )}
              </Box>

              {/* Right side actions */}
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.8, flexShrink: 0, pt: 0.3 }}>
                {adminMode && !batchMode && (
                  <>
                    <IconButton size="small" onClick={(e) => { e.stopPropagation(); handleOpenEdit(w) }}
                      sx={{ color: '#C0B0A0', '&:hover': { color: '#C41E3A' } }} title="编辑信息">
                      <EditIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                    <IconButton size="small" onClick={(e) => { e.stopPropagation(); handleOpenContent(w) }}
                      sx={{ color: '#C0B0A0', '&:hover': { color: '#1976D2' } }} title="编辑内容">
                      <AutoStoriesIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                    <IconButton size="small" onClick={(e) => { e.stopPropagation(); setDeleteDialog({ open: true, work: w }) }}
                      sx={{ color: '#E0D5C8', '&:hover': { color: '#E57373' } }} title="删除">
                      <DeleteIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                  </>
                )}
                {!adminMode && (
                  <IconButton size="small" onClick={(e) => handleBookmarkToggle(e, w)}
                    sx={{ color: bookmark ? '#D4A843' : '#D0C8B8' }}>
                    {bookmark ? <BookmarkIcon sx={{ fontSize: 18 }} /> : <BookmarkBorderIcon sx={{ fontSize: 18 }} />}
                  </IconButton>
                )}
              </Box>
            </Box>
          )
        })}
      </Box>

      {filtered.length === 0 && (
        <Box sx={{ textAlign: 'center', py: 8 }}>
          <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#C0B0A0' }}>
            暂无匹配著作
          </Typography>
        </Box>
      )}

      {/* Password dialog */}
      <Dialog open={pwOpen} onClose={() => { setPwOpen(false); setPwInput(''); setPwError(false) }} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000' }}>管理员验证</DialogTitle>
        <DialogContent>
          <TextField autoFocus fullWidth margin="dense" type="password" label="请输入管理密码"
            value={pwInput} onChange={(e) => { setPwInput(e.target.value); setPwError(false) }}
            error={pwError} helperText={pwError ? '密码错误' : ''}
            onKeyDown={(e) => { if (e.key === 'Enter') handlePwSubmit() }}
            sx={{ '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setPwOpen(false); setPwInput(''); setPwError(false) }}
            sx={{ fontFamily: '"Noto Serif SC", serif', color: '#6D5D4B' }}>取消</Button>
          <Button onClick={handlePwSubmit} variant="contained"
            sx={{ bgcolor: '#8B0000', fontFamily: '"Noto Serif SC", serif', '&:hover': { bgcolor: '#6B0F0F' } }}>
            验证
          </Button>
        </DialogActions>
      </Dialog>

      {/* Edit work dialog */}
      <Dialog open={editDialog.open} onClose={() => setEditDialog({ open: false, work: null, title: '', desc: '', cat: '', tags: [] })} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000' }}>编辑著作</DialogTitle>
        <DialogContent dividers>
          <TextField fullWidth label="书名" size="small" value={editDialog.title}
            onChange={(e) => setEditDialog({ ...editDialog, title: e.target.value })}
            sx={{ mb: 2, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }} />
          <TextField fullWidth label="简介" multiline rows={3} size="small" value={editDialog.desc}
            onChange={(e) => setEditDialog({ ...editDialog, desc: e.target.value })}
            sx={{ mb: 2, '& .MuiInputBase-root': { fontFamily: '"Noto Sans SC", sans-serif' } }} />
          <FormControl fullWidth size="small" sx={{ mb: 2 }}>
            <InputLabel sx={{ fontFamily: '"Noto Serif SC", serif' }}>分类</InputLabel>
            <Select value={editDialog.cat} label="分类"
              onChange={(e) => setEditDialog({ ...editDialog, cat: e.target.value })}
              sx={{ fontFamily: '"Noto Serif SC", serif' }}>
              {categories.map(c => <MenuItem key={c} value={c}>{c}</MenuItem>)}
            </Select>
          </FormControl>
          <Autocomplete multiple freeSolo size="small"
            options={[]}
            value={editDialog.tags}
            onChange={(_, v) => setEditDialog({ ...editDialog, tags: v })}
            renderInput={(params) => (
              <TextField {...params} label="标签" placeholder="输入后回车添加"
                sx={{ '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }} />
            )}
            ChipProps={{ size: 'small', sx: { fontFamily: '"Noto Serif SC", serif', fontSize: 11 } }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditDialog({ open: false, work: null, title: '', desc: '', cat: '', tags: [] })}
            sx={{ fontFamily: '"Noto Serif SC", serif', color: '#6D5D4B' }}>取消</Button>
          <Button variant="contained" onClick={handleSaveEdit}
            sx={{ bgcolor: '#8B0000', fontFamily: '"Noto Serif SC", serif', '&:hover': { bgcolor: '#6B0F0F' } }}>
            保存
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete confirmation */}
      <Dialog open={deleteDialog.open} onClose={() => setDeleteDialog({ open: false, work: null })} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000' }}>删除著作</DialogTitle>
        <DialogContent>
          <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#6D5D4B' }}>
            确定要删除「{deleteDialog.work?.title}」吗？此操作不可撤销。
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialog({ open: false, work: null })}
            sx={{ fontFamily: '"Noto Serif SC", serif', color: '#6D5D4B' }}>取消</Button>
          <Button onClick={handleDeleteConfirm} variant="contained"
            sx={{ bgcolor: '#E57373', fontFamily: '"Noto Serif SC", serif', '&:hover': { bgcolor: '#EF5350' } }}>
            删除
          </Button>
        </DialogActions>
      </Dialog>

      {/* Batch dialog */}
      <Dialog open={batchDialog.open} onClose={() => setBatchDialog({ open: false, cat: '', tags: '' })} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000' }}>批量归类 ({selected.size} 部)</DialogTitle>
        <DialogContent dividers>
          <FormControl fullWidth size="small" sx={{ mb: 2 }}>
            <InputLabel sx={{ fontFamily: '"Noto Serif SC", serif' }}>修改分类为</InputLabel>
            <Select value={batchDialog.cat} label="修改分类为"
              onChange={(e) => setBatchDialog({ ...batchDialog, cat: e.target.value })}
              sx={{ fontFamily: '"Noto Serif SC", serif' }}>
              <MenuItem value="">不修改</MenuItem>
              {categories.map(c => <MenuItem key={c} value={c}>{c}</MenuItem>)}
            </Select>
          </FormControl>
          <TextField fullWidth label="添加标签（逗号分隔）" size="small" value={batchDialog.tags}
            onChange={(e) => setBatchDialog({ ...batchDialog, tags: e.target.value })}
            placeholder="例如: 辩证法, 唯物史观"
            sx={{ '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBatchDialog({ open: false, cat: '', tags: '' })}
            sx={{ fontFamily: '"Noto Serif SC", serif', color: '#6D5D4B' }}>取消</Button>
          <Button variant="contained" onClick={handleBatchApply}
            sx={{ bgcolor: '#8B0000', fontFamily: '"Noto Serif SC", serif', '&:hover': { bgcolor: '#6B0F0F' } }}>
            应用
          </Button>
        </DialogActions>
      </Dialog>

      {/* Category edit dialog */}
      <Dialog open={catDialog.open} onClose={() => { setCatDialog({ open: false, editIdx: -1, newName: '' }); setCatAddName('') }} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000' }}>编辑分类</DialogTitle>
        <DialogContent dividers>
          {categories.map((cat, idx) => (
            <Box key={cat + idx} sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
              {catDialog.editIdx === idx ? (
                <>
                  <TextField
                    autoFocus size="small" fullWidth
                    value={catDialog.newName}
                    onChange={(e) => setCatDialog({ ...catDialog, newName: e.target.value })}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleRenameCategory(idx) }}
                    placeholder={cat}
                    sx={{ '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif', fontSize: 14 } }}
                  />
                  <IconButton size="small" onClick={() => handleRenameCategory(idx)}
                    sx={{ color: '#C41E3A' }}><AddIcon sx={{ fontSize: 18 }} /></IconButton>
                </>
              ) : (
                <>
                  <Box sx={{
                    width: 14, height: 14, borderRadius: '50%', flexShrink: 0,
                    bgcolor: categoryColors[cat] || '#8B0000',
                  }} />
                  <Typography sx={{ flex: 1, fontFamily: '"Noto Serif SC", serif', fontSize: 14, color: '#3E2723' }}>
                    {cat}
                  </Typography>
                  <IconButton size="small"
                    onClick={() => setCatDialog({ open: true, editIdx: idx, newName: cat })}
                    sx={{ color: '#C0B0A0', '&:hover': { color: '#C41E3A' } }}>
                    <EditIcon sx={{ fontSize: 14 }} />
                  </IconButton>
                  <IconButton size="small"
                    onClick={() => handleDeleteCategory(idx)}
                    disabled={categories.length <= 1}
                    sx={{ color: '#E0D5C8', '&:hover': { color: '#E57373' } }}>
                    <DeleteIcon sx={{ fontSize: 14 }} />
                  </IconButton>
                </>
              )}
            </Box>
          ))}
          <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
            <TextField
              size="small" fullWidth placeholder="新分类名称..."
              value={catAddName}
              onChange={(e) => setCatAddName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleAddCategory() }}
              sx={{ '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif', fontSize: 14 } }}
            />
            <IconButton onClick={handleAddCategory} disabled={!catAddName.trim()}
              sx={{ color: '#C41E3A', '&:hover': { color: '#8B0000' } }}>
              <AddIcon sx={{ fontSize: 20 }} />
            </IconButton>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setCatDialog({ open: false, editIdx: -1, newName: '' }); setCatAddName('') }}
            sx={{ fontFamily: '"Noto Serif SC", serif', color: '#6D5D4B' }}>关闭</Button>
        </DialogActions>
      </Dialog>

      {/* Content editor dialog */}
      <Dialog open={contentDialog.open} onClose={() => setContentDialog(prev => ({ ...prev, open: false }))} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', display: 'flex', alignItems: 'center', gap: 1 }}>
          <AutoStoriesIcon /> {contentDialog.work?.title} — 章节编辑
        </DialogTitle>
        <DialogContent dividers>
          {/* Expand/collapse buttons */}
          <Box sx={{ display: 'flex', gap: 1, mb: 1.5 }}>
            <Button size="small" onClick={() => setContentDialog(prev => ({ ...prev, collapsed: {} }))}
              startIcon={<ExpandLessIcon />}
              sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 11, color: '#8B0000' }}>全部展开</Button>
            <Button size="small" onClick={() => {
              const all = {}
              const collect = (nodes) => { nodes.forEach(n => { if (n.children?.length) all[n.id] = true; collect(n.children) }) }
              const tree = buildChapterTree(contentDialog.chapters)
              collect(tree)
              setContentDialog(prev => ({ ...prev, collapsed: all }))
            }}
              startIcon={<ExpandMoreIcon />}
              sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 11, color: '#8B0000' }}>全部折叠</Button>
          </Box>

          <Box sx={{ mb: 2 }}>
            {(() => {
              const tree = buildChapterTree(contentDialog.chapters)
              const ChapterNode = ({ node, depth }) => {
                const hasChildren = node.children && node.children.length > 0
                const isCollapsed = contentDialog.collapsed[node.id]
                const isEditing = contentDialog.editingId === node.id

                return (
                  <React.Fragment key={node.id}>
                    <Box sx={{
                      py: 0.8, px: 1.5, mb: 0.3, borderRadius: 1, ml: depth * 2,
                      bgcolor: isEditing ? '#F5F0E8' : 'transparent',
                      border: isEditing ? '1px solid #D4A843' : '1px solid transparent',
                    }}>
                      {isEditing ? (
                        <Box>
                          <TextField fullWidth size="small" label="章节标题" value={contentDialog.editTitle}
                            onChange={(e) => setContentDialog(prev => ({ ...prev, editTitle: e.target.value }))}
                            sx={{ mb: 1.5, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }} />
                          <FormControl fullWidth size="small" sx={{ mb: 1.5 }}>
                            <InputLabel sx={{ fontFamily: '"Noto Serif SC", serif' }}>父级章节</InputLabel>
                            <Select
                              value={contentDialog.editParentId}
                              label="父级章节"
                              onChange={(e) => setContentDialog(prev => ({ ...prev, editParentId: e.target.value }))}
                              sx={{ fontFamily: '"Noto Serif SC", serif' }}>
                              <MenuItem value="">
                                <em>无（顶层）</em>
                              </MenuItem>
                              {contentDialog.chapters.filter(c => c.id !== node.id).map(c => (
                                <MenuItem key={c.id} value={c.id}>{c.title || '未命名'}</MenuItem>
                              ))}
                            </Select>
                          </FormControl>
                          <TextField fullWidth multiline minRows={4} maxRows={12} label="章节内容"
                            value={contentDialog.editContent}
                            onChange={(e) => setContentDialog(prev => ({ ...prev, editContent: e.target.value }))}
                            sx={{ mb: 1, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif', fontSize: 15 } }} />
                          <Box sx={{ display: 'flex', gap: 1 }}>
                            <Button variant="contained" size="small" onClick={handleContentSave}
                              sx={{ bgcolor: '#C41E3A', fontFamily: '"Noto Serif SC", serif', '&:hover': { bgcolor: '#8B0000' } }}>保存</Button>
                            <Button size="small" onClick={() => setContentDialog(prev => ({ ...prev, editingId: null }))}
                              sx={{ fontFamily: '"Noto Serif SC", serif', color: '#6D5D4B' }}>取消</Button>
                          </Box>
                        </Box>
                      ) : (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          {hasChildren ? (
                            <IconButton size="small" onClick={() => setContentDialog(prev => ({ ...prev, collapsed: { ...prev.collapsed, [node.id]: !prev.collapsed[node.id] } }))}
                              sx={{ p: 0, color: '#8B0000' }}>
                              {isCollapsed ? <ExpandMoreIcon sx={{ fontSize: 16 }} /> : <ExpandLessIcon sx={{ fontSize: 16 }} />}
                            </IconButton>
                          ) : (
                            <Box sx={{ width: 16 }} />
                          )}
                          <Typography sx={{
                            flex: 1, fontFamily: '"Noto Serif SC", serif', fontSize: 14, color: depth > 0 ? '#555' : '#3E2723',
                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                            fontWeight: depth === 0 ? 600 : 400,
                          }}>
                            {(depth > 0 ? '└ ' : '')}{node.title || '未命名'}
                          </Typography>
                          <IconButton size="small" onClick={() => handleContentEdit(node)}
                            sx={{ color: '#C0B0A0', '&:hover': { color: '#C41E3A' } }}>
                            <EditIcon sx={{ fontSize: 14 }} />
                          </IconButton>
                          <IconButton size="small" onClick={() => handleContentDelete(node.id)}
                            sx={{ color: '#E0D5C8', '&:hover': { color: '#E57373' } }}>
                            <DeleteIcon sx={{ fontSize: 14 }} />
                          </IconButton>
                          <IconButton size="small" onClick={() => handleContentAdd(node.id)}
                            title="添加子章节"
                            sx={{ color: '#C0B0A0', '&:hover': { color: '#4CAF50' } }}>
                            <AddIcon sx={{ fontSize: 14 }} />
                          </IconButton>
                        </Box>
                      )}
                    </Box>
                    {hasChildren && !isCollapsed && node.children.map(child => (
                      <ChapterNode key={child.id} node={child} depth={depth + 1} />
                    ))}
                  </React.Fragment>
                )
              }
              return tree.length > 0 ? tree.map(node => <ChapterNode key={node.id} node={node} depth={0} />) : (
                <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#6D5D4B', opacity: 0.6, textAlign: 'center', py: 4 }}>
                  暂无章节
                </Typography>
              )
            })()}
          </Box>
          <Button startIcon={<AddIcon />} onClick={() => handleContentAdd()}
            variant="outlined" fullWidth
            sx={{ fontFamily: '"Noto Serif SC", serif', borderColor: '#D4A843', color: '#D4A843', '&:hover': { borderColor: '#C41E3A', color: '#C41E3A' } }}>
            新增顶层章节
          </Button>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setContentDialog(prev => ({ ...prev, open: false }))}
            sx={{ fontFamily: '"Noto Serif SC", serif', color: '#6D5D4B' }}>关闭</Button>
        </DialogActions>
      </Dialog>

    </div>
  )
}
