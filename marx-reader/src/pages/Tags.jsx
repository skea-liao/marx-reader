import React, { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Typography, TextField, Button, Chip, Box, Card, CardContent,
  IconButton, Dialog, DialogTitle, DialogContent, DialogActions,
  Snackbar, Alert,
} from '@mui/material'
import EditIcon from '@mui/icons-material/Edit'
import DeleteIcon from '@mui/icons-material/Delete'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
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

export default function Tags() {
  const { annotations, tagMeta, renameTag, updateTagMeta, deleteTagMeta } = useApp()
  const navigate = useNavigate()

  const [editDialog, setEditDialog] = useState({ open: false, tag: '', name: '', desc: '' })
  const [snackbar, setSnackbar] = useState({ open: false, message: '' })

  const tagStats = useMemo(() => {
    const stats = {}
    annotations.forEach(a => {
      (a.tags || []).forEach(t => {
        if (!stats[t]) stats[t] = 0
        stats[t]++
      })
    })
    return stats
  }, [annotations])

  const sorted = useMemo(() =>
    Object.keys(tagStats).sort((a, b) => tagStats[b] - tagStats[a]),
    [tagStats]
  )

  const handleOpenEdit = (tag) => {
    const meta = tagMeta[tag] || {}
    setEditDialog({ open: true, tag, name: tag, desc: meta.description || '' })
  }

  const handleSaveEdit = () => {
    const newName = editDialog.name.trim()
    if (!newName) return
    if (newName !== editDialog.tag) {
      renameTag(editDialog.tag, newName)
      setSnackbar({ open: true, message: `标签「${editDialog.tag}」已重命名为「${newName}」` })
    }
    updateTagMeta(newName, { description: editDialog.desc.trim() })
    setEditDialog({ open: false, tag: '', name: '', desc: '' })
    if (newName === editDialog.tag) {
      setSnackbar({ open: true, message: '标签信息已更新' })
    }
  }

  const handleDelete = (tag) => {
    deleteTagMeta(tag)
    setSnackbar({ open: true, message: `标签「${tag}」的描述已清除` })
  }

  return (
    <div className="max-w-5xl mx-auto px-4 lg:max-w-[80rem] lg:px-12 py-8">
      <Typography variant="h3" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 900, color: '#8B0000', textAlign: 'center', mb: 2 }}>
        标签管理
      </Typography>
      <Typography variant="body1" sx={{ textAlign: 'center', color: '#2C1810', opacity: 0.6, mb: 6, fontFamily: '"Noto Serif SC", serif' }}>
        共 {sorted.length} 个标签，来自 {annotations.length} 条批注
      </Typography>

      {sorted.length === 0 ? (
        <div className="text-center py-16">
          <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5 }}>
            还没有标签，创建批注时添加标签即可在此管理
          </Typography>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {sorted.map(tag => {
            const c = tagColor(tag)
            const meta = tagMeta[tag] || {}
            return (
              <Card key={tag} sx={{ border: '1px solid #E8DDD0', borderRadius: 2, transition: 'all 0.2s', '&:hover': { borderColor: c.bg } }}>
                <CardContent sx={{ p: 2.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                    <Chip label={tag} size="medium"
                      onClick={() => navigate(`/annotations?tag=${encodeURIComponent(tag)}&tab=1`)}
                      sx={{
                        fontFamily: '"Noto Serif SC", serif', fontSize: 14, fontWeight: 600,
                        bgcolor: c.bg, color: c.fg, cursor: 'pointer',
                        '&:hover': { opacity: 0.85 },
                      }} />
                    <Box sx={{ display: 'flex', gap: 0.25 }}>
                      <IconButton size="small" onClick={() => handleOpenEdit(tag)}
                        sx={{ color: '#C41E3A' }}>
                        <EditIcon sx={{ fontSize: 18 }} />
                      </IconButton>
                      {meta.description && (
                        <IconButton size="small" onClick={() => handleDelete(tag)}
                          sx={{ color: '#ccc' }}>
                          <DeleteIcon sx={{ fontSize: 18 }} />
                        </IconButton>
                      )}
                    </Box>
                  </Box>

                  {meta.description ? (
                    <Typography variant="body2" sx={{
                      fontFamily: '"Noto Sans SC", sans-serif', color: '#2C1810',
                      fontSize: 13, lineHeight: 1.6, mb: 1,
                    }}>
                      {meta.description}
                    </Typography>
                  ) : (
                    <Typography variant="body2" sx={{
                      fontFamily: '"Noto Serif SC", serif', color: '#ccc', fontStyle: 'italic',
                      fontSize: 12, mb: 1,
                    }}>
                      点击编辑图标添加说明
                    </Typography>
                  )}

                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Chip label={`${tagStats[tag]} 条批注`} size="small"
                      icon={<OpenInNewIcon sx={{ fontSize: 12 }} />}
                      onClick={() => navigate(`/annotations?tag=${encodeURIComponent(tag)}&tab=1`)}
                      sx={{
                        fontFamily: '"Noto Serif SC", serif', fontSize: 11, height: 22,
                        bgcolor: 'rgba(196,30,58,0.08)', color: '#C41E3A', cursor: 'pointer',
                      }} />
                  </Box>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <Dialog open={editDialog.open} onClose={() => setEditDialog({ open: false, tag: '', name: '', desc: '' })} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontFamily: '"Noto Serif SC", serif' }}>
          编辑标签
        </DialogTitle>
        <DialogContent dividers>
          <TextField fullWidth label="标签名称" size="small" value={editDialog.name}
            onChange={(e) => setEditDialog({ ...editDialog, name: e.target.value })}
            sx={{ mb: 2, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }} />
          <TextField fullWidth label="标签说明" multiline rows={3} value={editDialog.desc}
            onChange={(e) => setEditDialog({ ...editDialog, desc: e.target.value })}
            placeholder="描述这个标签的含义或用途..."
            sx={{ '& .MuiInputBase-root': { fontFamily: '"Noto Sans SC", sans-serif' } }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditDialog({ open: false, tag: '', name: '', desc: '' })}
            sx={{ fontFamily: '"Noto Serif SC", serif' }}>取消</Button>
          <Button variant="contained" onClick={handleSaveEdit}
            sx={{ bgcolor: '#C41E3A', fontFamily: '"Noto Serif SC", serif', '&:hover': { bgcolor: '#8B0000' } }}>
            保存
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={snackbar.open} autoHideDuration={2500}
        onClose={() => setSnackbar({ open: false, message: '' })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="success" variant="filled" sx={{ fontFamily: '"Noto Serif SC", serif' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </div>
  )
}
