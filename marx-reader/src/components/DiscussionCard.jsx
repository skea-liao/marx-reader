import React from 'react'
import { Card, CardContent, Typography, Avatar, Chip, IconButton } from '@mui/material'
import { Link } from 'react-router-dom'
import ReplyIcon from '@mui/icons-material/Reply'
import DeleteIcon from '@mui/icons-material/Delete'
import { format } from 'date-fns'
import { useApp } from '../store/AppContext'
import { useAuth } from '../store/AuthContext'

export default function DiscussionCard({ discussion }) {
  const { removeDiscussion } = useApp()
  const { currentUser } = useAuth()
  const isOwner = currentUser?.id === discussion.authorId

  const handleDelete = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (window.confirm('确定删除这个讨论吗？')) {
      removeDiscussion(discussion.id)
    }
  }

  return (
    <Card sx={{ mb: 2, border: '1px solid #E8DDD0', borderRadius: 2, '&:hover': { borderColor: '#C41E3A' } }}>
      <CardContent>
        <div className="flex items-center gap-2 mb-2">
          <Avatar sx={{ bgcolor: '#C41E3A', width: 28, height: 28, fontSize: 12, fontFamily: '"Noto Serif SC", serif' }}>
            {discussion.author[0]}
          </Avatar>
          <Typography variant="body2" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 600 }}>
            {discussion.author}
          </Typography>
          <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.5 }}>
            {format(new Date(discussion.createdAt), 'MM-dd HH:mm')}
          </Typography>
          <div className="flex-1" />
          {isOwner && (
            <IconButton size="small" onClick={handleDelete}
              sx={{ color: '#999', '&:hover': { color: '#C41E3A' }, p: 0.5 }}>
              <DeleteIcon sx={{ fontSize: 16 }} />
            </IconButton>
          )}
        </div>
        <Typography variant="subtitle1" component={Link} to={`/discuss/${discussion.id}`}
          sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 700, color: '#2C1810', textDecoration: 'none', '&:hover': { color: '#C41E3A' } }}>
          {discussion.title}
        </Typography>
        <Typography variant="body2" sx={{ mt: 1, color: '#2C1810', opacity: 0.7, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {discussion.content}
        </Typography>
        <div className="flex items-center gap-1 mt-2">
          <Chip icon={<ReplyIcon sx={{ fontSize: 14 }} />}
            label={`${discussion.replies.length} 回复`} size="small"
            sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 11, bgcolor: '#F5F0E8' }} />
        </div>
      </CardContent>
    </Card>
  )
}
