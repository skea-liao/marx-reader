import React, { useState } from 'react'
import {
  Dialog, DialogTitle, DialogContent, DialogActions, TextField,
  Button, Typography, Chip, Box, IconButton, Avatar, Divider,
} from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import ReplyIcon from '@mui/icons-material/Reply'
import { useApp } from '../store/AppContext'

function ReplyItem({ reply, onReply, depth = 0 }) {
  const childReplies = reply.replies || []
  return (
    <Box sx={{ ml: depth * 3, mt: 1.5 }}>
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
        <Avatar sx={{ bgcolor: '#C41E3A', width: 22, height: 22, fontSize: 10, fontFamily: '"Noto Serif SC", serif' }}>
          {reply.authorName[0]}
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
          <Typography variant="body2" sx={{ color: '#2C1810', fontFamily: '"Noto Sans SC", sans-serif' }}>
            {reply.content}
          </Typography>
          <Button size="small" onClick={() => onReply(reply.id)}
            sx={{ minWidth: 0, fontSize: 11, fontFamily: '"Noto Serif SC", serif', color: '#C41E3A', mt: 0.5 }}>
            回复
          </Button>
          {childReplies.map(r => (
            <ReplyItem key={r.id} reply={r} onReply={onReply} depth={depth + 1} />
          ))}
        </Box>
      </Box>
    </Box>
  )
}

export default function AnnotationDetail({ annotation, open, onClose }) {
  const { annotations, updateAnnotation, addReplyToAnnotation, removeReplyFromAnnotation, toggleAnnotationLink, removeAnnotation, works, getWork } = useApp()
  const [editing, setEditing] = useState(false)
  const [editComment, setEditComment] = useState(annotation?.comment || '')
  const [editTags, setEditTags] = useState((annotation?.tags || []).join(', '))
  const [replyContent, setReplyContent] = useState('')
  const [replyParentId, setReplyParentId] = useState(null)

  if (!annotation) return null

  const ann = annotations.find(a => a.id === annotation.id) || annotation
  const work = getWork(ann.workId)
  const linkedAnnos = ann.linkedAnnotationIds
    .map(lid => annotations.find(a => a.id === lid))
    .filter(Boolean)
  const linkedWorks = ann.linkedWorkIds
    .map(wid => getWork(wid))
    .filter(Boolean)

  const nestReplies = (replies) => {
    const map = {}
    replies.forEach(r => { map[r.id] = { ...r, replies: [] } })
    const roots = []
    replies.forEach(r => {
      if (r.parentReplyId && map[r.parentReplyId]) {
        map[r.parentReplyId].replies.push(map[r.id])
      } else {
        roots.push(map[r.id])
      }
    })
    return roots
  }

  const handleSaveEdit = () => {
    updateAnnotation(ann.id, {
      comment: editComment,
      tags: editTags.split(/[,，\s]+/).map(t => t.trim()).filter(Boolean),
    })
    setEditing(false)
  }

  const handleAddReply = () => {
    if (!replyContent.trim()) return
    addReplyToAnnotation(ann.id, replyContent.trim(), replyParentId)
    setReplyContent('')
    setReplyParentId(null)
  }

  const handleDelete = () => {
    if (window.confirm('确定删除这条批注吗？')) {
      removeAnnotation(ann.id)
      onClose()
    }
  }

  const nested = nestReplies(ann.replies || [])

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontFamily: '"Noto Serif SC", serif', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        批注详情
        <IconButton onClick={onClose} size="small"><CloseIcon /></IconButton>
      </DialogTitle>

      <DialogContent dividers>
        {/* Selected Text */}
        <Box sx={{ mb: 2, p: 2, bgcolor: '#FDF8F0', borderRadius: 1, borderLeft: '3px solid #C41E3A' }}>
          <Typography variant="body2" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', fontStyle: 'italic' }}>
            "{ann.selectedText}"
          </Typography>
          <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.5 }}>
            {work?.title} · {ann.authorName}
          </Typography>
        </Box>

        {/* Comment */}
        {editing ? (
          <Box sx={{ mb: 2 }}>
            <TextField fullWidth multiline rows={3} label="批注内容"
              value={editComment} onChange={(e) => setEditComment(e.target.value)}
              sx={{ mb: 1, '& .MuiInputBase-root': { fontFamily: '"Noto Sans SC", sans-serif' } }} />
            <TextField fullWidth label="标签（逗号分隔）" value={editTags}
              onChange={(e) => setEditTags(e.target.value)}
              sx={{ mb: 1, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }} />
            <Box sx={{ display: 'flex', gap: 1 }}>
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
            <Box sx={{ display: 'flex', gap: 0.5, mt: 1, flexWrap: 'wrap' }}>
              {ann.tags?.map(tag => (
                <Chip key={tag} label={tag} size="small"
                  sx={{ bgcolor: '#F5F0E8', color: '#8B0000', fontFamily: '"Noto Serif SC", serif', fontSize: 11 }} />
              ))}
            </Box>
            <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
              <Button size="small" onClick={() => { setEditComment(ann.comment || ''); setEditTags((ann.tags || []).join(', ')); setEditing(true) }}
                sx={{ fontFamily: '"Noto Serif SC", serif', color: '#C41E3A', fontSize: 12 }}>
                编辑
              </Button>
              <Button size="small" onClick={handleDelete}
                sx={{ fontFamily: '"Noto Serif SC", serif', color: '#999', fontSize: 12 }}>
                删除
              </Button>
            </Box>
          </Box>
        )}

        <Divider sx={{ my: 2 }} />

        {/* Linked Annotations */}
        {linkedAnnos.length > 0 && (
          <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle2" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: 1 }}>
              关联批注 ({linkedAnnos.length})
            </Typography>
            {linkedAnnos.map(la => {
              const lw = getWork(la.workId)
              return (
                <Box key={la.id} sx={{ p: 1, mb: 0.5, bgcolor: '#FDF8F0', borderRadius: 1, border: '1px solid #E8DDD0' }}>
                  <Typography variant="body2" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 600, fontSize: 12 }}>
                    {la.authorName} · {lw?.title}
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.7, fontStyle: 'italic' }}>
                    "{la.selectedText?.slice(0, 50)}{la.selectedText?.length > 50 ? '...' : ''}"
                  </Typography>
                </Box>
              )
            })}
          </Box>
        )}

        {/* Linked Works */}
        {linkedWorks.length > 0 && (
          <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle2" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: 1 }}>
              关联著作
            </Typography>
            {linkedWorks.map(lw => (
              <Chip key={lw.id} label={lw.title} size="small"
                sx={{ mr: 0.5, mb: 0.5, fontFamily: '"Noto Serif SC", serif', bgcolor: '#2C1810', color: '#D4A843' }} />
            ))}
          </Box>
        )}

        <Divider sx={{ my: 2 }} />

        {/* Replies */}
        <Typography variant="subtitle2" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: 1 }}>
          回复 ({ann.replies?.length || 0})
        </Typography>
        {nested.map(r => (
          <ReplyItem key={r.id} reply={r} onReply={(pid) => setReplyParentId(pid)} />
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
            onChange={(e) => setReplyContent(e.target.value)}
            sx={{ '& .MuiInputBase-root': { fontFamily: '"Noto Sans SC", sans-serif' } }} />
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
  )
}
