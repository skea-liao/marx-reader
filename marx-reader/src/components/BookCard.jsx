import React, { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardContent, Typography, Chip, Box, Tooltip } from '@mui/material'
import { useApp } from '../store/AppContext'
import BookmarkIcon from '@mui/icons-material/Bookmark'
import BookmarkBorderIcon from '@mui/icons-material/BookmarkBorder'
import NotesIcon from '@mui/icons-material/Notes'
import EditNoteIcon from '@mui/icons-material/EditNote'
import BarChartIcon from '@mui/icons-material/BarChart'

export default function BookCard({ work }) {
  const { isBookmarked, addBookmark, removeBookmark, annotations, notes, readingProgress } = useApp()
  const bookmarked = isBookmarked(work.id)

  const annCount = useMemo(() =>
    annotations.filter(a => a.workId === work.id).length,
    [annotations, work.id]
  )

  const noteCount = useMemo(() =>
    notes.filter(n => n.workId === work.id).length,
    [notes, work.id]
  )

  const progress = readingProgress[work.id] || 0
  const totalChapters = (work.chapters || []).length
  const progressPct = totalChapters > 0 ? Math.round((progress / totalChapters) * 100) : 0

  const handleBookmark = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (bookmarked) {
      removeBookmark(work.id)
    } else {
      addBookmark(work.id, work.chapters[0]?.id || '', 0)
    }
  }

  const categoryColors = useMemo(() => {
    const defaultColors = {
      "哲学": "#8B0000",
      "政治": "#C41E3A",
      "军事": "#2C1810",
      "经济": "#D4A843",
      "文艺": "#C41E3A",
    }
    try {
      const saved = localStorage.getItem('marx_categories')
      if (saved) {
        const arr = JSON.parse(saved)
        if (Array.isArray(arr)) {
          const palette = ['#8B0000', '#C41E3A', '#2C1810', '#D4A843', '#C41E3A', '#1A5276', '#7D3C98', '#1E8449', '#B9770E', '#283747']
          const map = {}
          arr.forEach((c, i) => { map[c] = defaultColors[c] || palette[i % palette.length] })
          return map
        }
      }
    } catch (_) {}
    return defaultColors
  }, [])

  return (
    <Link to={`/read/${work.id}`} className="block no-underline">
      <Card sx={{
        height: '100%',
        borderRadius: 2,
        overflow: 'hidden',
        transition: 'all 0.3s',
        border: '1px solid #E8DDD0',
        '&:hover': {
          transform: 'translateY(-4px)',
          boxShadow: '0 12px 24px rgba(139,0,0,0.15)',
        }
      }}>
        <div style={{
          height: 120,
          background: work.cover,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
        }}>
          <Typography sx={{
            fontFamily: '"Noto Serif SC", serif',
            fontWeight: 900,
            fontSize: 20,
            color: 'rgba(255,255,255,0.9)',
            textAlign: 'center',
            px: 2,
            letterSpacing: 2,
          }}>
            {work.title}
          </Typography>
          <button onClick={handleBookmark} className="absolute top-2 right-2 bg-black/20 hover:bg-black/40 rounded-full p-1 border-none cursor-pointer transition-colors">
            {bookmarked
              ? <BookmarkIcon sx={{ color: '#D4A843', fontSize: 20 }} />
              : <BookmarkBorderIcon sx={{ color: 'rgba(255,255,255,0.7)', fontSize: 20 }} />
            }
          </button>
        </div>
        <CardContent sx={{ p: 2 }}>
          <Typography variant="subtitle2" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 700, mb: 0.5 }}>
            {work.title}
          </Typography>
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <Chip label={work.author} size="small"
              sx={{ bgcolor: '#2C1810', color: '#D4A843', fontFamily: '"Noto Serif SC", serif', fontSize: 11, height: 22 }} />
            {work.coAuthor && (
              <Chip label={work.coAuthor} size="small"
                sx={{ bgcolor: '#2C1810', color: '#D4A843', fontFamily: '"Noto Serif SC", serif', fontSize: 11, height: 22 }} />
            )}
            <span className="text-xs text-marx-ink/50">{work.year}</span>
          </div>
          <Chip label={work.category} size="small"
            sx={{
              bgcolor: categoryColors[work.category] || '#8B0000',
              color: 'white',
              fontFamily: '"Noto Serif SC", serif',
              fontSize: 11,
              height: 22,
            }} />

          {(annCount > 0 || noteCount > 0) && (
            <Box sx={{ display: 'flex', gap: 0.5, mt: 1.5, flexWrap: 'wrap' }}>
              {annCount > 0 && (
                <Tooltip title={`${annCount} 条批注`}>
                  <Chip icon={<NotesIcon sx={{ fontSize: 12 }} />}
                    label={annCount} size="small"
                    sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 10, height: 20, bgcolor: '#F5F0E8', color: '#C41E3A' }} />
                </Tooltip>
              )}
              {noteCount > 0 && (
                <Tooltip title={`${noteCount} 条笔记`}>
                  <Chip icon={<EditNoteIcon sx={{ fontSize: 12 }} />}
                    label={noteCount} size="small"
                    sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 10, height: 20, bgcolor: '#F5F0E8', color: '#8B0000' }} />
                </Tooltip>
              )}
              {progressPct > 0 && progressPct < 100 && (
                <Tooltip title={`阅读进度 ${progressPct}%`}>
                  <Chip icon={<BarChartIcon sx={{ fontSize: 12 }} />}
                    label={`${progressPct}%`} size="small"
                    sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 10, height: 20, bgcolor: '#F5F0E8', color: '#D4A843' }} />
                </Tooltip>
              )}
            </Box>
          )}

          <Typography variant="body2" sx={{
            mt: 1.5,
            fontFamily: '"Noto Sans SC", sans-serif',
            color: '#2C1810',
            opacity: 0.7,
            fontSize: 12,
            lineHeight: 1.6,
            display: '-webkit-box',
            WebkitLineClamp: 3,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}>
            {work.description}
          </Typography>
        </CardContent>
      </Card>
    </Link>
  )
}
