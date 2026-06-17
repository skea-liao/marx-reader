import React, { useState, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Typography, Tabs, Tab, Chip, Box } from '@mui/material'
import { useApp } from '../store/AppContext'
import BookCard from '../components/BookCard'

const categories = ["全部", "哲学", "政治", "军事", "经济", "文艺"]
const authorList = ["全部", "马克思", "恩格斯", "列宁", "毛泽东"]

export default function Library() {
  const { works } = useApp()
  const [searchParams] = useSearchParams()
  const initialCat = searchParams.get('category') || '全部'
  const [category, setCategory] = useState(initialCat)
  const [author, setAuthor] = useState('全部')
  const [sortBy, setSortBy] = useState('year')

  const filtered = useMemo(() => {
    let result = [...works]
    if (category !== '全部') result = result.filter(w => w.category === category)
    if (author !== '全部') result = result.filter(w => w.author === author)
    if (sortBy === 'year') result.sort((a, b) => a.year - b.year)
    if (sortBy === 'title') result.sort((a, b) => a.title.localeCompare(b.title, 'zh'))
    return result
  }, [category, author, sortBy])

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <Typography variant="h3" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 900, color: '#8B0000', textAlign: 'center', mb: 2 }}>
        经典书库
      </Typography>
      <Typography variant="body1" sx={{ textAlign: 'center', color: '#2C1810', opacity: 0.6, mb: 6, fontFamily: '"Noto Serif SC", serif' }}>
        共收录 {works.length} 部马恩列毛经典著作
      </Typography>

      <Box sx={{ mb: 3 }}>
        <Tabs value={category} onChange={(_, v) => setCategory(v)} variant="scrollable" scrollButtons="auto"
          sx={{ '& .MuiTab-root': { fontFamily: '"Noto Serif SC", serif', color: '#2C1810' }, '& .Mui-selected': { color: '#C41E3A' }, '& .MuiTabs-indicator': { bgcolor: '#C41E3A' } }}>
          {categories.map(c => (
            <Tab key={c} label={c} value={c} />
          ))}
        </Tabs>
      </Box>

      <div className="flex flex-wrap items-center gap-2 mb-6">
        <span className="text-sm font-serif text-marx-ink/60">作者：</span>
        {authorList.map(a => (
          <Chip key={a} label={a} onClick={() => setAuthor(a)}
            variant={author === a ? 'filled' : 'outlined'}
            sx={{
              fontFamily: '"Noto Serif SC", serif',
              ...(author === a ? { bgcolor: '#C41E3A', color: 'white' } : { borderColor: '#E8DDD0', color: '#2C1810' }),
              '&:hover': { bgcolor: author === a ? '#8B0000' : '#F5F0E8' }
            }} />
        ))}
        <span className="ml-4 text-sm font-serif text-marx-ink/60">排序：</span>
        {[
          { key: 'year', label: '按年代' },
          { key: 'title', label: '按标题' },
        ].map(s => (
          <Chip key={s.key} label={s.label} onClick={() => setSortBy(s.key)}
            variant={sortBy === s.key ? 'filled' : 'outlined'}
            sx={{
              fontFamily: '"Noto Serif SC", serif',
              ...(sortBy === s.key ? { bgcolor: '#2C1810', color: '#D4A843' } : { borderColor: '#E8DDD0', color: '#2C1810' }),
              '&:hover': { bgcolor: sortBy === s.key ? '#2C1810' : '#F5F0E8' }
            }} />
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {filtered.map(w => (
          <BookCard key={w.id} work={w} />
        ))}
      </div>
      {filtered.length === 0 && (
        <div className="text-center py-16">
          <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5 }}>
            暂无匹配著作
          </Typography>
        </div>
      )}
    </div>
  )
}
