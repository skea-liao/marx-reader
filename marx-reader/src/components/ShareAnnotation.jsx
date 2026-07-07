import React, { useCallback, useState, useMemo } from 'react'
import { Button, Typography, Box, CircularProgress, Dialog, DialogTitle, DialogContent, DialogActions, IconButton } from '@mui/material'
import ImageIcon from '@mui/icons-material/Image'
import DownloadIcon from '@mui/icons-material/Download'
import ShareIcon from '@mui/icons-material/Share'
import CloseIcon from '@mui/icons-material/Close'
import { useApp, ANNOTATION_TYPES } from '../store/AppContext'

function nestReplies(replies) {
  const map = {}
  const flat = (replies || []).map(r => ({ ...r, replies: [] }))
  flat.forEach(r => { map[r.id] = r })
  const roots = []
  flat.forEach(r => {
    if (r.parentReplyId && map[r.parentReplyId]) {
      map[r.parentReplyId].replies.push(r)
    } else {
      roots.push(r)
    }
  })
  return roots
}

function ReplyTree({ replies, depth = 0 }) {
  if (!replies || replies.length === 0) return null
  return replies.map(r => (
    <div key={r.id} style={{ marginLeft: depth * 16, marginTop: 8, paddingLeft: 12, borderLeft: '2px solid #D4A843' }}>
      <div style={{ fontSize: 11, color: '#8B0000', fontWeight: 600, fontFamily: '"Noto Serif SC", serif' }}>
        {r.authorName}
      </div>
      <div style={{ fontSize: 13, color: '#2C1810', fontFamily: '"Noto Sans SC", sans-serif', marginTop: 2, lineHeight: 1.6 }}>
        {r.content}
      </div>
      <ReplyTree replies={r.replies} depth={depth + 1} />
    </div>
  ))
}

function ShareCardInner({ annotation, work, linkedAnnos }) {
  const atype = ANNOTATION_TYPES[annotation.annType] || ANNOTATION_TYPES.general
  const nested = nestReplies(annotation.replies || [])

  return (
    <div style={{
      width: 600,
      padding: 32,
      fontFamily: '"Noto Serif SC", serif',
      background: 'linear-gradient(180deg, #FDF8F0 0%, #F5F0E8 100%)',
      border: '2px solid #D4A843',
      borderRadius: 12,
      boxShadow: '0 4px 24px rgba(0,0,0,0.1)',
    }}>
      <div style={{ borderBottom: '1px solid #D4A843', paddingBottom: 12, marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontSize: 14, color: '#8B0000', fontWeight: 700, letterSpacing: 2, fontFamily: '"Noto Serif SC", serif' }}>
          马克思主义经典读书馆
        </div>
        <div style={{ fontSize: 11, color: '#999' }}>
          批注分享
        </div>
      </div>

      <div style={{
        padding: '12px 16px',
        background: 'rgba(196,30,58,0.06)',
        borderLeft: '3px solid #C41E3A',
        borderRadius: 4,
        marginBottom: 16,
        fontStyle: 'italic',
        fontSize: 15,
        color: '#8B0000',
        lineHeight: 2,
      }}>
        "{annotation.selectedText}"
      </div>

      {annotation.comment && (
        <div style={{
          fontSize: 14,
          color: '#2C1810',
          lineHeight: 1.8,
          marginBottom: 16,
          whiteSpace: 'pre-wrap',
        }}>
          {annotation.comment}
        </div>
      )}

      {(annotation.tags?.length > 0) && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
          {annotation.tags.map(tag => (
            <span key={tag} style={{
              fontSize: 11,
              padding: '2px 10px',
              background: '#F5F0E8',
              color: '#8B0000',
              border: '1px solid #E8DDD0',
              borderRadius: 12,
              fontFamily: '"Noto Serif SC", serif',
            }}>
              {tag}
            </span>
          ))}
        </div>
      )}

      <div style={{ marginBottom: 12, display: 'flex', gap: 6, alignItems: 'center' }}>
        <span style={{ fontSize: 11, color: '#999' }}>批注类型:</span>
        <span style={{
          fontSize: 11,
          padding: '2px 10px',
          background: atype.color,
          color: atype.border,
          border: `1px solid ${atype.border}`,
          borderRadius: 12,
          fontFamily: '"Noto Serif SC", serif',
        }}>
          {atype.label}
        </span>
      </div>

      {linkedAnnos.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 12, color: '#8B0000', fontWeight: 600, marginBottom: 6 }}>关联批注</div>
          {linkedAnnos.map(la => (
            <div key={la.id} style={{ fontSize: 12, color: '#2C1810', fontStyle: 'italic', marginBottom: 4, paddingLeft: 8, borderLeft: '2px solid #D4A843' }}>
              "{la.selectedText?.slice(0, 50)}..."
            </div>
          ))}
        </div>
      )}

      {nested.length > 0 && (
        <div style={{ marginBottom: 16, paddingTop: 12, borderTop: '1px solid #E8DDD0' }}>
          <div style={{ fontSize: 12, color: '#8B0000', fontWeight: 600, marginBottom: 8 }}>回复 ({annotation.replies?.length || 0})</div>
          <ReplyTree replies={nested} />
        </div>
      )}

      <div style={{ borderTop: '1px solid #D4A843', paddingTop: 12, marginTop: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontSize: 12, color: '#8B0000', fontFamily: '"Noto Serif SC", serif' }}>
          {work?.title} · {work?.author}
        </div>
        <div style={{ fontSize: 11, color: '#999' }}>
          {new Date(annotation.createdAt).toLocaleDateString('zh-CN')}
        </div>
      </div>
    </div>
  )
}

