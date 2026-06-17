import React, { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Typography, Chip, Box, Tabs, Tab, Card, CardContent } from '@mui/material'
import LinkIcon from '@mui/icons-material/Link'
import CommentIcon from '@mui/icons-material/Comment'
import { useApp } from '../store/AppContext'
import AnnotationDetail from '../components/AnnotationDetail'

export default function Annotations() {
  const { annotations, works, getWork } = useApp()
  const navigate = useNavigate()
  const [tab, setTab] = useState(0)
  const [selTag, setSelTag] = useState(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailAnn, setDetailAnn] = useState(null)

  const allTags = useMemo(() => {
    const tagSet = new Set()
    annotations.forEach(a => (a.tags || []).forEach(t => tagSet.add(t)))
    return Array.from(tagSet).sort()
  }, [annotations])

  const byWork = useMemo(() => {
    const map = {}
    annotations.forEach(a => {
      const key = a.workId
      if (!map[key]) map[key] = []
      map[key].push(a)
    })
    return Object.entries(map).sort(([, a], [, b]) => b.length - a.length)
  }, [annotations])

  const filteredTags = selTag
    ? annotations.filter(a => (a.tags || []).includes(selTag))
    : annotations

  const linkedPairs = useMemo(() => {
    const pairs = []
    const seen = new Set()
    annotations.forEach(a => {
      (a.linkedAnnotationIds || []).forEach(lid => {
        const key = [a.id, lid].sort().join('-')
        if (!seen.has(key)) {
          seen.add(key)
          const target = annotations.find(aa => aa.id === lid)
          if (target) pairs.push({ a, b: target })
        }
      })
    })
    return pairs
  }, [annotations])

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <Typography variant="h3" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 900, color: '#8B0000', textAlign: 'center', mb: 2 }}>
        我的批注
      </Typography>
      <Typography variant="body1" sx={{ textAlign: 'center', color: '#2C1810', opacity: 0.6, mb: 6, fontFamily: '"Noto Serif SC", serif' }}>
        共 {annotations.length} 条批注，{allTags.length} 个标签，{linkedPairs.length} 个关联
      </Typography>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} centered
        sx={{ mb: 4, '& .MuiTab-root': { fontFamily: '"Noto Serif SC", serif' }, '& .Mui-selected': { color: '#C41E3A' }, '& .MuiTabs-indicator': { bgcolor: '#C41E3A' } }}>
        <Tab label="按著作" />
        <Tab label="按标签" />
        <Tab label="关联网络" />
      </Tabs>

      {tab === 0 && (
        <div>
          {byWork.map(([workId, anns]) => {
            const w = getWork(workId)
            return (
              <Box key={workId} sx={{ mb: 4 }}>
                <Typography variant="h6"
                  onClick={() => navigate(`/read/${workId}`)}
                  sx={{
                    fontFamily: '"Noto Serif SC", serif', fontWeight: 700, color: '#8B0000', mb: 2, cursor: 'pointer',
                    '&:hover': { color: '#C41E3A' }
                  }}>
                  {w?.title || '未知著作'} · {w?.author}
                  <Chip label={anns.length} size="small"
                    sx={{ ml: 1, bgcolor: '#C41E3A', color: 'white', fontFamily: '"Noto Serif SC", serif', height: 20, fontSize: 11 }} />
                </Typography>
                <div className="space-y-2">
                  {anns.map(ann => (
                    <div key={ann.id} onClick={() => { setDetailAnn(ann); setDetailOpen(true) }}
                      className="p-3 bg-marx-paper rounded-lg cursor-pointer border border-marx-dim hover:border-marx-red transition-colors">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="font-serif text-sm text-marx-darkred italic mb-1">
                            "{ann.selectedText?.slice(0, 60)}{ann.selectedText?.length > 60 ? '...' : ''}"
                          </p>
                          <p className="font-sans text-sm text-marx-ink opacity-80 line-clamp-2">
                            {ann.comment || '(无批注内容)'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {ann.replies?.length > 0 && (
                            <span className="flex items-center gap-0.5 text-xs text-marx-red">
                              <CommentIcon sx={{ fontSize: 12 }} />
                              {ann.replies.length}
                            </span>
                          )}
                          {(ann.linkedAnnotationIds?.length > 0 || ann.linkedWorkIds?.length > 0) && (
                            <span className="flex items-center gap-0.5 text-xs text-marx-gold">
                              <LinkIcon sx={{ fontSize: 12 }} />
                              {ann.linkedAnnotationIds?.length + ann.linkedWorkIds?.length}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-1 mt-1 flex-wrap">
                        {ann.tags?.map(tag => (
                          <Chip key={tag} label={tag} size="small"
                            sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 10, height: 18, bgcolor: '#F5F0E8', color: '#8B0000' }} />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </Box>
            )
          })}
          {byWork.length === 0 && (
            <div className="text-center py-16">
              <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5 }}>
                还没有批注，选中文章内容即可创建
              </Typography>
            </div>
          )}
        </div>
      )}

      {tab === 1 && (
        <div>
          <Box sx={{ display: 'flex', gap: 1, mb: 4, flexWrap: 'wrap' }}>
            <Chip label="全部" onClick={() => setSelTag(null)}
              variant={!selTag ? 'filled' : 'outlined'}
              sx={{
                fontFamily: '"Noto Serif SC", serif',
                ...(!selTag ? { bgcolor: '#C41E3A', color: 'white' } : { borderColor: '#E8DDD0' })
              }} />
            {allTags.map(tag => (
              <Chip key={tag} label={`${tag} (${annotations.filter(a => (a.tags || []).includes(tag)).length})`}
                onClick={() => setSelTag(tag)}
                variant={selTag === tag ? 'filled' : 'outlined'}
                sx={{
                  fontFamily: '"Noto Serif SC", serif',
                  ...(selTag === tag ? { bgcolor: '#C41E3A', color: 'white' } : { borderColor: '#E8DDD0' })
                }} />
            ))}
          </Box>

          {selTag && (
            <Typography variant="subtitle1" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: 3 }}>
              标签 "{selTag}" 的批注 ({filteredTags.length})
            </Typography>
          )}

          <div className="space-y-3">
            {filteredTags.map(ann => {
              const w = getWork(ann.workId)
              return (
                <div key={ann.id} onClick={() => { setDetailAnn(ann); setDetailOpen(true) }}
                  className="p-4 bg-marx-paper rounded-lg cursor-pointer border border-marx-dim hover:border-marx-red transition-colors">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="font-serif text-sm text-marx-darkred font-bold">{w?.title}</span>
                    <span className="text-xs text-marx-ink/40">{ann.authorName} · {new Date(ann.createdAt).toLocaleDateString('zh-CN')}</span>
                  </div>
                  <p className="font-serif text-sm text-marx-darkred italic mb-2">
                    "{ann.selectedText?.slice(0, 80)}{ann.selectedText?.length > 80 ? '...' : ''}"
                  </p>
                  <p className="font-sans text-sm text-marx-ink line-clamp-3">{ann.comment || '(无批注内容)'}</p>
                  <div className="flex gap-1 mt-2 flex-wrap">
                    {ann.tags?.map(tag => (
                      <Chip key={tag} label={tag} size="small"
                        sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 10, height: 18, bgcolor: '#F5F0E8', color: '#8B0000' }} />
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {tab === 2 && (
        <div>
          <Typography variant="subtitle1" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: 4 }}>
            批注关联网络 ({linkedPairs.length} 条关联)
          </Typography>
          {linkedPairs.length === 0 ? (
            <div className="text-center py-16">
              <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5 }}>
                还没有批注关联，在批注详情中点击「关联管理」建立关联
              </Typography>
            </div>
          ) : (
            <div className="space-y-3">
              {linkedPairs.map((pair, i) => (
                <Card key={i} sx={{ border: '1px solid #E8DDD0', borderRadius: 2 }}>
                  <CardContent>
                    <div className="flex items-center gap-3">
                      <div className="flex-1 cursor-pointer" onClick={() => { setDetailAnn(pair.a); setDetailOpen(true) }}>
                        <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000' }}>
                          {pair.a.authorName} · {getWork(pair.a.workId)?.title}
                        </Typography>
                        <Typography variant="body2" sx={{ fontFamily: '"Noto Serif SC", serif', fontStyle: 'italic' }}>
                          "{pair.a.selectedText?.slice(0, 40)}{(pair.a.selectedText?.length || 0) > 40 ? '...' : ''}"
                        </Typography>
                      </div>
                      <LinkIcon sx={{ color: '#D4A843', transform: 'rotate(90deg)' }} />
                      <div className="flex-1 cursor-pointer" onClick={() => { setDetailAnn(pair.b); setDetailOpen(true) }}>
                        <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000' }}>
                          {pair.b.authorName} · {getWork(pair.b.workId)?.title}
                        </Typography>
                        <Typography variant="body2" sx={{ fontFamily: '"Noto Serif SC", serif', fontStyle: 'italic' }}>
                          "{pair.b.selectedText?.slice(0, 40)}{(pair.b.selectedText?.length || 0) > 40 ? '...' : ''}"
                        </Typography>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      <AnnotationDetail
        annotation={detailAnn}
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
      />
    </div>
  )
}
