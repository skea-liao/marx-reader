import React from 'react'
import { useNavigate } from 'react-router-dom'
import { Paper, InputBase, IconButton, List, ListItemButton, Typography } from '@mui/material'
import SearchIcon from '@mui/icons-material/Search'
import { useApp } from '../store/AppContext'

export default function SearchBar({ placeholder = '搜索马克思主义经典著作...', fullWidth = false }) {
  const { works } = useApp()
  const navigate = useNavigate()
  const [query, setQuery] = React.useState('')
  const [results, setResults] = React.useState([])
  const [show, setShow] = React.useState(false)

  const handleSearch = (q) => {
    setQuery(q)
    if (q.trim().length < 1) {
      setResults(works.slice(0, 8))
      return
    }
    const filtered = works.filter(w => {
      const txt = `${w.title} ${w.author} ${w.description} ${w.chapters.map(c => c.title + ' ' + c.content).join(' ')}`
      return txt.includes(q)
    }).slice(0, 8)
    setResults(filtered)
  }

  const handleFocus = () => {
    if (results.length > 0) setShow(true)
  }

  const handleSubmit = (e) => {
    e?.preventDefault()
    if (query.trim()) {
      navigate(`/search?q=${encodeURIComponent(query.trim())}`)
      setShow(false)
    }
  }

  return (
    <div className={`relative ${fullWidth ? 'w-full' : ''}`}>
      <Paper component="form" onSubmit={handleSubmit}
        sx={{ display: 'flex', alignItems: 'center', border: '2px solid #E8DDD0', boxShadow: 'none', '&:focus-within': { borderColor: '#C41E3A' } }}>
          <InputBase value={query} onChange={(e) => handleSearch(e.target.value)}
            onFocus={() => { handleSearch(query); setShow(true) }}
            onBlur={() => setTimeout(() => setShow(false), 200)}
            placeholder={placeholder}
          sx={{ ml: 2, flex: 1, fontFamily: '"Noto Serif SC", serif' }} />
        <IconButton type="submit" sx={{ p: 1.5, color: '#C41E3A' }}>
          <SearchIcon />
        </IconButton>
      </Paper>
      {show && results.length > 0 && (
        <Paper sx={{ position: 'absolute', zIndex: 50, width: '100%', mt: 0.5, maxHeight: 320, overflow: 'auto' }}>
          <List dense>
            {results.map(w => (
              <ListItemButton key={w.id} onClick={() => { navigate(`/read/${w.id}`); setShow(false); setQuery('') }}>
                <div>
                  <Typography variant="body2" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 600 }}>
                    {w.title}
                    <span className="text-xs text-marx-ink/40 ml-2">{w.author} {w.coAuthor ? '& ' + w.coAuthor : ''} · {w.year}</span>
                  </Typography>
                </div>
              </ListItemButton>
            ))}
          </List>
        </Paper>
      )}
    </div>
  )
}
