import React, { useState, useMemo } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { Typography, Box, Tabs, Tab, Chip } from '@mui/material'
import { useApp } from '../store/AppContext'
import BookCard from '../components/BookCard'

export default function Search() {
  const { works, annotations, notes, getWork } = useApp()
  const [searchParams] = useSearchParams()
  const initialQ = searchParams.get('q') || ''
  const [query, setQuery] = useState(initialQ)
  const [inputVal, setInputVal] = useState(initialQ)
  const [tab, setTab] = useState(0)

  const handleSearch = (e) => {
    e?.preventDefault()
    setQuery(inputVal.trim())
  }

  const q = query.toLowerCase()

  const workResults = useMemo(() => {
    if (!q) return []
    return works.filter(w => {
      const fullText = `${w.title} ${w.author} ${w.description} ${w.chapters.map(c => c.title + ' ' + c.content).join(' ')}`
      return fullText.toLowerCase().includes(q)
    })
  }, [q, works])

  const annotationResults = useMemo(() => {
    if (!q) return []
    return annotations.filter(a =>
      (a.selectedText || '').toLowerCase().includes(q) ||
      (a.comment || '').toLowerCase().includes(q) ||
      (a.tags || []).some(t => t.toLowerCase().includes(q))
    )
  }, [q, annotations])

  const noteResults = useMemo(() => {
    if (!q) return []
    return notes.filter(n =>
      (n.content || '').toLowerCase().includes(q)
    )
  }, [q, notes])

  const hasWork = workResults.length > 0
  const hasAnn = annotationResults.length > 0
  const hasNote = noteResults.length > 0
  const empty = !hasWork && !hasAnn && !hasNote

  const tabs = [
    { label: `著作 (${workResults.length})`, show: hasWork || tab === 0 },
    { label: `批注 (${annotationResults.length})`, show: hasAnn || tab === 1 },
    { label: `笔记 (${noteResults.length})`, show: hasNote || tab === 2 },
  ]

  return (
    <div className="max-w-6xl mx-auto px-4 lg:max-w-[80rem] lg:px-12 py-8">
      <Typography variant="h3" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 900, color: '#8B0000', textAlign: 'center', mb: 4 }}>
        全文搜索
      </Typography>

      <Box component="form" onSubmit={handleSearch} sx={{ maxWidth: 600, mx: 'auto', mb: 6 }}>
        <div className="flex gap-2">
          <input type="text" value={inputVal} onChange={(e) => setInputVal(e.target.value)}
            placeholder="输入关键词搜索著作、批注、笔记..."
            className="flex-1 px-4 py-3 border-2 border-marx-dim rounded-lg font-serif text-marx-ink outline-none focus:border-marx-red transition-colors"
            style={{ fontFamily: '"Noto Serif SC", serif' }} />
          <button type="submit"
            className="px-6 py-3 bg-marx-red text-white font-serif rounded-lg hover:bg-marx-darkred transition-colors cursor-pointer border-none">
            搜索
          </button>
        </div>
      </Box>

      {!query && (
        <div className="text-center py-16">
          <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.4 }}>
            输入关键词，搜索马恩列毛经典著作及批注笔记
          </Typography>
        </div>
      )}

      {query && (
        <>
          <Typography variant="body1" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.6, mb: 3, textAlign: 'center' }}>
            搜索 "{query}" —— 著作 {workResults.length} · 批注 {annotationResults.length} · 笔记 {noteResults.length}
          </Typography>

          {empty ? (
            <div className="text-center py-16">
              <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5 }}>
                未找到相关内容，试试其他关键词
              </Typography>
            </div>
          ) : (
            <>
              <Tabs value={tab} onChange={(_, v) => setTab(v)} centered
                sx={{ mb: 4, '& .MuiTab-root': { fontFamily: '"Noto Serif SC", serif' }, '& .Mui-selected': { color: '#C41E3A' }, '& .MuiTabs-indicator': { bgcolor: '#C41E3A' } }}>
                {tabs.filter(t => t.show).map((t, i) => (
                  <Tab key={i} label={t.label} />
                ))}
              </Tabs>

              {(tab === 0 || (!hasAnn && !hasNote)) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {workResults.map(w => (
                    <BookCard key={w.id} work={w} />
                  ))}
                </div>
              )}

              {tab === 1 && (
                <div className="space-y-3">
                  {annotationResults.map(ann => {
                    const w = getWork(ann.workId)
                    return (
                      <div key={ann.id}
                        className="p-4 bg-marx-paper rounded-lg border border-marx-dim hover:border-marx-red transition-colors">
                        <div className="flex items-center gap-2 mb-2">
                          <Link to={`/read/${ann.workId}?annotation=${ann.id}`}
                            className="font-serif text-sm text-marx-darkred hover:text-marx-red no-underline font-bold">
                            {w?.title || '未知著作'}
                          </Link>
                          <span className="text-xs text-marx-ink/50">
                            {ann.authorName} · {new Date(ann.createdAt).toLocaleDateString('zh-CN')}
                          </span>
                        </div>
                        <p className="font-serif text-sm text-marx-darkred italic mb-1">
                          "{ann.selectedText?.slice(0, 100)}{ann.selectedText?.length > 100 ? '...' : ''}"
                        </p>
                        {ann.comment && (
                          <p className="font-sans text-sm text-marx-ink line-clamp-2">{ann.comment}</p>
                        )}
                        <div className="flex gap-1 mt-1 flex-wrap">
                          {ann.tags?.map(tag => (
                            <Chip key={tag} label={tag} size="small"
                              sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 10, height: 18, bgcolor: '#F5F0E8', color: '#8B0000' }} />
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {tab === 2 && (
                <div className="space-y-3">
                  {noteResults.map(note => {
                    const w = getWork(note.workId)
                    return (
                      <div key={note.id}
                        className="p-4 bg-marx-paper rounded-lg border border-marx-dim hover:border-marx-red transition-colors">
                        <div className="flex items-center gap-2 mb-2">
                          <Link to={`/read/${note.workId}`}
                            className="font-serif text-sm text-marx-darkred hover:text-marx-red no-underline font-bold">
                            {w?.title || '未知著作'}
                          </Link>
                          <span className="text-xs text-marx-ink/50">
                            {new Date(note.createdAt).toLocaleDateString('zh-CN')}
                          </span>
                        </div>
                        <p className="font-sans text-sm text-marx-ink line-clamp-4">{note.content}</p>
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
