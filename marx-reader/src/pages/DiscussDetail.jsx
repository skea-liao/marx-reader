import React, { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { Typography, Card, CardContent, TextField, Button, Avatar, IconButton, Box, Chip } from '@mui/material'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import ReplyIcon from '@mui/icons-material/Reply'
import DeleteIcon from '@mui/icons-material/Delete'
import { useApp } from '../store/AppContext'
import { useAuth } from '../store/AuthContext'
import { format } from 'date-fns'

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

function ReplyItem({ reply, depth = 0, onReply, onDelete, currentUserId }) {
  const isOwner = currentUserId === reply.authorId
  return (
    <Box sx={{ ml: depth > 0 ? 4 : 0, mb: 1.5 }}>
      <Card sx={{ border: '1px solid #E8DDD0', borderRadius: 2, bgcolor: depth > 0 ? '#F5F0E8' : '#FDF8F0' }}>
        <CardContent sx={{ py: 1.5, px: 2, '&:last-child': { pb: 1.5 } }}>
          <div className="flex items-center gap-2 mb-1">
            <Avatar sx={{ bgcolor: depth > 0 ? '#C41E3A' : '#D4A843', width: 22, height: 22, fontSize: 10, fontFamily: '"Noto Serif SC", serif' }}>
              {reply.author[0]}
            </Avatar>
            <Typography variant="body2" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 600, fontSize: 13 }}>
              {reply.author}
            </Typography>
            <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.4, fontSize: 11 }}>
              {format(new Date(reply.createdAt), 'MM-dd HH:mm')}
            </Typography>
            <div className="flex-1" />
            <IconButton size="small" onClick={() => onReply(reply.id)}
              sx={{ color: '#C41E3A', p: 0.25 }}>
              <ReplyIcon sx={{ fontSize: 14 }} />
            </IconButton>
            {isOwner && (
              <IconButton size="small" onClick={() => {
                if (window.confirm('确定删除这条回复吗？')) onDelete(reply.id)
              }}
                sx={{ color: '#999', '&:hover': { color: '#C41E3A' }, p: 0.25 }}>
                <DeleteIcon sx={{ fontSize: 14 }} />
              </IconButton>
            )}
          </div>
          <Typography variant="body2" sx={{ fontFamily: '"Noto Sans SC", sans-serif', color: '#2C1810', lineHeight: 1.7, fontSize: 13 }}>
            {reply.content}
          </Typography>
        </CardContent>
      </Card>
      {(reply.replies || []).map(r => (
        <ReplyItem key={r.id} reply={r} depth={depth + 1} onReply={onReply} onDelete={onDelete} currentUserId={currentUserId} />
      ))}
    </Box>
  )
}

