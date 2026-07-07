import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Typography, Chip, Box, Tabs, Tab, Card, CardContent, Button, Snackbar, Alert, CircularProgress, IconButton, Tooltip, Dialog, DialogTitle, DialogContent, DialogActions, TextField } from '@mui/material'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import DescriptionIcon from '@mui/icons-material/Description'
import LinkIcon from '@mui/icons-material/Link'
import HubIcon from '@mui/icons-material/Hub'
import CommentIcon from '@mui/icons-material/Comment'
import FileDownloadIcon from '@mui/icons-material/FileDownload'
import FileUploadIcon from '@mui/icons-material/FileUpload'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import EditIcon from '@mui/icons-material/Edit'
import StarIcon from '@mui/icons-material/Star'
import StarBorderIcon from '@mui/icons-material/StarBorder'
import { useApp, ANNOTATION_TYPES } from '../store/AppContext'
import AnnotationDetail from '../components/AnnotationDetail'
import AnnotationGraph from '../components/AnnotationGraph'

const TAG_COLORS = [
  { bg: '#C41E3A', fg: '#fff' },
  { bg: '#D4A843', fg: '#fff' },
  { bg: '#4A90D9', fg: '#fff' },
  { bg: '#E67E22', fg: '#fff' },
  { bg: '#8E44AD', fg: '#fff' },
  { bg: '#27AE60', fg: '#fff' },
  { bg: '#2980B9', fg: '#fff' },
  { bg: '#795548', fg: '#fff' },
  { bg: '#E74C3C', fg: '#fff' },
  { bg: '#16A085', fg: '#fff' },
]

function tagColor(name) {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return TAG_COLORS[Math.abs(hash) % TAG_COLORS.length]
}

