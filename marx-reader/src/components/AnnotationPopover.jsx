import React, { useState, useEffect, useRef, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { Box, TextField, Button, Chip, Typography } from '@mui/material'
import CreateIcon from '@mui/icons-material/Create'
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline'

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

export default function AnnotationPopover({ open, position, selectedText, onSubmit, onClose }) {
  const [comment, setComment] = useState('')
  const [tagInput, setTagInput] = useState('')
  const [tags, setTags] = useState([])
  const [showCustomTag, setShowCustomTag] = useState(false)
  const inputRef = useRef(null)
  const tagInputRef = useRef(null)

  useEffect(() => {
    if (open) {
      setComment('')
      setTags([])
      setTagInput('')
      setShowCustomTag(false)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [open])

  const remainingTags = useMemo(
    () => SUGGESTED_TAGS.filter(t => !tags.includes(t)),
    [tags]
  )

  const handleToggleTag = (tag) => {
    if (tags.includes(tag)) {
      setTags(tags.filter(t => t !== tag))
    } else {
      setTags(prev => [...prev, tag])
    }
  }

  const handleAddCustomTag = () => {
    const t = tagInput.trim()
    if (t && !tags.includes(t)) {
      setTags(prev => [...prev, t])
    }
    setTagInput('')
    setShowCustomTag(false)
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

            {/* Quick tag chips — prominent, one-click */}
            <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#555', mb: 0.5, display: 'block' }}>
              标签（点击添加/取消）
            </Typography>
            <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mb: 1 }}>
              {SUGGESTED_TAGS.map((tag) => {
                const active = tags.includes(tag)
                const c = tagColor(tag)
                return (
                  <Chip key={tag} label={tag} size="small" onClick={() => handleToggleTag(tag)}
                    variant={active ? 'filled' : 'outlined'}
                    sx={{
                      fontFamily: '"Noto Serif SC", serif', fontSize: 12, cursor: 'pointer',
                      bgcolor: active ? c.bg : 'transparent',
                      color: active ? c.fg : c.bg,
                      borderColor: active ? c.bg : c.bg,
                      fontWeight: active ? 600 : 400,
                      transition: 'all 0.15s',
                      '&:hover': { bgcolor: c.bg, color: c.fg, opacity: 0.85 },
                    }}
                  />
                )
              })}
              {!showCustomTag && (
                <Chip icon={<AddCircleOutlineIcon sx={{ fontSize: 14 }} />} label="自定义" size="small"
                  onClick={() => { setShowCustomTag(true); setTimeout(() => tagInputRef.current?.focus(), 50) }}
                  variant="outlined"
                  sx={{
                    fontFamily: '"Noto Serif SC", serif', fontSize: 12, cursor: 'pointer',
                    borderColor: '#999', color: '#999',
                    '&:hover': { bgcolor: '#f0f0f0', borderColor: '#555', color: '#555' },
                  }}
                />
              )}
            </Box>

            {/* Custom tag input */}
            {showCustomTag && (
              <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
                <TextField size="small" placeholder="输入自定义标签" value={tagInput}
                  inputRef={tagInputRef}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddCustomTag() } }}
                  sx={{ flex: 1, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif', fontSize: 13 } }} />
                <Button size="small" variant="outlined" onClick={handleAddCustomTag}
                  sx={{ borderColor: '#C41E3A', color: '#C41E3A', fontFamily: '"Noto Serif SC", serif', fontSize: 12, flexShrink: 0 }}>
                  添加
                </Button>
              </Box>
            )}

            {/* Active tags summary */}
            {tags.length > 0 && (
              <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mb: 1.5 }}>
                {tags.map(tag => {
                  const c = tagColor(tag)
                  return (
                    <Chip key={tag} label={tag} size="small" onDelete={() => setTags(tags.filter(t => t !== tag))}
                      sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 11, bgcolor: c.bg, color: c.fg }} />
                  )
                })}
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
