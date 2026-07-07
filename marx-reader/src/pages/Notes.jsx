import React, { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Typography, Card, CardContent, IconButton, Box, Chip } from '@mui/material'
import DeleteIcon from '@mui/icons-material/Delete'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import { useApp } from '../store/AppContext'

export default function Notes() {
  const { notes, removeNote, works, getWork } = useApp()
  const navigate = useNavigate()

  const groupedNotes = useMemo(() => {
    const map = {}
    notes.forEach(n => {
      const w = getWork(n.workId)
      const key = w?.title || '未知著作'
      if (!map[key]) map[key] = { work: w, notes: [] }
      map[key].notes.push(n)
    })
    return Object.entries(map).sort(([, a], [, b]) =>
      b.notes[b.notes.length - 1].createdAt.localeCompare(a.notes[a.notes.length - 1].createdAt)
    )
  }, [notes, works])

  return (
    <div className="max-w-5xl mx-auto px-4 lg:max-w-[80rem] lg:px-12 py-8">
      <Typography variant="h3" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 900, color: '#8B0000', textAlign: 'center', mb: 2 }}>
        读书笔记
      </Typography>
      <Typography variant="body1" sx={{ textAlign: 'center', color: '#2C1810', opacity: 0.6, mb: 6, fontFamily: '"Noto Serif SC", serif' }}>
        共 {notes.length} 条笔记，{groupedNotes.length} 部著作
      </Typography>

      {notes.length === 0 ? (
        <div className="text-center py-16">
          <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5 }}>
            阅读时点击底部工具栏的笔图标即可创建笔记
          </Typography>
        </div>
      ) : (
        <div className="space-y-8">
          {groupedNotes.map(([title, group]) => (
            <Box key={title}>
              <Typography variant="h6"
                onClick={() => navigate(`/read/${group.work?.id}`)}
                sx={{
                  fontFamily: '"Noto Serif SC", serif', fontWeight: 700, color: '#8B0000', mb: 2, cursor: 'pointer',
                  '&:hover': { color: '#C41E3A' }
                }}>
                {title}
                <Chip label={group.notes.length} size="small"
                  sx={{ ml: 1, bgcolor: '#C41E3A', color: 'white', fontFamily: '"Noto Serif SC", serif', height: 20, fontSize: 11 }} />
              </Typography>
              <div className="space-y-2">
                {group.notes.map(n => (
                  <Card key={n.id} sx={{ border: '1px solid #E8DDD0', borderRadius: 2 }}>
                    <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                          <Typography variant="body2" sx={{
                            fontFamily: '"Noto Sans SC", sans-serif',
                            color: '#2C1810',
                            whiteSpace: 'pre-wrap',
                            lineHeight: 1.8,
                          }}>
                            {n.content}
                          </Typography>
                          <Typography variant="caption" sx={{
                            fontFamily: '"Noto Serif SC", serif',
                            color: '#2C1810',
                            opacity: 0.4,
                            mt: 1,
                            display: 'block',
                          }}>
                            {new Date(n.createdAt).toLocaleString('zh-CN')}
                          </Typography>
                        </div>
                        <div className="flex items-center gap-0.5">
                          <IconButton size="small"
                            onClick={() => navigate(`/read/${group.work?.id}`)}
                            sx={{ color: '#C41E3A' }}>
                            <OpenInNewIcon sx={{ fontSize: 16 }} />
                          </IconButton>
                          <IconButton size="small"
                            onClick={() => removeNote(n.id)}
                            sx={{ color: '#999' }}>
                            <DeleteIcon sx={{ fontSize: 16 }} />
                          </IconButton>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </Box>
          ))}
        </div>
      )}
    </div>
  )
}