export default function Annotations() {
  const { annotations, works, getWork, exportAnnotations, importAnnotations, tagMeta, renameTag, updateTagMeta, deleteTagMeta, toggleFeaturedAnnotation } = useApp()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const fileInputRef = useRef(null)
  const [tab, setTab] = useState(() => parseInt(searchParams.get('tab')) || 0)
  const [selTag, setSelTag] = useState(() => searchParams.get('tag') || null)
  const [selDate, setSelDate] = useState(() => searchParams.get('date') || null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailAnn, setDetailAnn] = useState(null)
  const [importing, setImporting] = useState(false)
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' })

  const [tagEdit, setTagEdit] = useState({ open: false, name: '', desc: '' })

  useEffect(() => {
    const tagParam = searchParams.get('tag')
    const dateParam = searchParams.get('date')
    if (tagParam) {
      setSelTag(tagParam)
      setTab(1)
    }
    if (dateParam) {
      setSelDate(dateParam)
    }
  }, [searchParams])

  const allTags = useMemo(() => {
    const tagSet = new Set()
    annotations.forEach(a => (a.tags || []).forEach(t => tagSet.add(t)))
    return Array.from(tagSet).sort()
  }, [annotations])

  const [exportOpen, setExportOpen] = useState(false)
  const [exportJson, setExportJson] = useState('')
  const [exportMd, setExportMd] = useState('')
  const [exportTab, setExportTab] = useState(0)

  const handleExport = () => {
    const json = exportAnnotations()
    setExportJson(json)
    setExportTab(0)
    setExportOpen(true)
  }

  function nestReplies(replies) {
    const map = {}
    const flat = (replies || []).map(r => ({ ...r, replies: [] }))
    flat.forEach(r => { map[r.id] = r })
    const roots = []
    flat.forEach(r => {
      if (r.parentReplyId && map[r.parentReplyId]) {
        map[r.parentReplyId].replies.push(r)
      } else {
        roots.push(r)
      }
    })
    return roots
  }

  const buildMarkdownExport = useCallback(() => {
    const lines = []
    lines.push('# 马克思主义经典读书馆 - 批注导出')
    lines.push('')
    lines.push(`> 导出时间: ${new Date().toLocaleString('zh-CN')}`)
    lines.push(`> 批注总数: ${annotations.length} 条`)
    lines.push('')

    const byWork = {}
    annotations.forEach(a => {
      const w = getWork(a.workId)
      const key = w?.title || '未知著作'
      if (!byWork[key]) byWork[key] = []
      byWork[key].push(a)
    })

    Object.entries(byWork).forEach(([workTitle, anns]) => {
      const w = getWork(anns[0].workId)
      lines.push('---')
      lines.push('')
      lines.push(`## ${workTitle}`)
      if (w?.author) lines.push(`*${w.author}${w.year ? ' · ' + w.year : ''}*`)
      lines.push('')

      anns.forEach((ann, i) => {
        const atype = ANNOTATION_TYPES[ann.annType] || ANNOTATION_TYPES.general
        lines.push(`### ${i + 1}. ${atype.label}批注`)
        lines.push('')
        lines.push(`> ${ann.selectedText}`)
        lines.push('')
        if (ann.comment) {
          lines.push(ann.comment)
          lines.push('')
        }
        if (ann.tags?.length > 0) {
          lines.push(`**标签**: ${ann.tags.map(t => `\`${t}\``).join(', ')}`)
          lines.push('')
        }
        if (ann.replies?.length > 0) {
          lines.push(`**回复 (${ann.replies.length})**:`)
          const nested = nestReplies(ann.replies)
          nested.forEach(r => {
            lines.push(`- **${r.authorName}**: ${r.content}`)
            ;(r.replies || []).forEach(r2 => {
              lines.push(`  - **${r2.authorName}**: ${r2.content}`)
            })
          })
          lines.push('')
        }
        lines.push(`*${ann.authorName} · ${new Date(ann.createdAt).toLocaleDateString('zh-CN')}*`)
        lines.push('')
      })
    })

    return lines.join('\n')
  }, [annotations, works])

  const handleMdExport = () => {
    const md = buildMarkdownExport()
    setExportMd(md)
    setExportTab(1)
    setExportOpen(true)
  }

  const handleOpenTagEdit = () => {
    if (!selTag) return
    const meta = tagMeta[selTag] || {}
    setTagEdit({ open: true, name: selTag, desc: meta.description || '' })
  }

  const handleSaveTagEdit = () => {
    const newName = tagEdit.name.trim()
    if (!newName) return
    if (newName !== selTag) {
      renameTag(selTag, newName)
      setSelTag(newName)
      setSnackbar({ open: true, message: `标签已重命名为「${newName}」`, severity: 'success' })
    }
    updateTagMeta(newName, { description: tagEdit.desc.trim() })
    setTagEdit({ open: false, name: '', desc: '' })
  }

  const handleDeleteTagDesc = () => {
    if (!selTag) return
    deleteTagMeta(selTag)
    setSnackbar({ open: true, message: `标签「${selTag}」的说明已清除`, severity: 'success' })
  }

  const handleImport = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImporting(true)
    try {
      const result = await importAnnotations(file)
      setSnackbar({
        open: true,
        message: `导入成功：${result.annotationsCount} 条批注、${result.bookmarksCount} 条书签、${result.notesCount} 条笔记`,
        severity: 'success',
      })
    } catch (err) {
      setSnackbar({ open: true, message: err.message, severity: 'error' })
    } finally {
      setImporting(false)
      e.target.value = ''
    }
  }

  const dateFilteredAnnotations = useMemo(() => {
    if (!selDate) return annotations
    return annotations.filter(a => a.createdAt?.slice(0, 10) === selDate)
  }, [annotations, selDate])

  const byWork = useMemo(() => {
    const map = {}
    dateFilteredAnnotations.forEach(a => {
      const key = a.workId
      if (!map[key]) map[key] = []
      map[key].push(a)
    })
    return Object.entries(map).sort(([, a], [, b]) => b.length - a.length)
  }, [dateFilteredAnnotations])

  const filteredTags = selTag
    ? dateFilteredAnnotations.filter(a => (a.tags || []).includes(selTag))
    : dateFilteredAnnotations

  const linkedPairs = useMemo(() => {
    const pairs = []
    const seen = new Set()
    annotations.forEach(a => {
      (a.linkedAnnotationIds || []).forEach(lid => {
        const key = [a.id, lid].sort().join('-')
        if (!seen.has(key)) {
          seen.add(key)
          const target = annotations.find(aa => aa.id === lid)
          if (target) pairs.push({ a, b: target })
        }
      })
    })
    return pairs
  }, [annotations])

  return (
    <div className="max-w-6xl mx-auto px-4 lg:max-w-[80rem] lg:px-12 py-8">
      <Typography variant="h3" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 900, color: '#8B0000', textAlign: 'center', mb: 2 }}>
        我的批注
      </Typography>
      <Typography variant="body1" sx={{ textAlign: 'center', color: '#2C1810', opacity: 0.6, mb: 2, fontFamily: '"Noto Serif SC", serif' }}>
        共 {dateFilteredAnnotations.length} 条批注，{allTags.length} 个标签，{linkedPairs.length} 个关联
        {selDate && (
          <Chip label={selDate} size="small" onDelete={() => { setSelDate(null); navigate('/annotations') }}
            sx={{ ml: 1, fontFamily: '"Noto Serif SC", serif', bgcolor: '#C41E3A', color: 'white', fontSize: 11 }} />
        )}
      </Typography>

      <Box sx={{ display: 'flex', justifyContent: 'center', gap: 2, mb: 4 }}>
        <Button
          variant="outlined"
          startIcon={<FileDownloadIcon />}
          onClick={handleExport}
          sx={{
            fontFamily: '"Noto Serif SC", serif',
            color: '#C41E3A',
            borderColor: '#C41E3A',
            '&:hover': { borderColor: '#8B0000', bgcolor: 'rgba(196,30,58,0.04)' },
          }}>
          导出批注
        </Button>
        <Button
          variant="outlined"
          startIcon={<DescriptionIcon />}
          onClick={handleMdExport}
          sx={{
            fontFamily: '"Noto Serif SC", serif',
            color: '#8B0000',
            borderColor: '#8B0000',
            '&:hover': { borderColor: '#C41E3A', bgcolor: 'rgba(139,0,0,0.04)' },
          }}>
          排版文档
        </Button>
        <Button
          variant="outlined"
          startIcon={importing ? <CircularProgress size={16} sx={{ color: '#C41E3A' }} /> : <FileUploadIcon />}
          onClick={() => fileInputRef.current?.click()}
          disabled={importing}
          sx={{
            fontFamily: '"Noto Serif SC", serif',
            color: '#C41E3A',
            borderColor: '#C41E3A',
            '&:hover': { borderColor: '#8B0000', bgcolor: 'rgba(196,30,58,0.04)' },
          }}>
          {importing ? '导入中...' : '导入批注'}
        </Button>
        <input ref={fileInputRef} type="file" accept=".json" onChange={handleImport} style={{ display: 'none' }} />
      </Box>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} centered
        sx={{ mb: 4, '& .MuiTab-root': { fontFamily: '"Noto Serif SC", serif' }, '& .Mui-selected': { color: '#C41E3A' }, '& .MuiTabs-indicator': { bgcolor: '#C41E3A' } }}>
        <Tab label="按著作" />
        <Tab label="按标签" />
        <Tab label="关联网络" />
      </Tabs>

      {tab === 0 && (
        <div>
          {byWork.map(([workId, anns]) => {
            const w = getWork(workId)
            return (
              <Box key={workId} sx={{ mb: 4 }}>
                <Typography variant="h6"
                  onClick={() => navigate(`/read/${workId}`)}
                  sx={{
                    fontFamily: '"Noto Serif SC", serif', fontWeight: 700, color: '#8B0000', mb: 2, cursor: 'pointer',
                    '&:hover': { color: '#C41E3A' }
                  }}>
                  {w?.title || '未知著作'} · {w?.author}
                  <Chip label={anns.length} size="small"
                    sx={{ ml: 1, bgcolor: '#C41E3A', color: 'white', fontFamily: '"Noto Serif SC", serif', height: 20, fontSize: 11 }} />
                </Typography>
                <div className="space-y-2">
                  {anns.map(ann => (
                    <div key={ann.id}
                      className="p-3 bg-marx-paper rounded-lg border border-marx-dim hover:border-marx-red transition-colors">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0 cursor-pointer" onClick={() => { setDetailAnn(ann); setDetailOpen(true) }}>
                          <p className="font-serif text-sm text-marx-darkred italic mb-1">
                            "{ann.selectedText?.slice(0, 60)}{ann.selectedText?.length > 60 ? '...' : ''}"
                          </p>
                          <p className="font-sans text-sm text-marx-ink opacity-80 line-clamp-2">
                            {ann.comment || '(无批注内容)'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <Tooltip title={ann.featured ? '取消精选' : '设为精选'}>
                            <IconButton size="small" onClick={(e) => { e.stopPropagation(); toggleFeaturedAnnotation(ann.id) }}>
                              {ann.featured ? <StarIcon sx={{ fontSize: 16, color: '#D4A843' }} /> : <StarBorderIcon sx={{ fontSize: 16, color: '#B0A090' }} />}
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="跳转到原文">
                            <IconButton size="small" onClick={(e) => { e.stopPropagation(); navigate(`/read/${workId}?annotation=${ann.id}`) }}>
                              <OpenInNewIcon sx={{ fontSize: 16, color: '#C41E3A' }} />
                            </IconButton>
                          </Tooltip>
                          {ann.replies?.length > 0 && (
                            <span className="flex items-center gap-0.5 text-xs text-marx-red">
                              <CommentIcon sx={{ fontSize: 12 }} />
                              {ann.replies.length}
                            </span>
                          )}
                          {(ann.linkedAnnotationIds?.length > 0 || ann.linkedWorkIds?.length > 0) && (
                            <span className="flex items-center gap-0.5 text-xs text-marx-gold">
                              <LinkIcon sx={{ fontSize: 12 }} />
                              {ann.linkedAnnotationIds?.length + ann.linkedWorkIds?.length}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-1 mt-1 flex-wrap">
                        {ann.tags?.map(tag => {
                          const c = tagColor(tag)
                          return (
                            <Chip key={tag} label={tag} size="small"
                              sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 10, height: 18, bgcolor: c.bg, color: c.fg }} />
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </Box>
            )
          })}
          {byWork.length === 0 && (
            <div className="text-center py-16">
              <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5 }}>
                还没有批注，选中文章内容即可创建
              </Typography>
            </div>
          )}
        </div>
      )}

      {tab === 1 && (
        <div>
          <Box sx={{ display: 'flex', gap: 1, mb: 4, flexWrap: 'wrap' }}>
            <Chip label="全部" onClick={() => setSelTag(null)}
              variant={!selTag ? 'filled' : 'outlined'}
              sx={{
                fontFamily: '"Noto Serif SC", serif',
                ...(!selTag ? { bgcolor: '#C41E3A', color: 'white' } : { borderColor: '#E8DDD0' })
              }} />
            {allTags.map(tag => {
              const c = tagColor(tag)
              return (
                <Chip key={tag} label={`${tag} (${annotations.filter(a => (a.tags || []).includes(tag)).length})`}
                  onClick={() => setSelTag(tag)}
                  variant={selTag === tag ? 'filled' : 'outlined'}
                  sx={{
                    fontFamily: '"Noto Serif SC", serif',
                    transition: 'all 0.2s',
                    ...(selTag === tag
                      ? { bgcolor: c.bg, color: c.fg }
                      : { borderColor: c.bg, color: c.bg, '&:hover': { bgcolor: c.bg, color: c.fg, opacity: 0.85 } }
                    )
                  }} />
              )
            })}
          </Box>

          {selTag && (
            <Box sx={{ mb: 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                <Typography variant="subtitle1" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000' }}>
                  标签 "{selTag}" 的批注 ({filteredTags.length})
                </Typography>
                <IconButton size="small" onClick={handleOpenTagEdit} sx={{ color: '#C41E3A' }}>
                  <EditIcon sx={{ fontSize: 16 }} />
                </IconButton>
              </Box>
              {(tagMeta[selTag]?.description) && (
                <Typography variant="body2" sx={{ fontFamily: '"Noto Sans SC", sans-serif', color: '#2C1810', opacity: 0.6, fontSize: 13 }}>
                  {tagMeta[selTag].description}
                </Typography>
              )}
            </Box>
          )}

          <div className="space-y-3">
            {filteredTags.map(ann => {
              const w = getWork(ann.workId)
              return (
                <div key={ann.id}
                  className="p-4 bg-marx-paper rounded-lg border border-marx-dim hover:border-marx-red transition-colors">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="font-serif text-sm text-marx-darkred font-bold cursor-pointer"
                      onClick={() => navigate(`/read/${ann.workId}?annotation=${ann.id}`)}>
                      {w?.title}
                    </span>
                    <span className="text-xs text-marx-ink/40">{ann.authorName} · {new Date(ann.createdAt).toLocaleDateString('zh-CN')}</span>
                    <Tooltip title="跳转到原文">
                      <IconButton size="small" onClick={() => navigate(`/read/${ann.workId}?annotation=${ann.id}`)}>
                        <OpenInNewIcon sx={{ fontSize: 14, color: '#C41E3A' }} />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title={ann.featured ? '取消精选' : '设为精选'}>
                      <IconButton size="small" onClick={(e) => { e.stopPropagation(); toggleFeaturedAnnotation(ann.id) }}>
                        {ann.featured ? <StarIcon sx={{ fontSize: 14, color: '#D4A843' }} /> : <StarBorderIcon sx={{ fontSize: 14, color: '#B0A090' }} />}
                      </IconButton>
                    </Tooltip>
                  </div>
                  <div className="cursor-pointer" onClick={() => { setDetailAnn(ann); setDetailOpen(true) }}>
                    <p className="font-serif text-sm text-marx-darkred italic mb-2">
                      "{ann.selectedText?.slice(0, 80)}{ann.selectedText?.length > 80 ? '...' : ''}"
                    </p>
                    <p className="font-sans text-sm text-marx-ink line-clamp-3">{ann.comment || '(无批注内容)'}</p>
                  </div>
                  <div className="flex gap-1 mt-2 flex-wrap">
                    {ann.tags?.map(tag => {
                      const c = tagColor(tag)
                      return (
                        <Chip key={tag} label={tag} size="small"
                          sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 10, height: 18, bgcolor: c.bg, color: c.fg }} />
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {tab === 2 && (
        <AnnotationGraph
          linkedPairs={linkedPairs}
          annotations={annotations}
          getWork={getWork}
          onNodeClick={(ann) => { setDetailAnn(ann); setDetailOpen(true) }}
        />
      )}

      <AnnotationDetail
        annotation={detailAnn}
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
      />

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar(prev => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert
          onClose={() => setSnackbar(prev => ({ ...prev, open: false }))}
          severity={snackbar.severity}
          sx={{ fontFamily: '"Noto Serif SC", serif', width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>

      <Dialog open={exportOpen} onClose={() => setExportOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontFamily: '"Noto Serif SC", serif' }}>
          导出批注数据
        </DialogTitle>
        <DialogContent>
          <Tabs value={exportTab} onChange={(_, v) => setExportTab(v)}
            sx={{ mb: 2, '& .MuiTab-root': { fontFamily: '"Noto Serif SC", serif', minHeight: 36 }, '& .Mui-selected': { color: '#C41E3A' }, '& .MuiTabs-indicator': { bgcolor: '#C41E3A' } }}>
            <Tab label="JSON 备份" />
            <Tab label="Markdown 排版" />
          </Tabs>

          {exportTab === 0 && (
            <>
              <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5, mb: 1, display: 'block' }}>
                将此 JSON 内容保存为 .json 文件即可完成备份。导入时可使用"导入批注"按钮恢复。
              </Typography>
              <TextField
                fullWidth
                multiline
                maxRows={20}
                value={exportJson}
                slotProps={{ input: { readOnly: true, sx: { fontFamily: 'monospace', fontSize: 12 } } }}
                sx={{ mt: 1 }}
              />
            </>
          )}

          {exportTab === 1 && (
            <>
              <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5, mb: 1, display: 'block' }}>
                排版精美的 Markdown 文档，适合导出后打印或分享。
              </Typography>
              <TextField
                fullWidth
                multiline
                maxRows={20}
                value={exportMd}
                slotProps={{ input: { readOnly: true, sx: { fontFamily: '"Noto Serif SC", serif', fontSize: 13, lineHeight: 1.6 } } }}
                sx={{ mt: 1 }}
              />
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setExportOpen(false)} sx={{ fontFamily: '"Noto Serif SC", serif' }}>
            关闭
          </Button>
          <Button
            variant="contained"
            startIcon={<ContentCopyIcon />}
            onClick={() => {
              const text = exportTab === 0 ? exportJson : exportMd
              navigator.clipboard.writeText(text).then(
                () => setSnackbar({ open: true, message: '已复制到剪贴板', severity: 'success' }),
                () => setSnackbar({ open: true, message: '复制失败，请手动选择文本后 Ctrl+C', severity: 'warning' })
              )
            }}
            sx={{ bgcolor: '#C41E3A', fontFamily: '"Noto Serif SC", serif', '&:hover': { bgcolor: '#8B0000' } }}>
            复制到剪贴板
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={tagEdit.open} onClose={() => setTagEdit({ open: false, name: '', desc: '' })} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontFamily: '"Noto Serif SC", serif' }}>编辑标签「{selTag}」</DialogTitle>
        <DialogContent dividers>
          <TextField fullWidth label="标签名称" size="small" value={tagEdit.name}
            onChange={(e) => setTagEdit({ ...tagEdit, name: e.target.value })}
            sx={{ mb: 2, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }} />
          <TextField fullWidth label="标签说明" multiline rows={3} value={tagEdit.desc}
            onChange={(e) => setTagEdit({ ...tagEdit, desc: e.target.value })}
            placeholder="描述这个标签的含义或用途..."
            sx={{ '& .MuiInputBase-root': { fontFamily: '"Noto Sans SC", sans-serif' } }} />
          {tagMeta[selTag]?.description && (
            <Button size="small" onClick={handleDeleteTagDesc}
              sx={{ mt: 1, fontFamily: '"Noto Serif SC", serif', color: '#999', textTransform: 'none', fontSize: 12 }}>
              清除说明
            </Button>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTagEdit({ open: false, name: '', desc: '' })}
            sx={{ fontFamily: '"Noto Serif SC", serif' }}>取消</Button>
          <Button variant="contained" onClick={handleSaveTagEdit}
            sx={{ bgcolor: '#C41E3A', fontFamily: '"Noto Serif SC", serif', '&:hover': { bgcolor: '#8B0000' } }}>
            保存
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}
