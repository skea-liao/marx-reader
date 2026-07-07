import React, { useState, useMemo } from 'react'
import { Typography, TextField, Button, Box, ToggleButtonGroup, ToggleButton, Chip } from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import SortIcon from '@mui/icons-material/Sort'
import { useApp } from '../store/AppContext'
import DiscussionCard from '../components/DiscussionCard'

const SORT_OPTIONS = [
  { value: 'latest', label: '最新' },
  { value: 'replies', label: '最多回复' },
]

export default function Discuss() {
  const { discussions, addDiscussion } = useApp()
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [sortBy, setSortBy] = useState('latest')

  const handleSubmit = () => {
    if (!title.trim() || !content.trim()) return
    addDiscussion(title.trim(), content.trim())
    setTitle('')
    setContent('')
    setShowForm(false)
  }

  const sorted = useMemo(() => {
    const arr = [...discussions]
    if (sortBy === 'replies') {
      arr.sort((a, b) => b.replies.length - a.replies.length)
    } else {
      arr.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    }
    return arr
  }, [discussions, sortBy])

  return (
    <div className="max-w-5xl mx-auto px-4 lg:max-w-[80rem] lg:px-12 py-8">
      <div className="flex items-center justify-between mb-6">
        <Typography variant="h3" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 900, color: '#8B0000' }}>
          讨论社区
        </Typography>
        <Button startIcon={<AddIcon />} variant="contained"
          onClick={() => setShowForm(true)}
          sx={{ bgcolor: '#C41E3A', fontFamily: '"Noto Serif SC", serif', '&:hover': { bgcolor: '#8B0000' } }}>
          发起讨论
        </Button>
      </div>

      {showForm && (
        <Box sx={{ mb: 4, p: 3, border: '1px solid #E8DDD0', borderRadius: 2, bgcolor: '#FDF8F0' }}>
          <TextField fullWidth label="讨论标题" value={title} onChange={(e) => setTitle(e.target.value)}
            sx={{ mb: 2, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }} />
          <TextField fullWidth multiline rows={4} label="讨论内容" value={content} onChange={(e) => setContent(e.target.value)}
            sx={{ mb: 2, '& .MuiInputBase-root': { fontFamily: '"Noto Sans SC", sans-serif' } }} />
          <div className="flex justify-end gap-2">
            <Button onClick={() => setShowForm(false)} sx={{ fontFamily: '"Noto Serif SC", serif' }}>取消</Button>
            <Button onClick={handleSubmit} variant="contained" disabled={!title.trim() || !content.trim()}
              sx={{ bgcolor: '#C41E3A', fontFamily: '"Noto Serif SC", serif', '&:hover': { bgcolor: '#8B0000' } }}>
              发布
            </Button>
          </div>
        </Box>
      )}

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Typography variant="body2" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5 }}>
          共 {discussions.length} 个讨论
        </Typography>
        <ToggleButtonGroup size="small" value={sortBy} exclusive
          onChange={(_, v) => v && setSortBy(v)}
          sx={{ '& .MuiToggleButton-root': { fontFamily: '"Noto Serif SC", serif', fontSize: 12, px: 2 }, '& .Mui-selected': { color: '#C41E3A', bgcolor: 'rgba(196,30,58,0.08)' } }}>
          {SORT_OPTIONS.map(opt => (
            <ToggleButton key={opt.value} value={opt.value}>{opt.label}</ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Box>

      {sorted.length === 0 ? (
        <div className="text-center py-16">
          <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5 }}>
            还没有讨论，发起第一个吧
          </Typography>
        </div>
      ) : (
        sorted.map(d => (
          <DiscussionCard key={d.id} discussion={d} />
        ))
      )}
    </div>
  )
}
