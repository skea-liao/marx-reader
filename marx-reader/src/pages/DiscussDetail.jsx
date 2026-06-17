import React, { useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { Typography, Card, CardContent, TextField, Button, Avatar, IconButton, Box } from '@mui/material'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import ReplyIcon from '@mui/icons-material/Reply'
import { useApp } from '../store/AppContext'
import { format } from 'date-fns'

export default function DiscussDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { discussions, addReply, displayName } = useApp()
  const discussion = discussions.find(d => d.id === id)
  const [replyContent, setReplyContent] = useState('')

  if (!discussion) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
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
    addReply(discussion.id, replyContent.trim())
    setReplyContent('')
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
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
        </CardContent>
      </Card>

      {/* Replies */}
      <Typography variant="h6" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: 3 }}>
        回复 ({discussion.replies.length})
      </Typography>

      {discussion.replies.map(reply => (
        <Card key={reply.id} sx={{ mb: 2, border: '1px solid #E8DDD0', borderRadius: 2 }}>
          <CardContent>
            <div className="flex items-center gap-2 mb-2">
              <Avatar sx={{ bgcolor: '#D4A843', width: 28, height: 28, fontSize: 12, fontFamily: '"Noto Serif SC", serif' }}>
                {reply.author[0]}
              </Avatar>
              <Typography variant="body2" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 600 }}>
                {reply.author}
              </Typography>
              <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.4 }}>
                {format(new Date(reply.createdAt), 'MM-dd HH:mm')}
              </Typography>
            </div>
            <Typography variant="body1" sx={{ fontFamily: '"Noto Sans SC", sans-serif', color: '#2C1810' }}>
              {reply.content}
            </Typography>
          </CardContent>
        </Card>
      ))}

      {/* Reply Form */}
      <Box sx={{ mt: 4, p: 3, border: '1px solid #E8DDD0', borderRadius: 2, bgcolor: '#FDF8F0' }}>
        <TextField fullWidth multiline rows={3} placeholder={`${displayName}，说说你的看法...`}
          value={replyContent} onChange={(e) => setReplyContent(e.target.value)}
          sx={{ '& .MuiInputBase-root': { fontFamily: '"Noto Sans SC", sans-serif' } }} />
        <div className="flex justify-end mt-2">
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
