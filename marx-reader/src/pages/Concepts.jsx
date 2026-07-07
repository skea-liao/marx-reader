import React, { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Typography, Card, CardContent, Chip, Box, Button, IconButton, Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions } from '@mui/material'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import DeleteIcon from '@mui/icons-material/Delete'
import { useApp } from '../store/AppContext'

export default function Concepts() {
  const { annotations, works, getWork, updateAnnotation } = useApp()
  const navigate = useNavigate()
  const [deleteTarget, setDeleteTarget] = React.useState(null)

  const conceptCards = useMemo(() => {
    const tagMap = {}
    annotations.forEach(ann => {
      if (!ann.tags || ann.tags.length === 0) return
      const w = getWork(ann.workId)
      ann.tags.forEach(tag => {
        if (!tagMap[tag]) {
          tagMap[tag] = { tag, annotations: [], works: new Set(), count: 0 }
        }
        tagMap[tag].annotations.push(ann)
        if (w) tagMap[tag].works.add(w.title)
        tagMap[tag].count++
      })
    })
    return Object.values(tagMap).sort((a, b) => b.count - a.count)
  }, [annotations, works])

  const handleDeleteConcept = () => {
    if (!deleteTarget) return
    annotations.forEach(ann => {
      if ((ann.tags || []).includes(deleteTarget)) {
        updateAnnotation(ann.id, { tags: ann.tags.filter(t => t !== deleteTarget) })
      }
    })
    setDeleteTarget(null)
  }

  if (conceptCards.length === 0) {
    return (
      <div className="max-w-6xl mx-auto px-4 lg:max-w-none lg:px-12 py-16 text-center">
        <Typography sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 20, color: '#8B0000', mb: 2 }}>概念卡片</Typography>
        <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5 }}>
          给批注添加标签后，这里会自动生成概念卡片，方便复习
        </Typography>
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto px-4 lg:max-w-none lg:px-12 py-8">
      <Typography variant="h3" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 900, color: '#8B0000', textAlign: 'center', mb: 1 }}>
        概念卡片
      </Typography>
      <Typography variant="body1" sx={{ textAlign: 'center', color: '#2C1810', opacity: 0.5, mb: 6, fontFamily: '"Noto Serif SC", serif' }}>
        {conceptCards.length} 个概念，共 {annotations.filter(a => a.tags?.length > 0).length} 条批注
      </Typography>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {conceptCards.map(card => (
          <Card key={card.tag} sx={{ border: '1px solid #E8DDD0', borderRadius: 2, transition: 'all 0.2s', '&:hover': { borderColor: '#C41E3A', boxShadow: '0 4px 20px rgba(196,30,58,0.08)' } }}>
            <CardContent>
              <div className="flex items-center justify-between mb-2">
                <Chip icon={<AutoAwesomeIcon sx={{ fontSize: 14 }} />} label={card.tag}
                  sx={{ fontFamily: '"Noto Serif SC", serif', bgcolor: '#C41E3A', color: 'white', fontWeight: 600 }} />
                <div className="flex items-center gap-1">
                  <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.4 }}>
                    {card.count} 条
                  </Typography>
                  <IconButton size="small" onClick={(e) => { e.stopPropagation(); setDeleteTarget(card.tag) }}
                    sx={{ color: '#999', '&:hover': { color: '#C41E3A' } }}>
                    <DeleteIcon sx={{ fontSize: 14 }} />
                  </IconButton>
                </div>
              </div>

              <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5, display: 'block', mb: 2 }}>
                涉及 {Array.from(card.works).join('、')}
              </Typography>

              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {card.annotations.slice(0, 8).map(ann => (
                  <div key={ann.id} className="text-xs font-serif text-marx-ink/60 italic pl-2 border-l-2 border-marx-dim">
                     "{ann.selectedText?.slice(0, 60)}{(ann.selectedText?.length || 0) > 60 ? '...' : ''}"
                    </div>
                ))}
                {card.annotations.length > 8 && (
                  <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#C41E3A', display: 'block', textAlign: 'center' }}>
                    ...还有 {card.annotations.length - 8} 条
                  </Typography>
                )}
              </div>

              <Button size="small" onClick={() => navigate('/annotations')}
                sx={{ mt: 2, fontFamily: '"Noto Serif SC", serif', color: '#C41E3A', textTransform: 'none', fontSize: 12 }}>
                查看全部批注
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)}>
        <DialogTitle sx={{ fontFamily: '"Noto Serif SC", serif' }}>删除概念卡片</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ fontFamily: '"Noto Serif SC", serif' }}>
            将从所有批注中移除标签「{deleteTarget}」，该概念卡片将消失。确定删除？
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)} sx={{ fontFamily: '"Noto Serif SC", serif' }}>取消</Button>
          <Button onClick={handleDeleteConcept} sx={{ fontFamily: '"Noto Serif SC", serif', color: '#C41E3A' }}>确定删除</Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}
