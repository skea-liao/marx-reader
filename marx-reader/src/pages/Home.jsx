import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Typography, Button, Card, CardContent } from '@mui/material'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import FormatQuoteIcon from '@mui/icons-material/FormatQuote'
import { useApp } from '../store/AppContext'
import quotes from '../data/quotes'
import authors from '../data/authors'
import SearchBar from '../components/SearchBar'
import BookCard from '../components/BookCard'

const categories = [
  { key: "哲学", label: "哲学", desc: "辩证唯物主义与历史唯物主义", icon: "📖" },
  { key: "政治", label: "政治", desc: "无产阶级革命与无产阶级专政", icon: "🏛" },
  { key: "军事", label: "军事", desc: "人民战争与军事辩证法", icon: "⚔" },
  { key: "经济", label: "经济", desc: "政治经济学批判", icon: "💰" },
  { key: "文艺", label: "文艺", desc: "马克思主义文艺理论", icon: "🎭" },
]

const authorList = ["马克思", "恩格斯", "列宁", "毛泽东"]

export default function Home() {
  const { works } = useApp()
  const [currentQuote, setCurrentQuote] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentQuote(q => (q + 1) % quotes.length)
    }, 5000)
    return () => clearInterval(timer)
  }, [])

  const featuredWorks = works.filter(w => ["gongchandangxuanyan", "shijianlun", "lunchijiuzhan", "guojiayugeming"].includes(w.id))
  const recentWorks = works.slice(0, 6)

  return (
    <div>
      {/* Hero Section */}
      <div className="relative overflow-hidden" style={{
        background: 'linear-gradient(135deg, #2C1810 0%, #8B0000 40%, #C41E3A 100%)',
      }}>
        <div className="absolute inset-0 opacity-10" style={{
          backgroundImage: `repeating-linear-gradient(0deg, transparent, transparent 40px, rgba(255,255,255,0.03) 40px, rgba(255,255,255,0.03) 41px)`
        }} />
        <div className="max-w-6xl mx-auto px-4 py-16 md:py-24 relative">
          <div className="text-center mb-8">
            <Typography variant="h2" sx={{
              fontFamily: '"Noto Serif SC", serif',
              fontWeight: 900,
              color: '#D4A843',
              mb: 2,
              letterSpacing: 4,
              textShadow: '2px 2px 4px rgba(0,0,0,0.3)',
            }}>
              马克思主义经典读书馆
            </Typography>
            <Typography variant="h6" sx={{
              fontFamily: '"Noto Serif SC", serif',
              color: 'rgba(255,255,255,0.8)',
              mb: 4,
              letterSpacing: 2,
            }}>
              读原著 · 学原文 · 悟原理
            </Typography>
          </div>
          <div className="max-w-xl mx-auto mb-12">
            <SearchBar placeholder="搜索马恩列毛经典著作..." />
          </div>

          {/* Quote */}
          <div className="max-w-2xl mx-auto">
            <Card sx={{
              bgcolor: 'rgba(0,0,0,0.3)',
              backdropFilter: 'blur(10px)',
              border: '1px solid rgba(212,168,67,0.3)',
              borderRadius: 2,
            }}>
              <CardContent sx={{ p: 4, textAlign: 'center' }}>
                <FormatQuoteIcon sx={{ color: '#D4A843', fontSize: 40, mb: 1, transform: 'rotate(180deg)' }} />
                <Typography sx={{
                  fontFamily: '"Noto Serif SC", serif',
                  fontSize: 18,
                  color: '#F5F0E8',
                  lineHeight: 2,
                  mb: 2,
                  fontStyle: 'italic',
                  minHeight: 60,
                  transition: 'opacity 0.5s',
                }}>
                  {quotes[currentQuote].text}
                </Typography>
                <Typography sx={{
                  fontFamily: '"Noto Serif SC", serif',
                  color: '#D4A843',
                  fontSize: 14,
                }}>
                  —— {quotes[currentQuote].author}《{quotes[currentQuote].work}》
                </Typography>
                <div className="flex justify-center gap-2 mt-3">
                  {quotes.map((_, i) => (
                    <div key={i} className={`w-2 h-2 rounded-full transition-all ${i === currentQuote ? 'bg-marx-gold w-6' : 'bg-white/30'}`} />
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-12">
        {/* Author Section */}
        <Typography variant="h4" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 700, color: '#8B0000', mb: 4, textAlign: 'center' }}>
          伟大的革命导师
        </Typography>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-16">
          {authorList.map(a => {
            const info = authors[a]
            return (
              <Card key={a} sx={{ textAlign: 'center', border: '1px solid #E8DDD0', borderRadius: 2, transition: 'all 0.3s', '&:hover': { borderColor: '#C41E3A', transform: 'translateY(-2px)' } }}>
                <div style={{ height: 80, background: info.avatar, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Typography sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 900, fontSize: 28, color: 'rgba(255,255,255,0.9)' }}>
                    {a}
                  </Typography>
                </div>
                <CardContent sx={{ p: 2 }}>
                  <Typography variant="subtitle1" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 700, fontSize: 14 }}>
                    {a}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">{info.years}</Typography>
                  <Typography variant="body2" sx={{ mt: 1, fontSize: 11, color: '#2C1810', opacity: 0.7, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {info.bio}
                  </Typography>
                </CardContent>
              </Card>
            )
          })}
        </div>

        {/* Categories */}
        <Typography variant="h4" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 700, color: '#8B0000', mb: 4, textAlign: 'center' }}>
          分类浏览
        </Typography>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-16">
          {categories.map(cat => (
            <Link key={cat.key} to={`/library?category=${cat.key}`} className="no-underline">
              <Card sx={{
                textAlign: 'center', border: '1px solid #E8DDD0', borderRadius: 2,
                transition: 'all 0.3s', cursor: 'pointer',
                '&:hover': { borderColor: '#C41E3A', bgcolor: '#FDF8F0' }
              }}>
                <CardContent sx={{ p: 3 }}>
                  <div className="text-3xl mb-2">{cat.icon}</div>
                  <Typography variant="subtitle1" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 700, color: '#8B0000' }}>
                    {cat.label}
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.6 }}>
                    {cat.desc}
                  </Typography>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        {/* Featured Works */}
        <div className="flex items-center justify-between mb-6">
          <Typography variant="h4" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 700, color: '#8B0000' }}>
            必读经典
          </Typography>
          <Button component={Link} to="/library" endIcon={<ArrowForwardIcon />}
            sx={{ fontFamily: '"Noto Serif SC", serif', color: '#C41E3A' }}>
            全部著作
          </Button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mb-16">
          {featuredWorks.map(w => (
            <BookCard key={w.id} work={w} />
          ))}
        </div>

        {/* Recent */}
        <div className="flex items-center justify-between mb-6">
          <Typography variant="h4" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 700, color: '#8B0000' }}>
            著作目录
          </Typography>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {recentWorks.map(w => (
            <BookCard key={w.id} work={w} />
          ))}
        </div>
      </div>
    </div>
  )
}
