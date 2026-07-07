import React, { useState, useCallback, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box, Typography, Tabs, Tab, Card, CardContent, CardActions,
  Button, IconButton, Tooltip, Dialog, DialogTitle, DialogContent,
  DialogContentText, DialogActions, Divider, Chip
} from '@mui/material'
import DeleteForeverIcon from '@mui/icons-material/DeleteForever'
import RestoreFromTrashIcon from '@mui/icons-material/RestoreFromTrash'
import DeleteSweepIcon from '@mui/icons-material/DeleteSweep'
import AutoStoriesIcon from '@mui/icons-material/AutoStories'
import { useApp } from '../store/AppContext'
import { useAdmin } from '../store/AdminContext'

function AnnotationTrash() {
  const { getAnnotationTrash, restoreAnnotationTrash, purgeAnnotationTrash, getWork } = useApp()
  const navigate = useNavigate()
  const [trashList, setTrashList] = useState([])
  const [dialog, setDialog] = useState({ open: false, id: null, type: '' })

  const refresh = useCallback(() => {
    setTrashList(getAnnotationTrash().sort((a, b) => (b.trashedAt || 0) - (a.trashedAt || 0)))
  }, [getAnnotationTrash])

  useEffect(() => { refresh() }, [refresh])

  const handleRestore = (id) => {
    if (restoreAnnotationTrash(id)) {
      refresh()
    }
  }

  const handlePurge = (id) => {
    purgeAnnotationTrash(id)
    refresh()
  }

  const handlePurgeAll = () => {
    trashList.forEach(a => purgeAnnotationTrash(a.id))
    refresh()
    setDialog({ open: false, id: null, type: '' })
  }

  const truncate = (text, len = 80) => {
    if (!text) return ''
    return text.length > len ? text.slice(0, len) + '...' : text
  }

  const formatTime = (ts) => {
    if (!ts) return ''
    const d = new Date(ts)
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`
  }

  if (trashList.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 12 }}>
        <Typography sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 32, color: '#2C1810', opacity: 0.15, mb: 2 }}>
          &#12300;&#12301;
        </Typography>
        <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5 }}>
          回收站为空
        </Typography>
      </Box>
    )
  }

  return (
    <>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
        <Button
          size="small"
          color="error"
          startIcon={<DeleteSweepIcon />}
          onClick={() => setDialog({ open: true, id: null, type: 'purgeAllAnnos' })}
          sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 12 }}
        >
          清空批注回收站
        </Button>
      </Box>
      {trashList.map(a => {
        const work = getWork(a.workId)
        return (
          <Card key={a.id} variant="outlined" sx={{ mb: 1.5, borderColor: 'rgba(196,30,58,0.15)', '&:hover': { borderColor: 'rgba(196,30,58,0.3)' } }}>
            <CardContent sx={{ pb: 1, '&:last-child': { pb: 1 } }}>
              <Typography variant="body2" sx={{
                fontFamily: '"Noto Serif SC", serif', color: '#2C1810',
                bgcolor: 'rgba(196,30,58,0.06)', p: 1.5, borderRadius: 1,
                mb: 1, fontStyle: 'italic', lineHeight: 1.6
              }}>
                {truncate(a.selectedText || a.comment || '无内容', 120)}
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                {work && (
                  <Chip
                    icon={<AutoStoriesIcon sx={{ fontSize: 14 }} />}
                    label={work.title}
                    size="small"
                    onClick={() => navigate(`/read/${a.workId}?annotation=${a.id}`)}
                    sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 11, height: 24 }}
                  />
                )}
                {(a.tags || []).map(t => (
                  <Chip key={t} label={t} size="small" variant="outlined"
                    sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 10, height: 22, borderColor: 'rgba(196,30,58,0.2)' }} />
                ))}
              </Box>
              <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#999', display: 'block', mt: 0.5 }}>
                删除时间: {formatTime(a.trashedAt)}
              </Typography>
            </CardContent>
            <CardActions sx={{ pt: 0 }}>
              <Tooltip title="恢复">
                <IconButton size="small" onClick={() => handleRestore(a.id)}
                  sx={{ color: '#4CAF50' }}>
                  <RestoreFromTrashIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="彻底删除">
                <IconButton size="small" onClick={() => setDialog({ open: true, id: a.id, type: 'purgeAnno' })}
                  sx={{ color: '#F44336' }}>
                  <DeleteForeverIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </CardActions>
          </Card>
        )
      })}

      <Dialog open={dialog.open} onClose={() => setDialog({ open: false, id: null, type: '' })}>
        <DialogTitle sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000' }}>
          {dialog.type === 'purgeAllAnnos' ? '清空批注回收站' : '彻底删除'}
        </DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810' }}>
            {dialog.type === 'purgeAllAnnos'
              ? '确定要彻底删除回收站中的所有批注吗？此操作不可恢复。'
              : '确定要彻底删除这条批注吗？此操作不可恢复。'}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog({ open: false, id: null, type: '' })}
            sx={{ fontFamily: '"Noto Serif SC", serif' }}>取消</Button>
          <Button onClick={() => {
            if (dialog.type === 'purgeAllAnnos') handlePurgeAll()
            else handlePurge(dialog.id)
            setDialog({ open: false, id: null, type: '' })
          }} variant="contained" color="error"
            sx={{ fontFamily: '"Noto Serif SC", serif', '&:hover': { bgcolor: '#d32f2f' } }}>确定删除</Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

function WorksTrash() {
  const { getTrash, restoreWork, purgeWork } = useAdmin()
  const navigate = useNavigate()
  const [trashList, setTrashList] = useState([])
  const [dialog, setDialog] = useState({ open: false, id: null, type: '' })

  const refresh = useCallback(() => {
    setTrashList(getTrash().sort((a, b) => (b.trashedAt || 0) - (a.trashedAt || 0)))
  }, [getTrash])

  useEffect(() => { refresh() }, [refresh])

  const handleRestore = (id) => {
    if (restoreWork(id)) {
      refresh()
    }
  }

  const handlePurge = (id) => {
    purgeWork(id)
    refresh()
  }

  const handlePurgeAll = () => {
    trashList.forEach(w => purgeWork(w.id))
    refresh()
    setDialog({ open: false, id: null, type: '' })
  }

  const formatTime = (ts) => {
    if (!ts) return ''
    const d = new Date(ts)
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`
  }

  if (trashList.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 12 }}>
        <Typography sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 32, color: '#2C1810', opacity: 0.15, mb: 2 }}>
          &#12300;&#12301;
        </Typography>
        <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5 }}>
          回收站为空
        </Typography>
      </Box>
    )
  }

  return (
    <>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
        <Button
          size="small"
          color="error"
          startIcon={<DeleteSweepIcon />}
          onClick={() => setDialog({ open: true, id: null, type: 'purgeAllWorks' })}
          sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 12 }}
        >
          清空著作回收站
        </Button>
      </Box>
      {trashList.map(w => {
        const chapterCount = Object.keys(w.chapters || {}).length
        return (
          <Card key={w.id} variant="outlined" sx={{ mb: 1.5, borderColor: 'rgba(196,30,58,0.15)', '&:hover': { borderColor: 'rgba(196,30,58,0.3)' } }}>
            <CardContent sx={{ pb: 1, '&:last-child': { pb: 1 } }}>
              <Typography variant="subtitle1" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 700, color: '#2C1810' }}>
                {w.title}
              </Typography>
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mt: 0.5 }}>
                <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#999' }}>
                  作者: {w.author || '佚名'}
                </Typography>
                <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#999' }}>
                  章节: {chapterCount}
                </Typography>
                <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#999' }}>
                  删除时间: {formatTime(w.trashedAt)}
                </Typography>
              </Box>
            </CardContent>
            <CardActions sx={{ pt: 0 }}>
              <Tooltip title="恢复">
                <IconButton size="small" onClick={() => handleRestore(w.id)}
                  sx={{ color: '#4CAF50' }}>
                  <RestoreFromTrashIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="彻底删除">
                <IconButton size="small" onClick={() => setDialog({ open: true, id: w.id, type: 'purgeWork' })}
                  sx={{ color: '#F44336' }}>
                  <DeleteForeverIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </CardActions>
          </Card>
        )
      })}

      <Dialog open={dialog.open} onClose={() => setDialog({ open: false, id: null, type: '' })}>
        <DialogTitle sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000' }}>
          {dialog.type === 'purgeAllWorks' ? '清空著作回收站' : '彻底删除'}
        </DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810' }}>
            {dialog.type === 'purgeAllWorks'
              ? '确定要彻底删除回收站中的所有著作吗？此操作不可恢复。'
              : '确定要彻底删除这部著作吗？此操作不可恢复。'}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog({ open: false, id: null, type: '' })}
            sx={{ fontFamily: '"Noto Serif SC", serif' }}>取消</Button>
          <Button onClick={() => {
            if (dialog.type === 'purgeAllWorks') handlePurgeAll()
            else handlePurge(dialog.id)
            setDialog({ open: false, id: null, type: '' })
          }} variant="contained" color="error"
            sx={{ fontFamily: '"Noto Serif SC", serif', '&:hover': { bgcolor: '#d32f2f' } }}>确定删除</Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

export default function Trash() {
  const [tab, setTab] = useState(0)

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 lg:px-12">
      <Typography variant="h5" sx={{
        fontFamily: '"Noto Serif SC", serif', fontWeight: 700,
        color: '#8B0000', mb: 1, letterSpacing: 1
      }}>
        回收站
      </Typography>
      <Typography variant="body2" sx={{
        fontFamily: '"Noto Serif SC", serif', color: '#999', mb: 3
      }}>
        已删除的批注和著作存放在此处，可恢复或彻底删除。
      </Typography>

      <Tabs value={tab} onChange={(_, v) => setTab(v)}
        sx={{
          mb: 3, borderBottom: 1, borderColor: 'divider',
          '& .MuiTab-root': { fontFamily: '"Noto Serif SC", serif', textTransform: 'none', fontSize: 14 },
          '& .Mui-selected': { color: '#C41E3A' },
          '& .MuiTabs-indicator': { bgcolor: '#C41E3A' },
        }}>
        <Tab label="批注回收站" />
        <Tab label="著作回收站" />
      </Tabs>

      {tab === 0 && <AnnotationTrash />}
      {tab === 1 && <WorksTrash />}
    </div>
  )
}
