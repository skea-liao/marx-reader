import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Typography, Card, CardContent, Box, Chip, IconButton, useMediaQuery, useTheme } from '@mui/material'
import MenuBookIcon from '@mui/icons-material/MenuBook'
import EditNoteIcon from '@mui/icons-material/EditNote'
import BookmarkIcon from '@mui/icons-material/Bookmark'
import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartment'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import { useApp, ANNOTATION_TYPES } from '../store/AppContext'
import { format, startOfMonth, endOfMonth, getDay, getDaysInMonth, addMonths, subMonths, getDate } from 'date-fns'

function MiniBar({ label, value, max, color }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <div className="mb-2">
      <div className="flex justify-between text-xs mb-0.5">
        <span className="font-serif text-marx-ink/60">{label}</span>
        <span className="font-serif text-marx-ink/80">{value}</span>
      </div>
      <div className="w-full h-1.5 bg-marx-dim/20 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
    </div>
  )
}

function heatColor(count) {
  if (count === 0) return { bg: '#F5F0E8', text: '#999' }
  if (count <= 1) return { bg: '#FDE8E8', text: '#C41E3A' }
  if (count <= 3) return { bg: '#F5B7B7', text: '#8B0000' }
  if (count <= 6) return { bg: '#E57373', text: '#fff' }
  return { bg: '#C41E3A', text: '#fff' }
}