export default function DiscussDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { discussions, addReply, removeDiscussion, removeDiscussionReply, displayName } = useApp()
  const { currentUser } = useAuth()
  const discussion = discussions.find(d => d.id === id)
  const [replyContent, setReplyContent] = useState('')
  const [replyToId, setReplyToId] = useState(null)
  const [replyingToAuthor, setReplyingToAuthor] = useState('')

  if (!discussion) {
    return (
      <div className="max-w-5xl mx-auto px-4 lg:max-w-[80rem] lg:px-12 py-16 text-center">
        <Typography sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 20, color: '#8B0000' }}>
          讨论未找到
        </Typography>
        <Button onClick={() => navigate('/discuss')} sx={{ mt: 2, fontFamily: '"Noto Serif SC", serif', color: '#C41E3A' }}>
          返回社区
        </Button>
      </div>
    )
  }

  const handleReply = () => {
    if (!replyContent.trim()) return
    const parentId = replyToId || null
    addReply(discussion.id, replyContent.trim(), parentId)
    setReplyContent('')
    setReplyToId(null)
    setReplyingToAuthor('')
  }

  const handleCancelReply = () => {
    setReplyToId(null)
    setReplyingToAuthor('')
    setReplyContent('')
  }

  const handleDeleteReply = (replyId) => {
    removeDiscussionReply(discussion.id, replyId)
  }

  const handleDeleteDiscussion = () => {
    if (window.confirm('确定删除这个讨论及其所有回复吗？')) {
      removeDiscussion(discussion.id)
      navigate('/discuss')
    }
  }

  const isOwner = currentUser?.id === discussion.authorId
  const currentUserId = currentUser?.id
  const nested = nestReplies(discussion.replies)

  return (
    <div className="max-w-5xl mx-auto px-4 lg:max-w-[80rem] lg:px-12 py-8">
      <IconButton onClick={() => navigate('/discuss')} sx={{ mb: 2 }}>
        <ArrowBackIcon />
      </IconButton>

      <Card sx={{ mb: 4, border: '1px solid #E8DDD0', borderRadius: 2 }}>
        <CardContent sx={{ p: 4 }}>
          <div className="flex items-center gap-2 mb-3">
            <Avatar sx={{ bgcolor: '#C41E3A', width: 36, height: 36, fontFamily: '"Noto Serif SC", serif' }}>
              {discussion.author[0]}
            </Avatar>
            <div>
              <Typography variant="subtitle1" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 700 }}>
                {discussion.author}
              </Typography>
              <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.5 }}>
                {format(new Date(discussion.createdAt), 'yyyy-MM-dd HH:mm')}
              </Typography>
            </div>
          </div>
          <Typography variant="h5" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 900, color: '#8B0000', mb: 2 }}>
            {discussion.title}
          </Typography>
          <Typography sx={{ fontFamily: '"Noto Sans SC", sans-serif', lineHeight: 1.8, color: '#2C1810' }}>
            {discussion.content}
          </Typography>
          {isOwner && (
            <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
              <Button size="small" color="error" startIcon={<DeleteIcon />}
                onClick={handleDeleteDiscussion}
                sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 12 }}>
                删除讨论
              </Button>
            </Box>
          )}
        </CardContent>
      </Card>

      <Typography variant="h6" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: 2 }}>
        回复 ({discussion.replies.length})
      </Typography>

      {nested.map(r => (
        <ReplyItem key={r.id} reply={r}
          currentUserId={currentUserId}
          onReply={(rid) => {
            const target = discussion.replies.find(rp => rp.id === rid)
            setReplyToId(rid)
            setReplyingToAuthor(target?.author || '')
          }}
          onDelete={handleDeleteReply} />
      ))}

      <Box sx={{ mt: 4, p: 3, border: '1px solid #E8DDD0', borderRadius: 2, bgcolor: '#FDF8F0' }}>
        {replyToId && (
          <Chip label={`回复 @${replyingToAuthor}`} size="small" onDelete={handleCancelReply}
            sx={{ mb: 1.5, fontFamily: '"Noto Serif SC", serif', bgcolor: '#F5F0E8', color: '#C41E3A', border: '1px solid #C41E3A' }} />
        )}
        <TextField fullWidth multiline rows={3}
          placeholder={replyToId ? `回复 ${replyingToAuthor}...` : `${displayName}，说说你的看法...`}
          value={replyContent} onChange={(e) => setReplyContent(e.target.value)}
          sx={{ '& .MuiInputBase-root': { fontFamily: '"Noto Sans SC", sans-serif' } }} />
        <div className="flex justify-end gap-2 mt-2">
          {replyToId && (
            <Button onClick={handleCancelReply} sx={{ fontFamily: '"Noto Serif SC", serif' }}>
              取消回复
            </Button>
          )}
          <Button onClick={handleReply} variant="contained" disabled={!replyContent.trim()}
            startIcon={<ReplyIcon />}
            sx={{ bgcolor: '#C41E3A', fontFamily: '"Noto Serif SC", serif', '&:hover': { bgcolor: '#8B0000' } }}>
            回复
          </Button>
        </div>
      </Box>
    </div>
  )
}
