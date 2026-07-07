import React, { useState } from 'react'
import {
  Dialog, DialogTitle, DialogContent, DialogActions, TextField,
  Button, Typography, Chip, Box, Checkbox, FormControlLabel,
} from '@mui/material'
import { useApp } from '../store/AppContext'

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

export default function AnnotationLinkDialog({ annotation, open, onClose }) {
  const { annotations, toggleAnnotationLink, updateAnnotation, works, getWork } = useApp()
  const [searchText, setSearchText] = useState('')
  const [tagInput, setTagInput] = useState('')

  if (!annotation) return null

  const ann = annotations.find(a => a.id === annotation.id) || annotation

  const filteredAnnos = annotations.filter(a => {
    if (a.id === ann.id) return false
    if (!searchText) return true
    const txt = `${a.selectedText} ${a.comment} ${a.authorName}`
    return txt.toLowerCase().includes(searchText.toLowerCase())
  }).slice(0, 20)

  const filteredWorks = works.filter(w => {
    if (!searchText) return true
    return `${w.title} ${w.author}`.toLowerCase().includes(searchText.toLowerCase())
  }).slice(0, 10)

  const handleToggleLink = (targetId) => {
    toggleAnnotationLink(ann.id, targetId)
  }

  const handleToggleWork = (workId) => {
    const has = ann.linkedWorkIds?.includes(workId)
    updateAnnotation(ann.id, {
      linkedWorkIds: has
        ? ann.linkedWorkIds.filter(wid => wid !== workId)
        : [...(ann.linkedWorkIds || []), workId]
    })
  }

  const handleAddTag = () => {
    const tag = tagInput.trim()
    if (!tag) return
    const existing = ann.tags || []
    if (existing.includes(tag)) return
    updateAnnotation(ann.id, { tags: [...existing, tag] })
    setTagInput('')
  }

  const handleRemoveTag = (tag) => {
    updateAnnotation(ann.id, { tags: (ann.tags || []).filter(t => t !== tag) })
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontFamily: '"Noto Serif SC", serif' }}>
        关联管理
      </DialogTitle>
      <DialogContent dividers>
        {/* Tags */}
        <Typography variant="subtitle2" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: 1 }}>
          标签
        </Typography>
        <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mb: 1 }}>
          {(ann.tags || []).map(tag => {
            const c = tagColor(tag)
            return (
              <Chip key={tag} label={tag} size="small" onDelete={() => handleRemoveTag(tag)}
                sx={{ fontFamily: '"Noto Serif SC", serif', bgcolor: c.bg, color: c.fg }} />
            )
          })}
        </Box>
        <Box sx={{ display: 'flex', gap: 1, mb: 3 }}>
          <TextField size="small" placeholder="添加标签" value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddTag() } }}
            sx={{ flex: 1, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }} />
          <Button size="small" variant="outlined" onClick={handleAddTag}
            sx={{ borderColor: '#C41E3A', color: '#C41E3A', fontFamily: '"Noto Serif SC", serif' }}>
            添加
          </Button>
        </Box>

        {/* Search */}
        <TextField fullWidth size="small" placeholder="搜索批注或著作以关联..."
          value={searchText} onChange={(e) => setSearchText(e.target.value)}
          sx={{ mb: 2, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }} />

        {/* Link to other annotations */}
        {filteredAnnos.length > 0 && (
          <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle2" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: 1 }}>
              关联批注
            </Typography>
            {filteredAnnos.map(a => {
              const checked = (ann.linkedAnnotationIds || []).includes(a.id)
              const w = getWork(a.workId)
              return (
                <FormControlLabel key={a.id}
                  control={<Checkbox checked={checked} onChange={() => handleToggleLink(a.id)}
                    sx={{ color: '#C41E3A', '&.Mui-checked': { color: '#C41E3A' } }} />}
                  label={
                    <Box>
                      <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 600 }}>
                        {a.authorName} · {w?.title}
                      </Typography>
                      <Typography variant="caption" sx={{ display: 'block', color: '#2C1810', opacity: 0.6, fontStyle: 'italic' }}>
                        "{a.selectedText?.slice(0, 40)}{a.selectedText?.length > 40 ? '...' : ''}"
                      </Typography>
                    </Box>
                  }
                  sx={{ display: 'flex', mb: 0.5, alignItems: 'flex-start', width: '100%' }} />
              )
            })}
          </Box>
        )}

        {/* Link to works */}
        {filteredWorks.length > 0 && (
          <Box>
            <Typography variant="subtitle2" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: 1 }}>
              关联著作
            </Typography>
            {filteredWorks.map(w => {
              const checked = (ann.linkedWorkIds || []).includes(w.id)
              return (
                <FormControlLabel key={w.id}
                  control={<Checkbox checked={checked} onChange={() => handleToggleWork(w.id)}
                    sx={{ color: '#D4A843', '&.Mui-checked': { color: '#D4A843' } }} />}
                  label={
                    <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif' }}>
                      {w.title} · {w.author} ({w.year})
                    </Typography>
                  }
                  sx={{ display: 'flex', width: '100%' }} />
              )
            })}
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={{ fontFamily: '"Noto Serif SC", serif' }}>完成</Button>
      </DialogActions>
    </Dialog>
  )
}
