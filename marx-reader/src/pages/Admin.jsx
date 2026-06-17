import React, { useState, useRef, useMemo } from 'react'
import {
  Box, Typography, Tabs, Tab, TextField, Button, Select, MenuItem,
  FormControl, InputLabel, Paper, Alert, IconButton, CircularProgress,
  Chip, Drawer, List, ListItemButton, ListItemText,
} from '@mui/material'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import CloseIcon from '@mui/icons-material/Close'
import AddIcon from '@mui/icons-material/Add'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import LogoutIcon from '@mui/icons-material/Logout'
import DeleteIcon from '@mui/icons-material/Delete'
import TocIcon from '@mui/icons-material/Toc'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import UndoIcon from '@mui/icons-material/Undo'
import RestoreFromTrashIcon from '@mui/icons-material/RestoreFromTrash'
import RestoreIcon from '@mui/icons-material/Restore'
import DeleteForeverIcon from '@mui/icons-material/DeleteForever'
import { useAdmin } from '../store/AdminContext'
import JSZip from 'jszip'

const AUTH_KEY = 'marx-admin-auth'

// ============================================================
// EPUB Parsing utilities
// ============================================================
function parseContainerXml(xml) {
  const m = xml.match(/full-path="([^"]+)"/i)
  return m ? m[1] : 'OEBPS/content.opf'
}

function parseOpfSpine(xml) {
  const items = {}
  const manifestRegex = /<item[^>]+>/gi
  let m
  while ((m = manifestRegex.exec(xml)) !== null) {
    const attrs = m[0]
    const id = (attrs.match(/id="([^"]*)"/i) || [])[1]
    const href = (attrs.match(/href="([^"]*)"/i) || [])[1]
    if (id && href) items[id] = href
  }
  const spineRegex = /<itemref[^>]+>/gi
  const order = []
  while ((m = spineRegex.exec(xml)) !== null) {
    const idref = (m[0].match(/idref="([^"]*)"/i) || [])[1]
    if (idref) order.push(idref)
  }
  return order.map(idref => {
    const href = items[idref]
    if (!href) return null
    return { id: idref, href }
  }).filter(Boolean)
}

function extractPlainText(html) {
  let text = html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<head[^>]*>[\s\S]*?<\/head>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<p[^>]*>/gi, '\n')
    .replace(/<\/p>/gi, '')
    .replace(/<div[^>]*>/gi, '\n')
    .replace(/<\/div>/gi, '')
    .replace(/<h[1-6][^>]*>/gi, '\n')
    .replace(/<\/h[1-6]>/gi, '\n\n')
    .replace(/<li[^>]*>/gi, '\n')
    .replace(/<\/li>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(parseInt(n)))
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
  return text
}

function extractChapterTitle(html) {
  const hMatch = html.match(/<h[1-3][^>]*>([^<]+)<\/h[1-3]>/i)
  if (hMatch) return hMatch[1].trim()
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i)
  if (titleMatch) return titleMatch[1].trim()
  return ''
}

function extractEpubMeta(zip) {
  let title = ''
  let author = ''
  try {
    const containerFile = zip.file('META-INF/container.xml')
    if (containerFile) {
      const containerXml = containerFile.async ? '' : ''
    }
    const opfFiles = Object.keys(zip.files).filter(f => f.endsWith('.opf'))
    if (opfFiles.length > 0) {
      const opfFile = zip.file(opfFiles[0])
      if (opfFile) {
        opfFile.async('text').then(opfXml => {
          const t = (opfXml.match(/<dc:title[^>]*>([^<]*)<\/dc:title>/i) || [])[1] || ''
          const c = (opfXml.match(/<dc:creator[^>]*>([^<]*)<\/dc:creator>/i) || [])[1] || ''
          title = t
          author = c
        })
      }
    }
  } catch { /* ignore */ }
  return { title, author }
}

