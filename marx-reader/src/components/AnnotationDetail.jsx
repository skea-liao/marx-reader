import React, { useState, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Dialog, DialogTitle, DialogContent, DialogActions, TextField,
  Button, Typography, Chip, Box, IconButton, Avatar, Divider,
  Autocomplete, Snackbar, Alert,
} from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import ReplyIcon from '@mui/icons-material/Reply'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import ShareIcon from '@mui/icons-material/Share'
import LinkIcon from '@mui/icons-material/Link'
import AddLinkIcon from '@mui/icons-material/AddLink'
import AutoStoriesIcon from '@mui/icons-material/AutoStories'
import StarIcon from '@mui/icons-material/Star'
import StarBorderIcon from '@mui/icons-material/StarBorder'
import { useApp, ANNOTATION_TYPES } from '../store/AppContext'
import { useAuth } from '../store/AuthContext'
import ShareAnnotation from './ShareAnnotation'
import AnnotationLinkDialog from './AnnotationLinkDialog'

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

const SUGGESTED_TAGS = ['重要', '疑问', '感悟', '待查', '金句', '批判', '赞同', '方法论', '历史背景', '比较']

function tagColor(name) {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return TAG_COLORS[Math.abs(hash) % TAG_COLORS.length]
}

function ReplyItem({ reply, onReply, onEdit, onDelete, currentUserId, depth = 0 }) {
  const [editing, setEditing] = useState(false)
  const [editContent, setEditContent] = useState(reply.content)
  const isOwner = currentUserId && reply.authorId === currentUserId
  const childReplies = reply.replies || []

  const handleSaveEdit = () => {
    if (editContent.trim()) {
      onEdit(reply.id, editContent.trim())
      setEditing(false)
    }
  }

  return (
    <Box sx={{ ml: depth * 3, mt: 1.5 }}>
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
        <Avatar sx={{ bgcolor: '#C41E3A', width: 22, height: 22, fontSize: 10, fontFamily: '"Noto Serif SC", serif' }}>
          {reply.authorName?.[0] || '?' }
        </Avatar>
        <Box sx={{ flex: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
            <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 600 }}>
              {reply.authorName}
            </Typography>
            <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.4 }}>
              {new Date(reply.createdAt).toLocaleString('zh-CN')}
            </Typography>
          </Box>

          {editing ? (
            <Box sx={{ mb: 0.5 }}>
              <TextField fullWidth multiline rows={2} size="small" value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                sx={{ '& .MuiInputBase-root': { fontFamily: '"Noto Sans SC", sans-serif', fontSize: 13 } }} />
              <Box sx={{ display: 'flex', gap: 0.5, mt: 0.5 }}>
                <Button size="small" onClick={handleSaveEdit}
                  sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 11, color: '#C41E3A', minWidth: 0 }}>
                  保存
                </Button>
                <Button size="small" onClick={() => setEditing(false)}
                  sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 11, color: '#999', minWidth: 0 }}>
                  取消
                </Button>
              </Box>
            </Box>
          ) : (
            <Typography variant="body2" sx={{ color: '#2C1810', fontFamily: '"Noto Sans SC", sans-serif' }}>
              {reply.content}
            </Typography>
          )}

          {!editing && (
            <Box sx={{ display: 'flex', gap: 0.5, mt: 0.25 }}>
              <Button size="small" onClick={() => onReply(reply.id)}
                sx={{ minWidth: 0, fontSize: 11, fontFamily: '"Noto Serif SC", serif', color: '#C41E3A' }}>
                回复
              </Button>
              {isOwner && (
                <>
                  <Button size="small" onClick={() => { setEditContent(reply.content); setEditing(true) }}
                    sx={{ minWidth: 0, fontSize: 11, fontFamily: '"Noto Serif SC", serif', color: '#666' }}>
                    编辑
                  </Button>
                  <Button size="small" onClick={() => { if (window.confirm('删除这条回复？')) onDelete(reply.id) }}
                    sx={{ minWidth: 0, fontSize: 11, fontFamily: '"Noto Serif SC", serif', color: '#ccc' }}>
                    删除
                  </Button>
                </>
              )}
            </Box>
          )}
          {childReplies.map(r => (
            <ReplyItem key={r.id} reply={r} onReply={onReply} onEdit={onEdit} onDelete={onDelete}
              currentUserId={currentUserId} depth={depth + 1} />
          ))}
        </Box>
      </Box>
    </Box>
  )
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

