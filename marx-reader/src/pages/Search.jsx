import React, { useState, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Typography, Chip, Box } from '@mui/material'
import { useApp } from '../store/AppContext'
import BookCard from '../components/BookCard'

export default function Search() {
  const { works } = useApp()
  const [searchParams] = useSearchParams()
  const initialQ = searchParams.get('q') || ''
  const [query, setQuery] = useState(initialQ)
  const [inputVal, setInputVal] = useState(initialQ)

  const handleSearch = (e) => {
    e?.preventDefault()
    setQuery(inputVal.trim())
  }

  const results = useMemo(() => {
    const q = query.toLowerCase()
    if (!q) return []
    return works.filter(w => {
      const fullText = `${w.title} ${w.author} ${w.description} ${w.chapters.map(c => c.title + ' ' + c.content).join(' ')}`
      return fullText.toLowerCase().includes(q)
    })
  }, [query])

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <Typography variant="h3" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 900, color: '#8B0000', textAlign: 'center', mb: 4 }}>
        全文搜索
      </Typography>

      <Box component="form" onSubmit={handleSearch} sx={{ maxWidth: 600, mx: 'auto', mb: 6 }}>
        <div className="flex gap-2">
          <input type="text" value={inputVal} onChange={(e) => setInputVal(e.target.value)}
            placeholder="输入关键词搜索著作内容..."
            className="flex-1 px-4 py-3 border-2 border-marx-dim rounded-lg font-serif text-marx-ink outline-none focus:border-marx-red transition-colors"
            style={{ fontFamily: '"Noto Serif SC", serif' }} />
          <button type="submit"
            className="px-6 py-3 bg-marx-red text-white font-serif rounded-lg hover:bg-marx-darkred transition-colors cursor-pointer border-none">
            搜索
          </button>
        </div>
      </Box>

      {query && (
        <Typography variant="body1" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.6, mb: 4, textAlign: 'center' }}>
          搜索 "{query}" 共找到 {results.length} 部相关著作
        </Typography>
      )}

      {!query && (
        <div className="text-center py-16">
          <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.4 }}>
            输入关键词，搜索马恩列毛经典著作
          </Typography>
        </div>
      )}

      {query && results.length === 0 && (
        <div className="text-center py-16">
          <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5 }}>
            未找到相关著作，试试其他关键词
          </Typography>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {results.map(w => (
          <BookCard key={w.id} work={w} />
        ))}
      </div>
    </div>
  )
}
