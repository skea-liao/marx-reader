import React, { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Box, TextField, Button, Chip, Typography } from '@mui/material'
import CreateIcon from '@mui/icons-material/Create'

export default function AnnotationPopover({ open, position, selectedText, onSubmit, onClose }) {
  const [comment, setComment] = useState('')
  const [tagInput, setTagInput] = useState('')
  const [tags, setTags] = useState([])
  const inputRef = useRef(null)

  useEffect(() => {
    if (open) {
      setComment('')
      setTags([])
      setTagInput('')
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [open])

  const handleAddTag = () => {
    const t = tagInput.trim()
    if (t && !tags.includes(t)) {
      setTags(prev => [...prev, t])
    }
    setTagInput('')
  }

  const handleSubmit = () => {
    onSubmit(comment, tags)
  }

  if (!open || !position) return null

  const popoverStyle = {
    position: 'fixed',
    left: Math.min(position.x ?? position.left, window.innerWidth - 380),
    top: (position.y ?? position.bottom) + 8,
    zIndex: 9999,
  }

  return createPortal(
    <>
      <div className="fixed inset-0 z-[9998]" onClick={onClose} />
      <Box sx={popoverStyle}>
        <Box sx={{
          width: 360,
          bgcolor: 'white',
          borderRadius: 2,
          boxShadow: '0 8px 32px rgba(0,0,0,0.25)',
          border: '1px solid #E8DDD0',
          overflow: 'hidden',
        }}>
          <Box sx={{ p: 2, bgcolor: '#FDF8F0', borderBottom: '1px solid #E8DDD0' }}>
            <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', fontStyle: 'italic', fontWeight: 600 }}>
              "{selectedText?.slice(0, 80)}{(selectedText?.length || 0) > 80 ? '...' : ''}"
            </Typography>
          </Box>

          <Box sx={{ p: 2 }}>
            <TextField fullWidth multiline rows={2} placeholder="写下你的批注..."
              value={comment} onChange={(e) => setComment(e.target.value)}
              inputRef={inputRef}
              sx={{ mb: 1.5, '& .MuiInputBase-root': { fontFamily: '"Noto Sans SC", sans-serif', fontSize: 14 } }} />

            <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
              <TextField size="small" placeholder="添加标签" value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddTag() } }}
                sx={{ flex: 1, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif', fontSize: 13 } }} />
              <Button size="small" variant="outlined" onClick={handleAddTag}
                sx={{ borderColor: '#C41E3A', color: '#C41E3A', fontFamily: '"Noto Serif SC", serif', fontSize: 12, flexShrink: 0 }}>
                添加
              </Button>
            </Box>

            {tags.length > 0 && (
              <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mb: 1.5 }}>
                {tags.map(tag => (
                  <Chip key={tag} label={tag} size="small" onDelete={() => setTags(tags.filter(t => t !== tag))}
                    sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 11, bgcolor: '#F5F0E8', color: '#8B0000' }} />
                ))}
              </Box>
            )}

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
              <Button size="small" onClick={onClose} sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 12 }}>取消</Button>
              <Button size="small" variant="contained" onClick={handleSubmit}
                startIcon={<CreateIcon sx={{ fontSize: 16 }} />}
                sx={{ bgcolor: '#C41E3A', fontFamily: '"Noto Serif SC", serif', fontSize: 12, '&:hover': { bgcolor: '#8B0000' } }}>
                创建批注
              </Button>
            </Box>
          </Box>
        </Box>
      </Box>
    </>,
    document.body
  )
}
