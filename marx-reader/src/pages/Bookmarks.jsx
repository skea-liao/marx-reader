import React, { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Typography, Button, Card, CardContent, IconButton, Box, LinearProgress, Chip } from '@mui/material'
import DeleteIcon from '@mui/icons-material/Delete'
import AutoStoriesIcon from '@mui/icons-material/AutoStories'
import EditNoteIcon from '@mui/icons-material/EditNote'
import HistoryIcon from '@mui/icons-material/History'
import { useApp } from '../store/AppContext'

export default function Bookmarks() {
  const { bookmarks, removeBookmark, notes, removeNote, readingHistory, annotations, works, getWork, readingProgress, removeHistoryEntry } = useApp()
  const navigate = useNavigate()

  const bookmarkWorks = useMemo(() =>
    bookmarks.map(b => {
      const w = getWork(b.workId)
      if (!w) return null
      const noteCount = notes.filter(n => n.workId === w.id).length
      const annCount = annotations.filter(a => a.workId === w.id).length
      const progress = readingProgress[w.id] || 0
      const totalCh = w.chapters?.length || 1
      return { ...b, work: w, noteCount, annCount, progress, progressPct: Math.min(100, Math.round((progress / totalCh) * 100)) }
    }).filter(Boolean),
    [bookmarks, notes, annotations, readingProgress, works]
  )

  const recentHistory = useMemo(() =>
    readingHistory
      .map((h, idx) => ({ ...h, _idx: idx }))
      .sort((a, b) => new Date(b.readAt) - new Date(a.readAt))
      .slice(0, 10)
      .map(h => ({
        ...h,
        work: getWork(h.workId),
        noteCount: notes.filter(n => n.workId === h.workId).length,
      }))
      .filter(h => h.work),
    [readingHistory, notes, works]
  )

  const totalNotes = notes.length

  if (bookmarkWorks.length === 0 && recentHistory.length === 0 && totalNotes === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 lg:max-w-[80rem] lg:px-12 py-16 text-center">
        <Typography sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 20, color: '#8B0000', mb: 1 }}>我的书签</Typography>
        <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5, mb: 4 }}>
          暂无书签和阅读记录，去书库挑选经典著作吧
        </Typography>
        <Button component={Link} to="/library" variant="contained"
          sx={{ bgcolor: '#C41E3A', fontFamily: '"Noto Serif SC", serif', '&:hover': { bgcolor: '#8B0000' } }}>
          前往书库
        </Button>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto px-4 lg:max-w-[80rem] lg:px-12 py-8">
      <Typography variant="h3" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 900, color: '#8B0000', textAlign: 'center', mb: 1 }}>
        我的书架
      </Typography>
      <div className="flex justify-center gap-3 mb-8">
        <Chip icon={<AutoStoriesIcon />} label={`${bookmarkWorks.length} 部书签`}
          sx={{ fontFamily: '"Noto Serif SC", serif', bgcolor: '#FDF8F0', color: '#8B0000', px: 1 }} />
        <Chip icon={<EditNoteIcon />} label={`${totalNotes} 条笔记`}
          sx={{ fontFamily: '"Noto Serif SC", serif', bgcolor: '#FDF8F0', color: '#C41E3A', px: 1 }} />
        <Chip icon={<HistoryIcon />} label={`${recentHistory.length} 条历史`}
          sx={{ fontFamily: '"Noto Serif SC", serif', bgcolor: '#FDF8F0', color: '#2C1810', px: 1 }} />
      </div>

      {/* Bookmarked works with progress */}
      {bookmarkWorks.length > 0 && (
        <>
          <Typography variant="h5" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 700, color: '#8B0000', mb: 3 }}>
            我的书签
          </Typography>
          <div className="grid gap-3 md:grid-cols-2 mb-10">
            {bookmarkWorks.map(b => (
              <Card key={b.workId}
                onClick={() => navigate(`/read/${b.workId}`)}
                sx={{ border: '1px solid #E8DDD0', borderRadius: 2, cursor: 'pointer', '&:hover': { borderColor: '#C41E3A' } }}>
                <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 rounded flex-shrink-0 flex items-center justify-center"
                      style={{ background: b.work?.cover || 'linear-gradient(135deg, #8B0000, #C41E3A)' }}>
                      <span className="font-serif text-white font-bold text-base">
                        {b.work?.title[0]}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <Typography variant="subtitle2" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 700 }}>
                          {b.work?.title}
                        </Typography>
                        <IconButton size="small"
                          onClick={(e) => { e.stopPropagation(); removeBookmark(b.workId) }}
                          sx={{ color: '#999', ml: 1 }}>
                          <DeleteIcon sx={{ fontSize: 16 }} />
                        </IconButton>
                      </div>
                      <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.5, display: 'block', mb: 1 }}>
                        {b.work?.author} · {b.work?.year}
                        {b.annCount > 0 && ` · ${b.annCount} 条批注`}
                        {b.noteCount > 0 && ` · ${b.noteCount} 条笔记`}
                      </Typography>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <LinearProgress variant="determinate" value={b.progressPct}
                          sx={{ flex: 1, height: 4, borderRadius: 2, bgcolor: '#E8DDD0', '& .MuiLinearProgress-bar': { bgcolor: '#C41E3A' } }} />
                        <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.4, fontSize: 10, whiteSpace: 'nowrap' }}>
                          {b.progressPct}%
                        </Typography>
                      </Box>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      {/* Recent notes */}
      {notes.length > 0 && (
        <>
          <Typography variant="h5" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 700, color: '#8B0000', mb: 3 }}>
            最近笔记
          </Typography>
          <div className="grid gap-3 md:grid-cols-2 mb-10">
            {notes.slice(0, 6).map(n => {
              const w = getWork(n.workId)
              return (
                <Card key={n.id} sx={{ border: '1px solid #E8DDD0', borderRadius: 2, cursor: 'pointer', '&:hover': { borderColor: '#C41E3A' } }}
                  onClick={() => navigate(`/read/${n.workId}`)}>
                  <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <Typography variant="caption" sx={{ color: '#C41E3A', fontFamily: '"Noto Serif SC", serif', fontWeight: 600 }}>
                          {w?.title}
                        </Typography>
                        <Typography variant="body2" sx={{ mt: 0.5, fontFamily: '"Noto Sans SC", sans-serif', color: '#2C1810', lineHeight: 1.7, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                          {n.content}
                        </Typography>
                        <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.3, mt: 0.5, display: 'block' }}>
                          {new Date(n.createdAt).toLocaleString('zh-CN')}
                        </Typography>
                      </div>
                      <IconButton size="small"
                        onClick={(e) => { e.stopPropagation(); removeNote(n.id) }}
                        sx={{ color: '#999', ml: 1, '&:hover': { color: '#C41E3A' } }}>
                        <DeleteIcon sx={{ fontSize: 14 }} />
                      </IconButton>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </>
      )}

      {/* Reading History */}
      {recentHistory.length > 0 && (
        <>
          <Typography variant="h5" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 700, color: '#8B0000', mb: 3 }}>
            阅读历史
          </Typography>
          <div className="space-y-1.5">
            {recentHistory.map((h, i) => (
              <div key={i}
                className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-marx-paper transition-colors border border-transparent hover:border-marx-dim/30"
                onClick={() => navigate(`/read/${h.workId}`)}>
                <span className="font-serif text-xs text-marx-ink/30 w-20 flex-shrink-0">
                  {new Date(h.readAt).toLocaleDateString('zh-CN')}
                </span>
                <span className="font-serif text-sm text-marx-ink truncate flex-1">
                  {h.work?.title}
                </span>
                <span className="font-serif text-xs text-marx-ink/30 flex-shrink-0">
                  {h.work?.author}
                </span>
                {h.noteCount > 0 && (
                  <Chip label={`${h.noteCount} 笔记`} size="small"
                    sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 10, height: 18, bgcolor: '#F5F0E8', color: '#8B0000' }} />
                )}
                <IconButton size="small" onClick={(e) => { e.stopPropagation(); removeHistoryEntry(h._idx) }}
                  sx={{ color: '#999', ml: 0.5, '&:hover': { color: '#C41E3A' } }}>
                  <DeleteIcon sx={{ fontSize: 14 }} />
                </IconButton>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