// ============================================================
// EPUB Import Tab
// ============================================================
function EpubImportTab() {
  const { createWork, setChapters } = useAdmin()
  const fileRef = useRef(null)
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [extracted, setExtracted] = useState(null)
  const [workName, setWorkName] = useState('')
  const [workAuthor, setWorkAuthor] = useState('')
  const [success, setSuccess] = useState('')
  const [progress, setProgress] = useState('')

  const handleFile = async (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    setFile(f)
    setError('')
    setExtracted(null)
    setSuccess('')

    setLoading(true)
    try {
      setProgress('正在读取文件...')
      const arrayBuffer = await f.arrayBuffer()

      setProgress('正在解压EPUB...')
      const zip = await JSZip.loadAsync(arrayBuffer)

      const containerFile = zip.file('META-INF/container.xml')
      if (!containerFile) throw new Error('不是有效的EPUB文件（缺少META-INF/container.xml）')

      setProgress('正在读取目录结构...')
      const containerXml = await containerFile.async('text')
      const opfPath = parseContainerXml(containerXml)
      const baseDir = opfPath.includes('/') ? opfPath.substring(0, opfPath.lastIndexOf('/') + 1) : ''

      const opfFile = zip.file(opfPath)
      if (!opfFile) throw new Error(`找不到OPF文件: ${opfPath}`)

      const opfXml = await opfFile.async('text')
      const spineEntries = parseOpfSpine(opfXml)

      // Extract metadata
      const metaTitle = (opfXml.match(/<dc:title[^>]*>([^<]*)<\/dc:title>/i) || [])[1] ||
                        f.name.replace(/\.epub$/i, '')
      const metaAuthor = (opfXml.match(/<dc:creator[^>]*>([^<]*)<\/dc:creator>/i) || [])[1] || ''
      setWorkName(metaTitle)
      setWorkAuthor(metaAuthor)

      if (spineEntries.length === 0) throw new Error('EPUB中未找到任何内容章节')

      setProgress(`正在提取文本 (0/${spineEntries.length})...`)

      const chs = []
      for (let i = 0; i < spineEntries.length; i++) {
        const entry = spineEntries[i]
        const contentPath = (entry.href.startsWith('/') || entry.href.startsWith('http'))
          ? entry.href : baseDir + entry.href

        const contentFile = zip.file(contentPath)
        if (!contentFile) continue

        const html = await contentFile.async('text')
        const text = extractPlainText(html)
        if (!text.trim()) continue

        const hTitle = extractChapterTitle(html) || entry.id.replace(/[-_]/g, ' ').trim()

        chs.push({
          title: hTitle || `第${chs.length + 1}章`,
          content: text.trim(),
          order: chs.length,
        })

        if (i % 5 === 0 || i === spineEntries.length - 1) {
          setProgress(`正在提取文本 (${i + 1}/${spineEntries.length})...`)
        }
      }

      if (chs.length === 0) {
        setError('未能从EPUB文件中提取到任何章节内容')
      } else {
        // Detect chapter hierarchy from heading levels
        detectChapterHierarchy(chs)
        setExtracted({ chapters: chs, count: chs.length })
      }
    } catch (err) {
      setError(`EPUB解析失败: ${err.message}`)
      console.error(err)
    }
    setLoading(false)
    setProgress('')
  }

  const detectChapterHierarchy = (chs) => {
    // Assign temp IDs for parent linking
    chs.forEach((ch, i) => { ch._tid = `ep_${i}` })

    // Title patterns
    const isContainer = (title) =>
      /^第[一二三四五六七八九十\d]+[篇卷部编]/.test(title) ||
      /^(Part|Book|Volume)\s/i.test(title)

    const isChapter = (title) =>
      /^第[一二三四五六七八九十\d]+[章节]/.test(title) ||
      /^(Chapter|Section|第[一二三四五六七八九十\d]+节)\s/i.test(title)

    let currentParentId = null
    chs.forEach(ch => {
      if (isContainer(ch.title)) {
        ch.parentId = null
        currentParentId = ch._tid
      } else if (currentParentId && isChapter(ch.title)) {
        ch.parentId = currentParentId
      } else if (currentParentId) {
        // Generic content under a parent
        ch.parentId = currentParentId
      } else {
        ch.parentId = null
      }
    })
  }

  const handleImport = async () => {
    if (!extracted || !workName.trim()) return
    const finalName = workName.trim()
    const finalAuthor = workAuthor.trim()

    // Generate real IDs and resolve parent references
    const idMap = {}
    const resolvedChapters = extracted.chapters.map(ch => {
      const realId = `ep_ch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
      idMap[ch._tid] = realId
      return { ...ch, id: realId }
    })
    // Resolve parent IDs
    resolvedChapters.forEach(ch => {
      if (ch.parentId && idMap[ch.parentId]) {
        ch.parentId = idMap[ch.parentId]
      }
      delete ch._tid
    })

    const workId = createWork({
      title: finalName,
      author: finalAuthor,
      category: '政治',
      cover: 'linear-gradient(135deg, #C41E3A, #8B0000)',
      description: `从EPUB导入。共 ${extracted.count} 章。`,
      epubSource: true,
    })

    setChapters(workId, resolvedChapters)
    setSuccess(`「${finalName}」已创建，共 ${extracted.count} 章`)
    setExtracted(null)
    setFile(null)
    setWorkName('')
    setWorkAuthor('')
  }

  return (
    <Box>
      <Typography variant="subtitle1" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: 2, fontWeight: 600 }}>
        上传 EPUB 文件
      </Typography>

      <Paper variant="outlined" sx={{ p: 3, textAlign: 'center', cursor: loading ? 'default' : 'pointer', bgcolor: '#FDF8F0', borderColor: '#E8DDD0' }}
        onClick={() => !loading && fileRef.current?.click()}>
        <input ref={fileRef} type="file" accept=".epub" hidden onChange={handleFile} />
        {loading ? (
          <Box>
            <CircularProgress size={32} sx={{ color: '#C41E3A', mb: 1 }} />
            <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810' }}>
              {progress || '正在解析...'}
            </Typography>
          </Box>
        ) : (
          <>
            <UploadFileIcon sx={{ fontSize: 40, color: '#C41E3A', mb: 1 }} />
            <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810' }}>
              {file ? file.name : '点击选择 EPUB 文件'}
            </Typography>
            <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.5 }}>
              自动创建新著作，支持 .epub 格式
            </Typography>
          </>
        )}
      </Paper>

      {error && <Alert severity="error" sx={{ mt: 2, fontFamily: '"Noto Serif SC", serif' }}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mt: 2, fontFamily: '"Noto Serif SC", serif' }} onClose={() => setSuccess('')}>{success}</Alert>}

      {extracted && (
        <Box sx={{ mt: 3 }}>
          <Alert severity="info" sx={{ fontFamily: '"Noto Serif SC", serif', mb: 3 }}>
            已解析 {extracted.count} 个章节。请设置著作名称后导入。
          </Alert>

          <TextField fullWidth label="著作名称" value={workName}
            onChange={(e) => setWorkName(e.target.value)}
            sx={{ mb: 2, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }} />
          <TextField fullWidth label="作者" value={workAuthor}
            onChange={(e) => setWorkAuthor(e.target.value)}
            sx={{ mb: 2, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }} />

          <Box sx={{ mb: 2, maxHeight: '35vh', overflowY: 'auto' }}>
            <Typography variant="subtitle2" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: 1 }}>
              章节预览
            </Typography>
            {extracted.chapters.slice(0, 15).map((ch, i) => (
              <Paper key={i} variant="outlined" sx={{ p: 1, mb: 0.5, bgcolor: '#FDF8F0' }}>
                <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 600, color: '#8B0000' }}>
                  {ch.title}
                </Typography>
                <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.6, ml: 1 }}>
                  {ch.content.slice(0, 60)}...
                </Typography>
              </Paper>
            ))}
            {extracted.count > 15 && (
              <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.5, display: 'block', mt: 1 }}>
                ...还有 {extracted.count - 15} 章
              </Typography>
            )}
          </Box>

          <Button fullWidth variant="contained" onClick={handleImport} disabled={!workName.trim()}
            sx={{ bgcolor: '#C41E3A', fontFamily: '"Noto Serif SC", serif', py: 1.2, '&:hover': { bgcolor: '#8B0000' } }}>
            创建著作并导入 {extracted.count} 章
          </Button>
        </Box>
      )}
    </Box>
  )
}

// ============================================================
// Content Editor Tab - Document-style editor with chapter TOC
// ============================================================
function ContentEditorTab() {
  const { adminData, updateChapter, removeChapter, updateWorkMeta, trashWork } = useAdmin()
  const [selectedWorkId, setSelectedWorkId] = useState('')
  const [tocOpen, setTocOpen] = useState(false)
  const [collapsedToc, setCollapsedToc] = useState({})
  const [editingTitleId, setEditingTitleId] = useState(null)
  const [editTitleValue, setEditTitleValue] = useState('')
  const [undoStack, setUndoStack] = useState([])
  const [lastUndoLabel, setLastUndoLabel] = useState('')
  const contentRefs = useRef({})
  const saveTimers = useRef({})

  const adminWorkIds = Object.keys(adminData.works).filter(wid => adminData.works[wid].__isNew)

  const rawChapters = useMemo(() => {
    if (!selectedWorkId) return []
    const workData = adminData.works[selectedWorkId]
    if (!workData?.chapters) return []
    return Object.entries(workData.chapters).map(([id, data]) => ({
      id,
      title: data.title || id,
      content: data.content || '',
      parentId: data.parentId || null,
      order: data.order || 0,
    }))
  }, [adminData, selectedWorkId])

  const flatChapters = useMemo(() => {
    const flat = []
    const visited = new Set()
    const flatten = (parentId, depth) => {
      rawChapters
        .filter(c => (c.parentId || null) === (parentId || null) && !visited.has(c.id))
        .sort((a, b) => a.order - b.order)
        .forEach(c => {
          visited.add(c.id)
          flat.push({ ...c, _depth: depth })
          flatten(c.id, depth + 1)
        })
    }
    flatten(null, 0)
    return flat
  }, [rawChapters])

  const chapterTree = useMemo(() => {
    const buildTree = (parentId) => {
      return rawChapters
        .filter(c => (c.parentId || null) === (parentId || null))
        .sort((a, b) => a.order - b.order)
        .map(c => ({ ...c, children: buildTree(c.id) }))
    }
    return buildTree(null)
  }, [rawChapters])

  const selectedWork = adminData.works[selectedWorkId]

  // Undo: save snapshot before mutation
  const snapshotChapters = () => {
    const workData = adminData.works[selectedWorkId]
    if (!workData?.chapters) return null
    return JSON.parse(JSON.stringify(workData.chapters))
  }

  const pushUndo = (label, prevChapters) => {
    if (!prevChapters) return
    setUndoStack(prev => [...prev.slice(-19), { label, chapters: prevChapters }])
    setLastUndoLabel(label)
  }

  const handleUndo = () => {
    if (undoStack.length === 0 || !selectedWorkId) return
    const last = undoStack[undoStack.length - 1]
    setUndoStack(prev => prev.slice(0, -1))

    // Restore all chapters at once via setChapters (batch)
    const chArray = Object.entries(last.chapters).map(([id, data]) => ({
      id, title: data.title || id, content: data.content || '', parentId: data.parentId || null, order: data.order || 0
    }))
    // Use setChapters from context - need to access via useAdmin
    // Actually we'll use updateChapter in a loop - but we need batching
    // Simpler: just set through the admin data directly
    // We'll use the updateChapter API in a loop
    Object.entries(last.chapters).forEach(([chId, data]) => {
      updateChapter(selectedWorkId, chId, {
        title: data.title, content: data.content, parentId: data.parentId, order: data.order
      })
    })
    // Remove chapters not in snapshot
    const currentChapters = adminData.works[selectedWorkId]?.chapters || {}
    Object.keys(currentChapters).forEach(chId => {
      if (!last.chapters[chId]) {
        removeChapter(selectedWorkId, chId)
      }
    })
    setLastUndoLabel('')
  }

  // Indent: make child of previous sibling
  const handleIndent = (chId) => {
    const ch = rawChapters.find(c => c.id === chId)
    if (!ch || ch.parentId) return
    const siblings = rawChapters.filter(c => (c.parentId || null) === (ch.parentId || null)).sort((a, b) => a.order - b.order)
    const idx = siblings.findIndex(c => c.id === chId)
    if (idx <= 0) return
    const prev = siblings[idx - 1]
    const snap = snapshotChapters()
    updateChapter(selectedWorkId, chId, { parentId: prev.id })
    pushUndo(`缩进「${ch.title}」`, snap)
  }

  const handleOutdent = (chId) => {
    const ch = rawChapters.find(c => c.id === chId)
    if (!ch || !ch.parentId) return
    const parent = rawChapters.find(c => c.id === ch.parentId)
    const snap = snapshotChapters()
    updateChapter(selectedWorkId, chId, { parentId: parent?.parentId || null })
    pushUndo(`反缩进「${ch.title}」`, snap)
  }

  const handleDeleteChapter = (chId) => {
    const ch = rawChapters.find(c => c.id === chId)
    const snap = snapshotChapters()
    const siblings = rawChapters.filter(c => (c.parentId || null) === (ch.parentId || null)).sort((a, b) => a.order - b.order)
    const idx = siblings.findIndex(c => c.id === chId)
    if (idx > 0) {
      const prev = siblings[idx - 1]
      updateChapter(selectedWorkId, prev.id, {
        content: (prev.content || '') + '\n\n' + (ch.title ? '【' + ch.title + '】\n' : '') + (ch.content || '')
      })
    }
    removeChapter(selectedWorkId, chId)
    if (editingTitleId === chId) setEditingTitleId(null)
    pushUndo(`删除「${ch.title}」`, snap)
  }

  const handleTitleEditStart = (ch) => {
    setEditingTitleId(ch.id)
    setEditTitleValue(ch.title)
  }

  const handleTitleEditSave = (chId) => {
    if (editTitleValue.trim()) {
      const snap = snapshotChapters()
      updateChapter(selectedWorkId, chId, { title: editTitleValue.trim() })
      pushUndo(`修改标题`, snap)
    }
    setEditingTitleId(null)
  }

  const handleContentChange = (chId, newContent) => {
    if (saveTimers.current[chId]) clearTimeout(saveTimers.current[chId])
    saveTimers.current[chId] = setTimeout(() => {
      updateChapter(selectedWorkId, chId, { content: newContent })
    }, 600)
  }

  const handleContentBlurSave = (chId, oldContent, newContent) => {
    if (newContent !== oldContent) {
      const snap = snapshotChapters()
      if (saveTimers.current[chId]) clearTimeout(saveTimers.current[chId])
      updateChapter(selectedWorkId, chId, { content: newContent })
      pushUndo(`编辑正文`, snap)
    }
  }

  const handleAddChapter = (parentId) => {
    const newId = `ch_${Date.now()}`
    const snap = snapshotChapters()
    const maxOrder = Math.max(0, ...rawChapters.filter(c => (c.parentId || null) === (parentId || null)).map(c => c.order)) + 1
    updateChapter(selectedWorkId, newId, { title: '新章节', content: '', parentId, order: maxOrder })
    pushUndo('添加章节', snap)
    setTimeout(() => {
      setEditingTitleId(newId)
      setEditTitleValue('新章节')
    }, 100)
  }

  const scrollToChapter = (chId) => {
    const el = contentRefs.current[chId]
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handleWorkMeta = () => {
    if (!selectedWork?._isNew) return
    const newTitle = window.prompt('著作名称', selectedWork.title)
    if (newTitle && newTitle.trim()) updateWorkMeta(selectedWorkId, { title: newTitle.trim() })
    const newAuthor = window.prompt('作者', selectedWork.author || '')
    if (newAuthor !== null) updateWorkMeta(selectedWorkId, { author: newAuthor.trim() })
  }

  const handleDeleteWork = () => {
    if (!selectedWork?._isNew) return
    if (!window.confirm(`将「${selectedWork.title}」移入回收站？可随时恢复。`)) return
    trashWork(selectedWorkId)
    setSelectedWorkId('')
  }

  return (
    <Box>
      <Typography variant="subtitle1" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: 2, fontWeight: 600 }}>
        著作内容编辑
      </Typography>

      <FormControl fullWidth sx={{ mb: 2 }}>
        <InputLabel sx={{ fontFamily: '"Noto Serif SC", serif' }}>选择著作</InputLabel>
        <Select value={selectedWorkId} onChange={(e) => { setSelectedWorkId(e.target.value); setUndoStack([]); setLastUndoLabel('') }}
          sx={{ fontFamily: '"Noto Serif SC", serif' }}>
          {adminWorkIds.map(wid => (
            <MenuItem key={wid} value={wid} sx={{ fontFamily: '"Noto Serif SC", serif' }}>
              {adminData.works[wid].title} — {adminData.works[wid].author || '未知'}
            </MenuItem>
          ))}
        </Select>
      </FormControl>

      {selectedWork && (
        <>
          {/* Toolbar */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography variant="body2" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 600, color: '#2C1810' }}>
                {selectedWork.title}
              </Typography>
              <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.5 }}>
                {selectedWork.author || ''} · {rawChapters.length} 章
              </Typography>
              {selectedWork.epubSource && <Chip label="EPUB" size="small" sx={{ bgcolor: '#D4A843', color: '#2C1810', fontSize: 9, height: 18 }} />}
            </Box>
            <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
              {undoStack.length > 0 && (
                <Button size="small" onClick={handleUndo} startIcon={<UndoIcon />}
                  sx={{ color: '#C41E3A', fontFamily: '"Noto Serif SC", serif', fontSize: 11, mr: 1 }}>
                  撤销{lastUndoLabel ? `(${lastUndoLabel})` : ''}
                </Button>
              )}
              {selectedWork._isNew && (
                <Button size="small" onClick={handleWorkMeta} sx={{ color: '#C41E3A', fontFamily: '"Noto Serif SC", serif', fontSize: 12 }}>修改信息</Button>
              )}
              <Button size="small" onClick={() => handleAddChapter(null)} startIcon={<AddIcon />} sx={{ color: '#C41E3A', fontFamily: '"Noto Serif SC", serif' }}>添加章节</Button>
              <IconButton size="small" onClick={() => setTocOpen(true)} sx={{ color: '#8B0000' }}><TocIcon /></IconButton>
              <Button size="small" onClick={handleDeleteWork} color="error" startIcon={<DeleteIcon />}
                sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 12 }}>删除</Button>
            </Box>
          </Box>

          {/* Continuous content document */}
          <Paper variant="outlined" sx={{ p: 4, bgcolor: '#FDF8F0', minHeight: '55vh', maxHeight: '65vh', overflowY: 'auto', borderRadius: 2 }}>
            {flatChapters.length === 0 ? (
              <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.4, textAlign: 'center', mt: 4 }}>
                尚无章节，点击"添加章节"开始编辑
              </Typography>
            ) : (
              flatChapters.map((ch) => {
                const savedContent = useRef(ch.content)
                return (
                  <Box key={ch.id} ref={el => { contentRefs.current[ch.id] = el }} sx={{ mb: 4, '&:last-child': { mb: 0 } }}>
                    {/* Title */}
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 1.5, ml: ch._depth * 2 }}>
                      {editingTitleId === ch.id ? (
                        <TextField fullWidth size="small" value={editTitleValue}
                          onChange={(e) => setEditTitleValue(e.target.value)}
                          onBlur={() => handleTitleEditSave(ch.id)}
                          onKeyDown={(e) => { if (e.key === 'Enter') handleTitleEditSave(ch.id) }}
                          autoFocus
                          InputProps={{ sx: { fontFamily: '"Noto Serif SC", serif', fontWeight: 700, fontSize: ch._depth > 0 ? 14 : 16, color: ch._depth > 0 ? '#555' : '#8B0000' } }}
                          sx={{ '& .MuiOutlinedInput-root': { '& fieldset': { borderColor: '#C41E3A' } } }} />
                      ) : (
                        <Typography onClick={() => handleTitleEditStart(ch)}
                          sx={{
                            flex: 1, fontFamily: '"Noto Serif SC", serif', fontWeight: ch._depth > 0 ? 600 : 700,
                            fontSize: ch._depth > 0 ? 14 : 16, color: ch._depth > 0 ? '#555' : '#8B0000',
                            cursor: 'pointer', py: 0.5, px: 1, borderRadius: 1,
                            border: '1px solid transparent', '&:hover': { borderColor: '#E8DDD0', bgcolor: '#FFF8F0' }
                          }}>
                          {ch.title}
                        </Typography>
                      )}
                    </Box>
                    {/* Content */}
                    <textarea
                      value={ch.content}
                      onChange={(e) => handleContentChange(ch.id, e.target.value)}
                      placeholder="..."
                      style={{
                        width: '100%', minHeight: 80, padding: '8px 12px', fontFamily: '"Noto Serif SC", serif',
                        fontSize: 14, lineHeight: 2.0, border: 'none', resize: 'vertical', outline: 'none',
                        background: 'transparent', color: '#2C1810',
                      }}
                      onFocus={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.6)'; savedContent.current = e.currentTarget.value }}
                      onBlur={e => {
                        e.currentTarget.style.background = 'transparent'
                        handleContentBlurSave(ch.id, savedContent.current, e.currentTarget.value)
                      }}
                    />
                  </Box>
                )
              })
            )}
          </Paper>

          <Typography variant="caption" sx={{ display: 'block', mt: 1, textAlign: 'center', color: '#2C1810', opacity: 0.4, fontFamily: '"Noto Serif SC", serif' }}>
            点击标题可编辑 · 左侧目录按钮管理章节层级 · 误操作可用撤销恢复
          </Typography>
        </>
      )}

      {/* TOC Drawer (left) - matching Read.jsx style */}
      <Drawer anchor="left" open={tocOpen} onClose={() => setTocOpen(false)}>
        <Box sx={{ width: 300, p: 2, bgcolor: '#FDF8F0', height: '100%', overflow: 'auto' }}>
          <div className="flex items-center justify-between mb-3">
            <Typography variant="h6" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000' }}>章节目录</Typography>
            <IconButton size="small" onClick={() => setTocOpen(false)}><CloseIcon fontSize="small" /></IconButton>
          </div>
          <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5, display: 'block', mb: 2 }}>
            {selectedWork?.title || ''} · {rawChapters.length} 章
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
                      selected={false}
                      sx={{
                        pl: 1 + depth * 2.5, py: 0.6, borderRadius: 1, mb: 0.25,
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
                        <Typography variant="caption" sx={{ color: '#999', fontFamily: '"Noto Serif SC", serif', mr: 1 }}>{node.children.length}</Typography>
                      )}
                      {/* Indent / Outdent */}
                      <Box sx={{ display: 'flex', gap: 0.5, mr: 0.5 }}>
                        <IconButton size="small" onClick={(e) => { e.stopPropagation(); handleIndent(node.id) }}
                          disabled={node.parentId}
                          sx={{ p: 0, color: node.parentId ? '#ddd' : '#888' }}>
                          <ChevronRightIcon sx={{ fontSize: 18 }} />
                        </IconButton>
                        <IconButton size="small" onClick={(e) => { e.stopPropagation(); handleOutdent(node.id) }}
                          disabled={!node.parentId}
                          sx={{ p: 0, color: node.parentId ? '#888' : '#ddd' }}>
                          <ChevronLeftIcon sx={{ fontSize: 18 }} />
                        </IconButton>
                      </Box>
                      {/* Delete */}
                      <IconButton size="small" onClick={(e) => {
                        e.stopPropagation()
                        if (window.confirm(`删除「${node.title}」？文本将合并到上一章节。`)) handleDeleteChapter(node.id)
                      }}
                        sx={{ p: 0, color: '#ccc', '&:hover': { color: '#C41E3A' }, ml: 0.5 }}>
                        <DeleteIcon sx={{ fontSize: 16 }} />
                      </IconButton>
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
          <Box sx={{ mt: 2, pt: 1, borderTop: '1px solid #E8DDD0' }}>
            <Button fullWidth size="small" startIcon={<AddIcon />} onClick={() => { handleAddChapter(null); setTocOpen(false) }}
              sx={{ fontFamily: '"Noto Serif SC", serif', color: '#C41E3A' }}>
              添加顶层章节
            </Button>
          </Box>
        </Box>
      </Drawer>
    </Box>
  )
}

// ============================================================
// Trash / Recycle Bin Tab
// ============================================================
function TrashTab() {
  const { getTrash, restoreWork, purgeWork } = useAdmin()
  const [trash, setTrash] = useState(() => getTrash())

  const refresh = () => setTrash(getTrash())

  const handleRestore = (workId) => {
    if (restoreWork(workId)) refresh()
  }

  const handlePurge = (workId) => {
    const w = trash.find(t => t.id === workId)
    if (!window.confirm(`彻底删除「${w?.title}」？此操作不可恢复。`)) return
    purgeWork(workId)
    refresh()
  }

  const handlePurgeAll = () => {
    if (!window.confirm('彻底清空回收站？所有著作将被永久删除。')) return
    trash.forEach(w => purgeWork(w.id))
    refresh()
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="subtitle1" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', fontWeight: 600 }}>
          回收站 ({trash.length})
        </Typography>
        {trash.length > 0 && (
          <Button size="small" onClick={handlePurgeAll} color="error" startIcon={<DeleteForeverIcon />}
            sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 12 }}>清空回收站</Button>
        )}
      </Box>

      {trash.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center', bgcolor: '#FDF8F0' }}>
          <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.4 }}>
            回收站为空
          </Typography>
        </Paper>
      ) : (
        trash.map(w => (
          <Paper key={w.id} variant="outlined" sx={{ p: 2, mb: 1, bgcolor: '#FDF8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box>
              <Typography variant="body2" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 600, color: '#2C1810' }}>
                {w.title}
              </Typography>
              <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.5 }}>
                {w.author || '未知作者'} · {Object.keys(w.chapters || {}).length} 章
                · 删除于 {new Date(w.trashedAt).toLocaleString('zh-CN')}
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 0.5 }}>
              <Button size="small" onClick={() => handleRestore(w.id)} startIcon={<RestoreIcon />}
                sx={{ color: '#C41E3A', fontFamily: '"Noto Serif SC", serif', fontSize: 12 }}>恢复</Button>
              <Button size="small" onClick={() => handlePurge(w.id)} startIcon={<DeleteForeverIcon />}
                sx={{ color: '#999', fontFamily: '"Noto Serif SC", serif', fontSize: 12 }}>彻底删除</Button>
            </Box>
          </Paper>
        ))
      )}
    </Box>
  )
}

// ============================================================
// Admin Login
// ============================================================
function AdminLogin({ onLogin }) {
  const [account, setAccount] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')

  const storedAuth = () => {
    try { return JSON.parse(localStorage.getItem(AUTH_KEY)) } catch { return null }
  }
  const isFirstTime = !storedAuth()

  const handleSubmit = (e) => {
    e.preventDefault()
    setError('')
    if (!account.trim() || !password.trim()) { setError('账号和密码不能为空'); return }
    if (isFirstTime) {
      if (password !== confirmPassword) { setError('两次密码不一致'); return }
      if (password.length < 4) { setError('密码至少4位'); return }
      localStorage.setItem(AUTH_KEY, JSON.stringify({ account: account.trim(), password: password.trim() }))
      onLogin()
    } else {
      const stored = storedAuth()
      if (account.trim() === stored.account && password === stored.password) {
        onLogin()
      } else {
        setError('账号或密码错误')
      }
    }
  }

  return (
    <Box sx={{ maxWidth: 400, mx: 'auto', mt: 8, p: 4 }}>
      <Typography variant="h5" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: 2, fontWeight: 700, textAlign: 'center' }}>
        管理后台
      </Typography>
      <Typography variant="body2" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', mb: 3, textAlign: 'center', opacity: 0.7 }}>
        {isFirstTime ? '首次使用，请设置管理员账号和密码' : '请输入管理员账号和密码'}
      </Typography>
      <form onSubmit={handleSubmit}>
        <TextField fullWidth label="账号" value={account} onChange={(e) => setAccount(e.target.value)}
          autoFocus sx={{ mb: 2, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }} />
        <TextField fullWidth label="密码" type="password" value={password}
          onChange={(e) => setPassword(e.target.value)}
          sx={{ mb: 2, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }} />
        {isFirstTime && (
          <TextField fullWidth label="确认密码" type="password" value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            sx={{ mb: 2, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }} />
        )}
        {error && <Alert severity="error" sx={{ mb: 2, fontFamily: '"Noto Serif SC", serif' }}>{error}</Alert>}
        <Button type="submit" fullWidth variant="contained"
          sx={{ bgcolor: '#C41E3A', fontFamily: '"Noto Serif SC", serif', py: 1.2, '&:hover': { bgcolor: '#8B0000' } }}>
          {isFirstTime ? '设置并进入' : '登录'}
        </Button>
      </form>
    </Box>
  )
}

// ============================================================
// Main Admin Page
// ============================================================
export default function AdminPage() {
  const [loggedIn, setLoggedIn] = useState(false)
  const [tab, setTab] = useState(0)

  if (!loggedIn) {
    return <AdminLogin onLogin={() => setLoggedIn(true)} />
  }

  return (
    <Box sx={{ maxWidth: 900, mx: 'auto', px: 3, py: 4 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', fontWeight: 700 }}>
          管理后台
        </Typography>
        <Button size="small" onClick={() => setLoggedIn(false)} startIcon={<LogoutIcon />}
          sx={{ color: '#999', fontFamily: '"Noto Serif SC", serif' }}>
          退出
        </Button>
      </Box>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} centered
        sx={{ mb: 3, '& .MuiTab-root': { fontFamily: '"Noto Serif SC", serif', color: '#8B0000' },
          '& .Mui-selected': { color: '#C41E3A' },
          '& .MuiTabs-indicator': { bgcolor: '#C41E3A' } }}>
        <Tab label="EPUB 导入" />
        <Tab label="内容编辑" />
        <Tab label="回收站" icon={<RestoreFromTrashIcon fontSize="small" />} iconPosition="start" />
      </Tabs>

      {tab === 0 && <EpubImportTab />}
      {tab === 1 && <ContentEditorTab />}
      {tab === 2 && <TrashTab />}
    </Box>
  )
}
