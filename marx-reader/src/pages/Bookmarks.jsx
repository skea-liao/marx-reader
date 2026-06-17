import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Typography, Button, Card, CardContent, IconButton } from '@mui/material'
import DeleteIcon from '@mui/icons-material/Delete'
import { useApp } from '../store/AppContext'

export default function Bookmarks() {
  const { bookmarks, removeBookmark, notes, readingHistory, works, getWork } = useApp()
  const navigate = useNavigate()

  const bookmarkWorks = bookmarks.map(b => {
    const w = getWork(b.workId)
    return { ...b, work: w }
  }).filter(b => b.work)

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <Typography variant="h3" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 900, color: '#8B0000', textAlign: 'center', mb: 8 }}>
        我的书签
      </Typography>

      {bookmarkWorks.length === 0 ? (
        <div className="text-center py-16">
          <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5, mb: 4 }}>
            暂无书签，去书库挑选经典著作吧
          </Typography>
          <Button component={Link} to="/library" variant="contained"
            sx={{ bgcolor: '#C41E3A', fontFamily: '"Noto Serif SC", serif', '&:hover': { bgcolor: '#8B0000' } }}>
            前往书库
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {bookmarkWorks.map(b => (
            <Card key={b.workId} sx={{
              border: '1px solid #E8DDD0', borderRadius: 2, cursor: 'pointer',
              '&:hover': { borderColor: '#C41E3A' }
            }} onClick={() => navigate(`/read/${b.workId}`)}>
              <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2, p: '12px 16px !important' }}>
                <div className="w-10 h-10 rounded flex-shrink-0 flex items-center justify-center"
                  style={{ background: b.work?.cover }}>
                  <span className="font-serif text-white font-bold text-sm">
                    {b.work?.title[0]}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <Typography variant="subtitle1" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 700 }}>
                    {b.work?.title}
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.5, fontFamily: '"Noto Serif SC", serif' }}>
                    {b.work?.author} · {b.work?.year}
                  </Typography>
                </div>
                <IconButton onClick={(e) => { e.stopPropagation(); removeBookmark(b.workId) }}
                  size="small" sx={{ color: '#8B0000', flexShrink: 0 }}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Notes section */}
      {notes.length > 0 && (
        <div className="mt-12">
          <Typography variant="h4" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 700, color: '#8B0000', mb: 4 }}>
            我的笔记 ({notes.length})
          </Typography>
          <div className="space-y-3">
            {notes.map(n => {
              const w = getWork(n.workId)
              return (
                <Card key={n.id} sx={{ border: '1px solid #E8DDD0', borderRadius: 2 }}
                  onClick={() => navigate(`/read/${n.workId}`)}>
                  <CardContent>
                    <Typography variant="caption" sx={{ color: '#C41E3A', fontFamily: '"Noto Serif SC", serif' }}>
                      {w?.title} · {w?.author}
                    </Typography>
                    <Typography variant="body2" sx={{ mt: 1, fontFamily: '"Noto Sans SC", sans-serif', color: '#2C1810' }}>
                      {n.content}
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.4 }}>
                      {new Date(n.createdAt).toLocaleDateString('zh-CN')}
                    </Typography>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </div>
      )}

      {/* Reading History */}
      {readingHistory.length > 0 && (
        <div className="mt-12">
          <Typography variant="h4" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 700, color: '#8B0000', mb: 4 }}>
            阅读历史
          </Typography>
          <div className="space-y-2">
            {readingHistory.slice(0, 10).map((h, i) => {
              const w = getWork(h.workId)
              if (!w) return null
              return (
                <div key={i} className="flex items-center gap-3 p-2 rounded cursor-pointer hover:bg-marx-paper"
                  onClick={() => navigate(`/read/${h.workId}`)}>
                  <span className="font-serif text-xs text-marx-ink/40 w-24 flex-shrink-0">
                    {new Date(h.readAt).toLocaleDateString('zh-CN')}
                  </span>
                  <span className="font-serif text-sm text-marx-ink truncate">
                    {w.title} · {w.author}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