export default function AnnotationDetail({ annotation, open, onClose }) {
  const navigate = useNavigate()
  const {
    annotations, updateAnnotation,
    addReplyToAnnotation, removeReplyFromAnnotation,
    removeAnnotation, works, getWork,
    toggleFeaturedAnnotation,
  } = useApp()
  const { currentUser } = useAuth()

  const [editing, setEditing] = useState(false)
  const [editComment, setEditComment] = useState(annotation?.comment || '')
  const [editTags, setEditTags] = useState(annotation?.tags || [])
  const [replyContent, setReplyContent] = useState('')
  const [replyParentId, setReplyParentId] = useState(null)
  const [shareOpen, setShareOpen] = useState(false)
  const [linkOpen, setLinkOpen] = useState(false)
  const [snackbar, setSnackbar] = useState({ open: false, message: '' })
  const [showAddTag, setShowAddTag] = useState(false)
  const [quickTagInput, setQuickTagInput] = useState('')
  const [expandedLinkId, setExpandedLinkId] = useState(null)
  const quickTagRef = useRef(null)

  const allTags = useMemo(() => {
    const tagSet = new Set()
    annotations.forEach(a => {
      (a.tags || []).forEach(t => tagSet.add(t))
    })
    return Array.from(tagSet).sort()
  }, [annotations])

  if (!annotation) return null

  const ann = annotations.find(a => a.id === annotation.id) || annotation
  const work = getWork(ann.workId)
  const atype = ANNOTATION_TYPES[ann.annType] || ANNOTATION_TYPES.general

  const linkedAnnos = (ann.linkedAnnotationIds || [])
    .map(lid => annotations.find(a => a.id === lid))
    .filter(Boolean)

  const linkedWorks = (ann.linkedWorkIds || [])
    .map(wid => works.find(w => w.id === wid))
    .filter(Boolean)

  const nested = nestReplies(ann.replies || [])

  const handleSaveEdit = () => {
    updateAnnotation(ann.id, {
      comment: editComment,
      tags: editTags,
    })
    setEditing(false)
    setSnackbar({ open: true, message: '批注已更新' })
  }

  const handleAddReply = () => {
    if (!replyContent.trim()) return
    addReplyToAnnotation(ann.id, replyContent.trim(), replyParentId)
    setReplyContent('')
    setReplyParentId(null)
  }

  const handleEditReply = (replyId, content) => {
    const updatedReplies = (ann.replies || []).map(r =>
      r.id === replyId ? { ...r, content, updatedAt: new Date().toISOString() } : r
    )
    updateAnnotation(ann.id, { replies: updatedReplies })
    setSnackbar({ open: true, message: '回复已更新' })
  }

  const handleDeleteReply = (replyId) => {
    removeReplyFromAnnotation(ann.id, replyId)
    setSnackbar({ open: true, message: '回复已删除' })
  }

  const handleDelete = () => {
    if (window.confirm('确定将这条批注移至回收站吗？')) {
      removeAnnotation(ann.id)
      onClose()
    }
  }

  const handleJumpToSource = () => {
    navigate(`/read/${ann.workId}?annotation=${ann.id}`)
    onClose()
  }

  const handleUnlink = (targetId) => {
    updateAnnotation(ann.id, {
      linkedAnnotationIds: (ann.linkedAnnotationIds || []).filter(lid => lid !== targetId)
    })
    setSnackbar({ open: true, message: '已取消关联批注' })
  }

  const handleUnlinkWork = (workId) => {
    updateAnnotation(ann.id, {
      linkedWorkIds: (ann.linkedWorkIds || []).filter(wid => wid !== workId)
    })
    setSnackbar({ open: true, message: '已取消关联著作' })
  }

  const handleCloseLinkDialog = () => {
    setLinkOpen(false)
    setSnackbar({ open: true, message: '关联已更新' })
  }

  return (
    <>
      <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth
        fullScreen={typeof window !== 'undefined' && window.innerWidth < 768}>
        <DialogTitle sx={{ fontFamily: '"Noto Serif SC", serif', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          批注详情
           <Box sx={{ display: 'flex', gap: 0.5 }}>
            <IconButton size="small" onClick={() => toggleFeaturedAnnotation(ann.id)} title={ann.featured ? '取消精选' : '设为精选'}>
              {ann.featured
                ? <StarIcon fontSize="small" sx={{ color: '#D4A843' }} />
                : <StarBorderIcon fontSize="small" sx={{ color: '#B0A090' }} />
              }
            </IconButton>
            <IconButton size="small" onClick={handleJumpToSource} title="跳转到原文">
              <OpenInNewIcon fontSize="small" sx={{ color: '#C41E3A' }} />
            </IconButton>
            <IconButton size="small" onClick={() => setShareOpen(true)} title="分享">
              <ShareIcon fontSize="small" sx={{ color: '#D4A843' }} />
            </IconButton>
            <IconButton onClick={onClose} size="small"><CloseIcon /></IconButton>
          </Box>
        </DialogTitle>

        <DialogContent dividers>
          {/* Type + Work info */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
            <Chip label={atype.label} size="small"
              sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 10, bgcolor: atype.color, color: atype.border, border: `1px solid ${atype.border}`, height: 22 }} />
            <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5 }}>
              {work?.title} · {ann.authorName}
            </Typography>
          </Box>

          {/* Selected Text */}
          <Box sx={{ mb: 2, p: 2, bgcolor: '#FDF8F0', borderRadius: 1, borderLeft: '3px solid #C41E3A' }}>
            <Typography variant="body2" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', fontStyle: 'italic' }}>
              "{ann.selectedText}"
            </Typography>
          </Box>

          {/* Comment */}
          {editing ? (
            <Box sx={{ mb: 2 }}>
              <TextField fullWidth multiline rows={3} label="批注内容"
                value={editComment} onChange={(e) => setEditComment(e.target.value)}
                sx={{ mb: 1, '& .MuiInputBase-root': { fontFamily: '"Noto Sans SC", sans-serif' } }} />
              <Autocomplete
                multiple
                freeSolo
                options={allTags}
                value={editTags}
                onChange={(_, newVal) => setEditTags(newVal)}
                renderInput={(params) => (
                  <TextField {...params} label="标签（可多选或自定义）" size="small"
                    sx={{ '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }} />
                )}
                renderTags={(value, getTagProps) =>
                  value.map((option, index) => {
                    const c = tagColor(option)
                    return (
                      <Chip label={option} size="small" {...getTagProps({ index })}
                        key={option} sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 11, bgcolor: c.bg, color: c.fg }} />
                    )
                  })
                }
              />
              <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
                <Button size="small" variant="contained" onClick={handleSaveEdit}
                  sx={{ bgcolor: '#C41E3A', '&:hover': { bgcolor: '#8B0000' } }}>
                  保存
                </Button>
                <Button size="small" onClick={() => setEditing(false)}>取消</Button>
              </Box>
            </Box>
          ) : (
            <Box sx={{ mb: 2 }}>
              <Typography variant="body1" sx={{ fontFamily: '"Noto Sans SC", sans-serif', color: '#2C1810', whiteSpace: 'pre-wrap' }}>
                {ann.comment || '(无批注内容)'}
              </Typography>

              {/* Prominent tags */}
              <Box sx={{ display: 'flex', gap: 0.75, mt: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
                {(ann.tags || []).map(tag => {
                  const c = tagColor(tag)
                  return (
                    <Chip key={tag} label={tag} size="medium"
                      onClick={() => { navigate(`/annotations?tag=${encodeURIComponent(tag)}&tab=1`); onClose() }}
                      onDelete={() => {
                        updateAnnotation(ann.id, { tags: (ann.tags || []).filter(t => t !== tag) })
                        setSnackbar({ open: true, message: `已移除标签「${tag}」` })
                      }}
                      sx={{
                        fontFamily: '"Noto Serif SC", serif', fontSize: 13, cursor: 'pointer',
                        bgcolor: c.bg, color: c.fg, fontWeight: 600, px: 0.5,
                        '& .MuiChip-deleteIcon': { color: 'rgba(255,255,255,0.6)', '&:hover': { color: '#fff' } },
                      }} />
                  )
                })}
                <Chip label="+ 标签" size="medium" variant="outlined"
                  onClick={() => { setShowAddTag(!showAddTag); setQuickTagInput('') }}
                  sx={{
                    fontFamily: '"Noto Serif SC", serif', fontSize: 12, cursor: 'pointer',
                    borderColor: showAddTag ? '#C41E3A' : '#ccc',
                    color: showAddTag ? '#C41E3A' : '#999',
                    borderStyle: 'dashed',
                    '&:hover': { borderColor: '#C41E3A', color: '#C41E3A', bgcolor: 'rgba(196,30,58,0.04)' },
                  }}
                />
              </Box>

              {/* Quick tag add panel */}
              {showAddTag && (
                <Box sx={{ mt: 1.5, p: 1.5, bgcolor: '#FDF8F0', borderRadius: 1, border: '1px solid #E8DDD0' }}>
                  <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mb: 1 }}>
                    {SUGGESTED_TAGS.filter(t => !(ann.tags || []).includes(t)).map((tag) => {
                      const c = tagColor(tag)
                      return (
                        <Chip key={tag} label={tag} size="small" variant="outlined"
                          onClick={() => {
                            const newTags = [...(ann.tags || []), tag]
                            updateAnnotation(ann.id, { tags: newTags })
                            setSnackbar({ open: true, message: `已添加标签「${tag}」` })
                          }}
                          sx={{
                            fontFamily: '"Noto Serif SC", serif', fontSize: 11, cursor: 'pointer',
                            borderColor: c.bg, color: c.bg,
                            '&:hover': { bgcolor: c.bg, color: c.fg },
                          }} />
                      )
                    })}
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <TextField size="small" placeholder="或输入自定义标签后回车"
                      value={quickTagInput}
                      inputRef={quickTagRef}
                      onChange={(e) => setQuickTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          const t = quickTagInput.trim()
                          if (t && !(ann.tags || []).includes(t)) {
                            updateAnnotation(ann.id, { tags: [...(ann.tags || []), t] })
                            setSnackbar({ open: true, message: `已添加标签「${t}」` })
                            setQuickTagInput('')
                          }
                        }
                      }}
                      sx={{ flex: 1, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif', fontSize: 13 } }} />
                    <Button size="small" variant="outlined"
                      onClick={() => {
                        const t = quickTagInput.trim()
                        if (t && !(ann.tags || []).includes(t)) {
                          updateAnnotation(ann.id, { tags: [...(ann.tags || []), t] })
                          setSnackbar({ open: true, message: `已添加标签「${t}」` })
                          setQuickTagInput('')
                        }
                      }}
                      sx={{ borderColor: '#C41E3A', color: '#C41E3A', fontFamily: '"Noto Serif SC", serif', fontSize: 12, flexShrink: 0 }}>
                      添加
                    </Button>
                  </Box>
                </Box>
              )}

              <Box sx={{ display: 'flex', gap: 1, mt: 1.5 }}>
                <Button size="small" onClick={() => { setEditComment(ann.comment || ''); setEditTags(ann.tags || []); setEditing(true) }}
                  sx={{ fontFamily: '"Noto Serif SC", serif', color: '#C41E3A', fontSize: 12 }}>
                  编辑
                </Button>
                <Button size="small" onClick={handleDelete}
                  sx={{ fontFamily: '"Noto Serif SC", serif', color: '#999', fontSize: 12 }}>
                  移至回收站
                </Button>
                <Button size="small" onClick={handleJumpToSource}
                  startIcon={<OpenInNewIcon sx={{ fontSize: 14 }} />}
                  sx={{ fontFamily: '"Noto Serif SC", serif', color: '#C41E3A', fontSize: 12 }}>
                  跳转原文
                </Button>
                <Button size="small" onClick={() => setLinkOpen(true)}
                  startIcon={<AddLinkIcon sx={{ fontSize: 14 }} />}
                  sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2980B9', fontSize: 12 }}>
                  关联批注
                </Button>
                <Button size="small" onClick={() => setShareOpen(true)}
                  startIcon={<ShareIcon sx={{ fontSize: 14 }} />}
                  sx={{ fontFamily: '"Noto Serif SC", serif', color: '#D4A843', fontSize: 12 }}>
                  分享
                </Button>
              </Box>
            </Box>
          )}

          <Divider sx={{ my: 2 }} />

          {/* Linked Annotations */}
          <Box sx={{ mb: linkedAnnos.length > 0 ? 2 : 0 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: linkedAnnos.length > 0 ? 1 : 0 }}>
              <Typography variant="subtitle2" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000' }}>
                <LinkIcon sx={{ fontSize: 14, mr: 0.5, verticalAlign: 'middle' }} />
                关联批注 ({linkedAnnos.length})
              </Typography>
              <Button size="small" onClick={() => setLinkOpen(true)}
                startIcon={<AddLinkIcon sx={{ fontSize: 14 }} />}
                sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2980B9', fontSize: 11, minWidth: 0 }}>
                添加关联
              </Button>
            </Box>
            {linkedAnnos.map(la => {
              const lw = getWork(la.workId)
              const isExpanded = expandedLinkId === la.id
              const laType = ANNOTATION_TYPES[la.annType] || ANNOTATION_TYPES.general
              return (
                <Box key={la.id} sx={{ mb: 0.75 }}>
                  <Box sx={{ p: 1.5, bgcolor: '#FDF8F0', borderRadius: 1, border: '1px solid #E8DDD0', position: 'relative' }}>
                    <IconButton size="small" onClick={(e) => { e.stopPropagation(); handleUnlink(la.id) }}
                      sx={{ position: 'absolute', top: 2, right: 2, color: '#ccc' }}>
                      <CloseIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                    <Box sx={{ cursor: 'pointer', pr: 3 }}
                      onClick={() => setExpandedLinkId(isExpanded ? null : la.id)}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.25 }}>
                        <Chip label={laType.label} size="small"
                          sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 9, bgcolor: laType.color, color: laType.border, border: `1px solid ${laType.border}`, height: 18 }} />
                        <Typography variant="body2" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 600, fontSize: 12 }}>
                          {la.authorName} · {lw?.title}
                        </Typography>
                      </Box>
                      <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.7, fontStyle: 'italic' }}>
                        "{la.selectedText?.slice(0, 50)}{la.selectedText?.length > 50 ? '...' : ''}"
                      </Typography>
                    </Box>
                  </Box>

                  {isExpanded && (
                    <Box sx={{ ml: 2, mt: 0.5, p: 2, bgcolor: '#fff', borderRadius: 1, border: '1px solid #C41E3A', borderLeft: '3px solid #C41E3A' }}>
                      <Typography variant="body2" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', fontStyle: 'italic', mb: 1 }}>
                        "{la.selectedText}"
                      </Typography>
                      {la.comment && (
                        <Typography variant="body2" sx={{ fontFamily: '"Noto Sans SC", sans-serif', color: '#2C1810', whiteSpace: 'pre-wrap', mb: 1 }}>
                          {la.comment}
                        </Typography>
                      )}
                      <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mb: 1 }}>
                        {(la.tags || []).map(tag => {
                          const tc = tagColor(tag)
                          return (
                            <Chip key={tag} label={tag} size="small"
                              onClick={() => { navigate(`/annotations?tag=${encodeURIComponent(tag)}&tab=1`); onClose() }}
                              sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 10, bgcolor: tc.bg, color: tc.fg, cursor: 'pointer' }} />
                          )
                        })}
                      </Box>
                      {la.replies?.length > 0 && (
                        <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#C41E3A', mb: 0.5, display: 'block' }}>
                          {la.replies.length} 条回复
                        </Typography>
                      )}
                      <Button size="small" variant="outlined"
                        startIcon={<OpenInNewIcon sx={{ fontSize: 14 }} />}
                        onClick={() => { navigate(`/read/${la.workId}?annotation=${la.id}`); onClose() }}
                        sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 11, borderColor: '#C41E3A', color: '#C41E3A', mt: 1 }}>
                        跳转到该批注
                      </Button>
                    </Box>
                  )}
                </Box>
              )
            })}
          </Box>

          {/* Linked Works */}
          {linkedWorks.length > 0 && (
            <Box sx={{ mb: 2, mt: 2 }}>
              <Typography variant="subtitle2" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: 1 }}>
                <AutoStoriesIcon sx={{ fontSize: 14, mr: 0.5, verticalAlign: 'middle' }} />
                关联著作 ({linkedWorks.length})
              </Typography>
              {linkedWorks.map(lw => (
                <Box key={lw.id} sx={{ p: 1.5, mb: 0.75, bgcolor: '#FDF8F0', borderRadius: 1, border: '1px solid #E8DDD0', position: 'relative' }}>
                  <IconButton size="small" onClick={(e) => { e.stopPropagation(); handleUnlinkWork(lw.id) }}
                    sx={{ position: 'absolute', top: 2, right: 2, color: '#ccc' }}>
                    <CloseIcon sx={{ fontSize: 16 }} />
                  </IconButton>
                  <Box sx={{ cursor: 'pointer', pr: 3 }}
                    onClick={() => { navigate(`/read/${lw.id}`); onClose() }}>
                    <Typography variant="body2" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 600, fontSize: 12 }}>
                      {lw.title}
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.7 }}>
                      {lw.author}{lw.year ? ` · ${lw.year}` : ''}
                    </Typography>
                  </Box>
                </Box>
              ))}
            </Box>
          )}

          <Divider sx={{ my: 2 }} />

          {/* Replies */}
          <Typography variant="subtitle2" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: 1 }}>
            回复 ({ann.replies?.length || 0})
          </Typography>
          {nested.map(r => (
            <ReplyItem key={r.id} reply={r} onReply={(pid) => setReplyParentId(pid)}
              onEdit={handleEditReply} onDelete={handleDeleteReply}
              currentUserId={currentUser?.id} />
          ))}

          {/* Reply Input */}
          <Box sx={{ mt: 3 }}>
            {replyParentId && (
              <Chip label={`回复: ${ann.replies?.find(r => r.id === replyParentId)?.authorName || ''}`}
                size="small" onDelete={() => setReplyParentId(null)}
                sx={{ fontFamily: '"Noto Serif SC", serif', bgcolor: '#F5F0E8', mb: 1 }} />
            )}
            <TextField fullWidth multiline rows={3} placeholder="写下你的回复...（Shift+Enter 换行）"
              value={replyContent}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleAddReply() } }}
              onChange={(e) => setReplyContent(e.target.value)}
              sx={{ '& .MuiInputBase-root': { fontFamily: '"Noto Sans SC", sans-serif' } }}
            />
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1 }}>
              <Button variant="contained" onClick={handleAddReply}
                disabled={!replyContent.trim()}
                startIcon={<ReplyIcon />}
                sx={{ bgcolor: '#C41E3A', fontFamily: '"Noto Serif SC", serif', '&:hover': { bgcolor: '#8B0000' } }}>
                发送回复
              </Button>
            </Box>
          </Box>
        </DialogContent>
      </Dialog>

      <ShareAnnotation annotation={ann} open={shareOpen} onClose={() => setShareOpen(false)} />
      <AnnotationLinkDialog annotation={ann} open={linkOpen} onClose={handleCloseLinkDialog} />

      <Snackbar open={snackbar.open} autoHideDuration={2000}
        onClose={() => setSnackbar({ open: false, message: '' })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="success" variant="filled" sx={{ fontFamily: '"Noto Serif SC", serif', width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </>
  )
}
