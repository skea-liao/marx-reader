import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Typography, Card, CardContent, Box, IconButton, Chip, Tooltip } from '@mui/material'
import FormatQuoteIcon from '@mui/icons-material/FormatQuote'
import StarIcon from '@mui/icons-material/Star'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import CommentIcon from '@mui/icons-material/Comment'
import LinkIcon from '@mui/icons-material/Link'
import { useApp } from '../store/AppContext'
import quotes from '../data/quotes'
import authors from '../data/authors'
import SearchBar from '../components/SearchBar'

const authorList = ["马克思", "恩格斯", "列宁", "毛泽东"]

const authorAvatars = {
  "马克思": "/avatars/marx.jpg",
  "恩格斯": "/avatars/engels.jpg",
  "列宁": "/avatars/lenin.jpg",
  "毛泽东": "/avatars/mao.jpg",
}

function getQuoteFor(author) {
  const exact = quotes.filter(q => q.author === author)
  const partial = quotes.filter(q => q.author !== author && q.author.includes(author))
  const qs = [...exact, ...partial]
  return qs.length > 0 ? qs[0] : null
}

export default function Home() {
  const { annotations, toggleFeaturedAnnotation, getWork } = useApp()
  const navigate = useNavigate()
  const [currentQuote, setCurrentQuote] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentQuote(q => (q + 1) % quotes.length)
    }, 5000)
    return () => clearInterval(timer)
  }, [])

  const featuredAnnotations = annotations.filter(a => a.featured).slice(0, 6)

  return (
    <div>
      {/* Hero Section */}
      <div className="relative overflow-hidden" style={{
        background: 'linear-gradient(135deg, #2C1810 0%, #8B0000 40%, #C41E3A 100%)',
      }}>
        <div className="absolute inset-0 opacity-10" style={{
          backgroundImage: `repeating-linear-gradient(0deg, transparent, transparent 40px, rgba(255,255,255,0.03) 40px, rgba(255,255,255,0.03) 41px)`
        }} />
        <div className="px-6 lg:px-12 py-20 md:py-28 relative">
          {/* Title + Subtitle - centered */}
          <div className="text-center mb-10 lg:mb-14">
            <Typography variant="h2" sx={{
              fontFamily: '"Noto Serif SC", serif',
              fontWeight: 900,
              color: '#D4A843',
              mb: 1.5,
              letterSpacing: 4,
              textShadow: '2px 2px 4px rgba(0,0,0,0.3)',
              fontSize: { xs: '2rem', md: '2.5rem', lg: '3rem' },
            }}>
              马克思主义经典读书馆
            </Typography>
            <Typography variant="h6" sx={{
              fontFamily: '"Noto Serif SC", serif',
              color: 'rgba(255,255,255,0.8)',
              letterSpacing: 2,
            }}>
              读原著 · 学原文 · 悟原理
            </Typography>
          </div>

          {/* Two-column layout on desktop */}
          <div className="lg:flex lg:items-start lg:justify-center lg:gap-12">
            {/* Search box - centered on mobile, right-aligned to center on desktop */}
            <div className="max-w-md mx-auto lg:mx-0 lg:w-[420px] lg:flex-shrink-0 mb-6 lg:mb-0">
              <SearchBar placeholder="搜索马恩列毛经典著作..." />
            </div>

            {/* Quote card */}
            <div className="max-w-lg mx-auto lg:mx-0 lg:w-[460px] lg:flex-shrink-0">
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
      </div>

      <div className="px-6 lg:px-12 py-16 md:py-20">
        {/* Author Section */}
        <Typography variant="h4" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 700, color: '#8B0000', mb: 6, textAlign: 'center' }}>
          伟大的革命导师
        </Typography>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {authorList.map(a => {
            const info = authors[a]
            const authorQuote = getQuoteFor(a)
            return (
              <Card key={a}
                component={Link} to={`/library?author=${a}`}
                sx={{
                  display: 'flex', border: '1px solid #E8DDD0', borderRadius: 2, textDecoration: 'none',
                  transition: 'all 0.3s', overflow: 'hidden',
                  '&:hover': { borderColor: '#C41E3A', transform: 'translateY(-2px)', boxShadow: '0 4px 16px rgba(139,0,0,0.1)' }
                }}>
                <Box sx={{
                  width: 110, minHeight: 180, flexShrink: 0, overflow: 'hidden',
                }}>
                  <Box
                    component="img"
                    src={authorAvatars[a]}
                    alt={info.name}
                    sx={{
                      width: '100%', height: '100%',
                      objectFit: 'cover', objectPosition: 'top center',
                    }}
                  />
                </Box>
                <CardContent sx={{ p: 2.5, flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 700, fontSize: 18, color: '#8B0000', mb: 0.3 }}>
                    {info.name}
                  </Typography>
                  <Typography sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 12, color: '#B0A090', mb: 2 }}>
                    {info.years}
                  </Typography>
                  {authorQuote && (
                    <Box sx={{ position: 'relative', pl: 1.5 }}>
                      <FormatQuoteIcon sx={{
                        position: 'absolute', left: 0, top: -4, fontSize: 16,
                        color: '#C41E3A', opacity: 0.3, transform: 'rotate(180deg)',
                      }} />
                      <Typography sx={{
                        fontFamily: '"Noto Serif SC", serif', fontSize: 13, color: '#5D4E37',
                        lineHeight: 1.8, fontStyle: 'italic', display: '-webkit-box',
                        WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                      }}>
                        {authorQuote.text}
                      </Typography>
                      <Typography sx={{
                        fontFamily: '"Noto Serif SC", serif', fontSize: 11, color: '#B0A090', mt: 0.5,
                      }}>
                        ——《{authorQuote.work}》
                      </Typography>
                    </Box>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>

        {/* Featured Annotations */}
        {featuredAnnotations.length > 0 && (
          <div className="mt-16">
            <Typography variant="h4" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 700, color: '#8B0000', mb: 5, textAlign: 'center' }}>
              精选批注
            </Typography>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {featuredAnnotations.map(ann => {
                const w = getWork(ann.workId)
                return (
                  <Card key={ann.id} sx={{ border: '1px solid #E8DDD0', borderRadius: 2 }}>
                    <CardContent sx={{ p: 2.5, cursor: 'pointer' }} onClick={() => navigate(`/read/${ann.workId}?annotation=${ann.id}`)}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                          {w && (
                            <Chip
                              component={Link} to={`/read/${ann.workId}`}
                              label={w.title}
                              size="small" clickable
                              onClick={(e) => e.stopPropagation()}
                              sx={{
                                fontFamily: '"Noto Serif SC", serif', fontSize: 11, bgcolor: '#FDF0F0',
                                color: '#C41E3A', '&:hover': { bgcolor: '#FCE8E8' },
                              }}
                            />
                          )}
                          <Typography sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 11, color: '#B0A090' }}>
                            {ann.authorName} · {new Date(ann.createdAt).toLocaleDateString('zh-CN')}
                          </Typography>
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          {ann.replies?.length > 0 && (
                            <Chip icon={<CommentIcon sx={{ fontSize: 12 }} />} label={ann.replies.length}
                              size="small"
                              sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 10, height: 22, bgcolor: '#FFF2E8', color: '#C41E3A' }} />
                          )}
                          {(ann.linkedAnnotationIds?.length > 0 || ann.linkedWorkIds?.length > 0) && (
                            <Chip icon={<LinkIcon sx={{ fontSize: 12 }} />}
                              label={ann.linkedAnnotationIds?.length + ann.linkedWorkIds?.length}
                              size="small"
                              sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 10, height: 22, bgcolor: '#FFF8E8', color: '#D4A843' }} />
                          )}
                          <Tooltip title="跳转到原文">
                            <IconButton size="small" component={Link} to={`/read/${ann.workId}?annotation=${ann.id}`}
                              onClick={(e) => e.stopPropagation()}
                              sx={{ color: '#C41E3A', p: 0.5 }}>
                              <OpenInNewIcon sx={{ fontSize: 16 }} />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title={ann.featured ? '取消精选' : '设为精选'}>
                            <IconButton size="small" onClick={(e) => { e.stopPropagation(); toggleFeaturedAnnotation(ann.id) }}
                              sx={{ color: ann.featured ? '#D4A843' : '#B0A090', p: 0.5 }}>
                              <StarIcon sx={{ fontSize: 16 }} />
                            </IconButton>
                          </Tooltip>
                        </Box>
                      </Box>
                      <Box sx={{ display: 'flex', gap: 1, mb: 1.5 }}>
                        <FormatQuoteIcon sx={{ color: '#C41E3A', fontSize: 18, flexShrink: 0, mt: 0.3, transform: 'rotate(180deg)' }} />
                        <Typography sx={{
                          fontFamily: '"Noto Serif SC", serif', fontSize: 14, color: '#5D4E37',
                          lineHeight: 1.8, fontStyle: 'italic',
                          display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                        }}>
                          {ann.selectedText}
                        </Typography>
                      </Box>
                      {ann.comment && (
                        <Typography sx={{
                          fontFamily: '"Noto Serif SC", serif', fontSize: 14, color: '#3D2E1E',
                          lineHeight: 1.8, mb: 1.5, pl: 0.5,
                        }}>
                          {ann.comment}
                        </Typography>
                      )}
                      <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                        {ann.tags?.map(tag => (
                          <Chip key={tag} label={tag} size="small"
                            sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 10, height: 20, bgcolor: '#FDF8F0', color: '#8B0000' }} />
                        ))}
                      </Box>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