export default function ShareAnnotation({ annotation, open, onClose }) {
  const { annotations, works, getWork } = useApp()
  const [loading, setLoading] = useState(false)
  const [capturedImage, setCapturedImage] = useState(null)

  const isMobile = useMemo(() => {
    return /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || window.innerWidth < 768
  }, [])

  if (!annotation) return null

  const ann = annotations.find(a => a.id === annotation.id) || annotation
  const work = getWork(ann.workId)
  const linkedAnnos = (ann.linkedAnnotationIds || [])
    .map(lid => annotations.find(a => a.id === lid))
    .filter(Boolean)

  const dataURLtoBlob = (dataURL) => {
    const [meta, b64] = dataURL.split(',')
    const mime = meta.match(/:(.*?);/)?.[1] || 'image/png'
    const bytes = atob(b64)
    const buf = new Uint8Array(bytes.length)
    for (let i = 0; i < bytes.length; i++) buf[i] = bytes.charCodeAt(i)
    return new Blob([buf], { type: mime })
  }

  const handleSaveImage = useCallback(async () => {
    if (!capturedImage) return
    const blob = dataURLtoBlob(capturedImage)
    const filename = `marx-annotation-${ann.id.slice(-6)}.png`

    if (isMobile && navigator.share) {
      try {
        const file = new File([blob], filename, { type: 'image/png' })
        await navigator.share({ files: [file], title: '批注分享' })
        return
      } catch {
        // fall through
      }
    }

    const url = URL.createObjectURL(blob)
    const w = window.open(url, '_blank')
    if (!w) {
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
    }
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  }, [capturedImage, ann.id, isMobile])

  const handleShare = useCallback(async () => {
    if (!capturedImage || !navigator.share) {
      handleSaveImage()
      return
    }
    try {
      const blob = dataURLtoBlob(capturedImage)
      const file = new File([blob], `marx-annotation-${ann.id.slice(-6)}.png`, { type: 'image/png' })
      await navigator.share({
        title: `批注: ${ann.selectedText?.slice(0, 30)}`,
        text: ann.comment || '马克思主义经典读书馆批注分享',
        files: [file],
      })
    } catch (err) {
      if (err?.name !== 'AbortError') {
        handleSaveImage()
      }
    }
  }, [capturedImage, ann, handleSaveImage])

  const handleCapture = useCallback(async () => {
    setLoading(true)
    try {
      const html2canvas = (await import('html2canvas')).default
      const el = document.getElementById('share-card-capture')
      if (!el) return
      const canvas = await html2canvas(el, { scale: 2, useCORS: true, backgroundColor: '#FDF8F0' })
      setCapturedImage(canvas.toDataURL('image/png'))
    } catch (err) {
      console.error('Share capture error:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  const handleClose = () => {
    setCapturedImage(null)
    onClose()
  }

  const canShare = !!navigator.share
  const saveHint = isMobile
    ? '长按图片保存到相册，或点击下方按钮'
    : '右键点击图片 → 另存为 即可保存到本地'

  return (
    <>
      <div id="share-card-capture" style={{ position: 'fixed', left: '-9999px', top: 0, zIndex: -1 }}>
        <ShareCardInner annotation={ann} work={work} linkedAnnos={linkedAnnos} />
      </div>

      <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth
        fullScreen={isMobile}
        sx={{ '& .MuiDialog-paper': isMobile ? { borderRadius: 0, margin: 0 } : {} }}>
        <DialogTitle sx={{ fontFamily: '"Noto Serif SC", serif', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          分享批注
          {isMobile && (
            <IconButton onClick={handleClose} size="small">
              <CloseIcon />
            </IconButton>
          )}
        </DialogTitle>
        <DialogContent dividers sx={isMobile ? { p: 1 } : {}}>
          {capturedImage ? (
            <Box sx={{ textAlign: 'center' }}>
              <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#999', mb: 1, display: 'block' }}>
                {saveHint}
              </Typography>
              <img src={capturedImage} alt="批注分享卡片"
                style={{ maxWidth: '100%', borderRadius: 8, boxShadow: '0 4px 16px rgba(0,0,0,0.15)' }} />
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              <Typography variant="body1" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', mb: 3 }}>
                点击下方按钮生成分享图片
              </Typography>
              <Box sx={{ transform: 'scale(0.55)', transformOrigin: 'top center', display: 'inline-block' }}>
                <ShareCardInner annotation={ann} work={work} linkedAnnos={linkedAnnos} />
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={isMobile ? { justifyContent: 'space-around', p: 2, flexWrap: 'wrap', gap: 1 } : {}}>
          {!isMobile && (
            <Button onClick={handleClose} sx={{ fontFamily: '"Noto Serif SC", serif' }}>关闭</Button>
          )}
          <Button
            variant="contained"
            onClick={handleCapture}
            disabled={loading}
            startIcon={loading ? <CircularProgress size={16} /> : <ImageIcon />}
            sx={{ bgcolor: '#C41E3A', fontFamily: '"Noto Serif SC", serif', '&:hover': { bgcolor: '#8B0000' } }}>
            {loading ? '生成中...' : capturedImage ? '重新生成' : '生成图片'}
          </Button>
          {capturedImage && (
            <>
              <Button
                variant="outlined"
                onClick={handleSaveImage}
                startIcon={<DownloadIcon />}
                sx={{ fontFamily: '"Noto Serif SC", serif', borderColor: '#8B0000', color: '#8B0000', '&:hover': { borderColor: '#C41E3A', bgcolor: 'rgba(139,0,0,0.04)' } }}>
                保存图片
              </Button>
              {canShare && (
                <Button
                  variant="outlined"
                  onClick={handleShare}
                  startIcon={<ShareIcon />}
                  sx={{ fontFamily: '"Noto Serif SC", serif', borderColor: '#D4A843', color: '#D4A843', '&:hover': { borderColor: '#C41E3A', bgcolor: 'rgba(212,168,67,0.08)' } }}>
                  分享到...
                </Button>
              )}
            </>
          )}
        </DialogActions>
      </Dialog>
    </>
  )
}