export default function Stats() {
  const { annotations, bookmarks, notes, readingHistory, works, getWork } = useApp()
  const navigate = useNavigate()
  const theme = useTheme()
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'))

  const [calYear, setCalYear] = useState(() => new Date().getFullYear())
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth())

  const goPrevMonth = () => {
    if (calMonth === 0) { setCalYear(y => y - 1); setCalMonth(11) }
    else { setCalMonth(m => m - 1) }
  }
  const goNextMonth = () => {
    if (calMonth === 11) { setCalYear(y => y + 1); setCalMonth(0) }
    else { setCalMonth(m => m + 1) }
  }

  const annotationCountByDay = useMemo(() => {
    const map = {}
    annotations.forEach(a => {
      const day = a.createdAt?.slice(0, 10)
      if (day) map[day] = (map[day] || 0) + 1
    })
    return map
  }, [annotations])

  const calendarWeeks = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1)
    const daysInMonth = getDaysInMonth(firstDay)
    const startDow = getDay(firstDay)
    const startCol = (startDow + 6) % 7

    const days = []
    // prev month fill
    for (let i = 0; i < startCol; i++) {
      days.push({ type: 'prev', day: null, key: `prev-${i}` })
    }
    // current month
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      days.push({ type: 'current', day: d, date: dateStr, count: annotationCountByDay[dateStr] || 0, key: dateStr })
    }
    // next month fill
    const remaining = 7 - (days.length % 7)
    if (remaining < 7) {
      for (let i = 1; i <= remaining; i++) {
        days.push({ type: 'next', day: i, key: `next-${i}` })
      }
    }
    // split into weeks
    const weeks = []
    for (let i = 0; i < days.length; i += 7) {
      weeks.push(days.slice(i, i + 7))
    }
    return weeks
  }, [calYear, calMonth, annotationCountByDay])

  const stats = useMemo(() => {
    const now = Date.now()

    // Works read
    const workIdsRead = new Set(readingHistory.map(h => h.workId))
    const worksRead = Array.from(workIdsRead).map(id => getWork(id)).filter(Boolean)

    // Annotation stats
    const totalAnnotations = annotations.length
    const totalReplies = annotations.reduce((s, a) => s + (a.replies?.length || 0), 0)
    const totalWords = annotations.reduce((s, a) => s + (a.comment?.length || 0), 0)

    // Type distribution
    const typeDist = {}
    Object.keys(ANNOTATION_TYPES).forEach(k => { typeDist[k] = { label: ANNOTATION_TYPES[k].label, count: 0, color: ANNOTATION_TYPES[k].border } })
    annotations.forEach(a => {
      if (typeDist[a.annType]) typeDist[a.annType].count++
      else typeDist.general.count++
    })
    const maxType = Math.max(...Object.values(typeDist).map(d => d.count), 1)

    // Tag distribution
    const tagDist = {}
    annotations.forEach(a => {
      (a.tags || []).forEach(t => {
        tagDist[t] = (tagDist[t] || 0) + 1
      })
    })
    const topTags = Object.entries(tagDist).sort((a, b) => b[1] - a[1]).slice(0, 10)
    const maxTag = topTags.length > 0 ? topTags[0][1] : 1

    // Streak - days with at least one annotation
    const annotatedDays = new Set()
    annotations.forEach(a => {
      if (a.createdAt) annotatedDays.add(a.createdAt.slice(0, 10))
    })
    let streak = 0
    for (let d = 0; d < 365; d++) {
      const day = format(new Date(now - d * 86400000), 'yyyy-MM-dd')
      if (annotatedDays.has(day)) streak++
      else break
    }

    return {
      worksRead: worksRead.length,
      totalBookmarks: bookmarks.length,
      totalNotes: notes.length,
      totalAnnotations,
      totalReplies,
      totalWords,
      typeDist,
      maxType,
      topTags,
      maxTag,
      streak,
    }
  }, [annotations, bookmarks, notes, readingHistory, works])

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-4 lg:max-w-none lg:px-12 py-4 sm:py-8">
      <Typography variant={isMobile ? 'h5' : 'h3'}
        sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 900, color: '#8B0000', textAlign: 'center', mb: isMobile ? 0.5 : 1 }}>
        阅读统计
      </Typography>
      {!isMobile && (
        <Typography variant="body1" sx={{ textAlign: 'center', color: '#2C1810', opacity: 0.5, mb: 6, fontFamily: '"Noto Serif SC", serif' }}>
          你的学习数据概览
        </Typography>
      )}

      {/* Summary cards */}
      {isMobile ? (
        <Box sx={{ border: '1px solid #E8DDD0', borderRadius: 2, mb: 3, py: 1 }}>
          <div className="flex justify-around items-center px-1">
          {[
            { icon: <MenuBookIcon sx={{ fontSize: 14 }} />, label: '已读', value: stats.worksRead, color: '#8B0000', to: '/bookmarks' },
            { icon: <EditNoteIcon sx={{ fontSize: 14 }} />, label: '批注', value: stats.totalAnnotations, color: '#C41E3A', to: '/annotations' },
            { icon: <BookmarkIcon sx={{ fontSize: 14 }} />, label: '书签', value: stats.totalBookmarks, color: '#D4A843', to: '/bookmarks' },
            { icon: <LocalFireDepartmentIcon sx={{ fontSize: 14 }} />, label: '连续', value: stats.streak, color: '#FF9800', to: '/annotations' },
          ].map((item, i) => (
            <div key={i} onClick={() => navigate(item.to)}
              className="flex flex-col items-center gap-0.5 cursor-pointer active:opacity-70">
              <Box sx={{ color: item.color, opacity: 0.6, lineHeight: 1 }}>{item.icon}</Box>
              <Typography sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 16, fontWeight: 900, color: item.color, lineHeight: 1 }}>
                {item.value}
              </Typography>
              <Typography sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 9, color: '#2C1810', opacity: 0.4, lineHeight: 1 }}>
                {item.label}
              </Typography>
            </div>
          ))}
          </div>
        </Box>
      ) : (
      <div className="grid grid-cols-4 gap-3 mb-8">
        {[
          { icon: <MenuBookIcon />, label: '已读著作', value: stats.worksRead, color: '#8B0000', to: '/bookmarks' },
          { icon: <EditNoteIcon />, label: '批注总数', value: stats.totalAnnotations, color: '#C41E3A', to: '/annotations' },
          { icon: <BookmarkIcon />, label: '书签', value: stats.totalBookmarks, color: '#D4A843', to: '/bookmarks' },
          { icon: <LocalFireDepartmentIcon />, label: '连续天数', value: stats.streak, color: '#FF9800', to: '/annotations' },
        ].map((item, i) => (
          <Card key={i} onClick={() => navigate(item.to)}
            sx={{
              border: '1px solid #E8DDD0', borderRadius: 2, cursor: 'pointer',
              transition: 'all 0.2s',
              '&:hover': { borderColor: item.color, boxShadow: `0 2px 12px ${item.color}20` },
            }}>
            <CardContent sx={{ textAlign: 'center', py: 2, px: 2, '&:last-child': { pb: 2 } }}>
              <Box sx={{ color: item.color, opacity: 0.7, mb: 0.5 }}>
                {React.cloneElement(item.icon, { sx: { fontSize: 24 } })}
              </Box>
              <Typography sx={{
                fontFamily: '"Noto Serif SC", serif',
                fontSize: 28,
                fontWeight: 900,
                color: item.color,
                lineHeight: 1.1,
              }}>
                {item.value}
              </Typography>
              <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5, fontSize: 12 }}>
                {item.label}
              </Typography>
            </CardContent>
          </Card>
        ))}
      </div>
      )}

      <div className="grid gap-3 sm:gap-4 md:grid-cols-2 mb-3 sm:mb-8">
        {/* Calendar heatmap */}
        <Card sx={{ border: '1px solid #E8DDD0', borderRadius: 2 }}>
          <CardContent sx={{ p: isMobile ? 1.5 : 2, '&:last-child': { pb: isMobile ? 1.5 : 2 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', mb: isMobile ? 1 : 2 }}>
              <IconButton size="small" onClick={goPrevMonth} sx={{ color: '#8B0000' }}>
                <ChevronLeftIcon fontSize="small" />
              </IconButton>
              <Typography variant="subtitle1" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', fontWeight: 600, fontSize: isMobile ? 14 : 16, mx: 1 }}>
                {calYear}年{calMonth + 1}月
              </Typography>
              <IconButton size="small" onClick={goNextMonth} sx={{ color: '#8B0000' }}>
                <ChevronRightIcon fontSize="small" />
              </IconButton>
            </Box>

            {/* Weekday header */}
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: isMobile ? 0.3 : 0.8, mb: isMobile ? 0.3 : 0.5 }}>
              {['一','二','三','四','五','六','日'].map(w => (
                <Typography key={w} variant="caption" align="center"
                  sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.35, fontSize: isMobile ? 9 : 11 }}>
                  {w}
                </Typography>
              ))}
            </Box>

            {/* Date grid */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 0.3 : 0.8 }}>
              {calendarWeeks.map((week, wi) => (
                <Box key={wi} sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: isMobile ? 0.3 : 0.8 }}>
                  {week.map(cell => {
                    if (cell.type !== 'current') {
                      return (
                        <Box key={cell.key} sx={{
                          aspectRatio: '1', borderRadius: 1.5, display: 'flex', flexDirection: 'column',
                          alignItems: 'center', justifyContent: 'center', opacity: 0.2,
                        }}>
                          <Typography sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: isMobile ? 11 : 16, color: '#999', lineHeight: 1 }}>
                            {cell.day}
                          </Typography>
                        </Box>
                      )
                    }
                    const { bg, text } = heatColor(cell.count)
                    const today = format(new Date(), 'yyyy-MM-dd') === cell.date
                    return (
                      <Box key={cell.key}
                        onClick={() => navigate(`/annotations?date=${cell.date}`)}
                        sx={{
                          aspectRatio: '1', borderRadius: 1.5, cursor: 'pointer',
                          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                          backgroundColor: bg,
                          border: today ? '2px solid #C41E3A' : '2px solid transparent',
                          transition: 'all 0.15s',
                          '&:hover': { opacity: 0.85, transform: 'scale(1.05)' },
                        }}>
                        <Typography sx={{
                          fontFamily: '"Noto Serif SC", serif',
                          fontSize: isMobile ? 11 : 16,
                          fontWeight: today ? 900 : 600,
                          color: text,
                          lineHeight: 1,
                        }}>
                          {cell.day}
                        </Typography>
                        {cell.count > 0 && (
                          <Typography sx={{
                            fontFamily: '"Noto Serif SC", serif',
                            fontSize: isMobile ? 8 : 10,
                            color: text,
                            opacity: 0.85,
                            lineHeight: 1,
                            mt: 0.2,
                          }}>
                            {cell.count}
                          </Typography>
                        )}
                      </Box>
                    )
                  })}
                </Box>
              ))}
            </Box>
          </CardContent>
        </Card>

        {/* Type distribution */}
        <Card sx={{ border: '1px solid #E8DDD0', borderRadius: 2 }}>
          <CardContent sx={{ p: isMobile ? 1.5 : 2, '&:last-child': { pb: isMobile ? 1.5 : 2 } }}>
            <Typography variant="subtitle1" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: isMobile ? 1 : 2, fontWeight: 600, fontSize: isMobile ? 14 : 16 }}>
              批注类型分布
            </Typography>
            {Object.values(stats.typeDist).map(t => (
              <MiniBar key={t.label} label={t.label} value={t.count} max={stats.maxType} color={t.color} />
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Top tags */}
      {stats.topTags.length > 0 && (
        <Card sx={{ border: '1px solid #E8DDD0', borderRadius: 2 }}>
          <CardContent sx={{ p: isMobile ? 1.5 : 2, '&:last-child': { pb: isMobile ? 1.5 : 2 } }}>
            <Typography variant="subtitle1" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: isMobile ? 1 : 2, fontWeight: 600, fontSize: isMobile ? 14 : 16 }}>
              热门标签
            </Typography>
            <div className="flex flex-wrap gap-1.5">
              {stats.topTags.map(([tag, count]) => (
                <Chip key={tag} label={`${tag} (${count})`} size={isMobile ? 'small' : 'medium'}
                  onClick={() => navigate(`/annotations?tag=${encodeURIComponent(tag)}&tab=1`)}
                  sx={{
                    fontFamily: '"Noto Serif SC", serif',
                    fontSize: isMobile ? 11 : 13,
                    cursor: 'pointer',
                    bgcolor: count > stats.maxTag * 0.5 ? '#C41E3A' : '#F5F0E8',
                    color: count > stats.maxTag * 0.5 ? 'white' : '#8B0000',
                    '&:hover': { opacity: 0.85 },
                  }} />
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
