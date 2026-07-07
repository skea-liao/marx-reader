import React, { useState, useRef, useEffect, useCallback } from 'react'
import {
  Box, Typography, Tabs, Tab, TextField, Button,
  Paper, Alert, CircularProgress, Chip, Divider,
} from '@mui/material'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import LogoutIcon from '@mui/icons-material/Logout'
import DeleteIcon from '@mui/icons-material/Delete'
import RestoreFromTrashIcon from '@mui/icons-material/RestoreFromTrash'
import RestoreIcon from '@mui/icons-material/Restore'
import AutoStoriesIcon from '@mui/icons-material/AutoStories'
import DeleteForeverIcon from '@mui/icons-material/DeleteForever'
import DeleteSweepIcon from '@mui/icons-material/DeleteSweep'
import { useAdmin } from '../store/AdminContext'
import { useApp } from '../store/AppContext'
import JSZip from 'jszip'

const AUTH_KEY = 'marx-admin-auth'
const ADMIN_PASSWORD = 'admin'

// ============================================================
// EPUB Parsing utilities
// ============================================================
function parseContainerXml(xml) {
  const m = xml.match(/full-path="([^"]+)"/i)
  return m ? m[1] : 'OEBPS/content.opf'
}

function parseOpfSpine(xml) {
  const items = {}
  const manifestRegex = /<item[^>]+>/gi
  let m
  while ((m = manifestRegex.exec(xml)) !== null) {
    const attrs = m[0]
    const id = (attrs.match(/id="([^"]*)"/i) || [])[1]
    const href = (attrs.match(/href="([^"]*)"/i) || [])[1]
    if (id && href) items[id] = href
  }
  const spineRegex = /<itemref[^>]+>/gi
  const order = []
  while ((m = spineRegex.exec(xml)) !== null) {
    const idref = (m[0].match(/idref="([^"]*)"/i) || [])[1]
    if (idref) order.push(idref)
  }
  return order.map(idref => {
    const href = items[idref]
    if (!href) return null
    return { id: idref, href }
  }).filter(Boolean)
}

function extractPlainText(html) {
  let text = html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<head[^>]*>[\s\S]*?<\/head>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<p[^>]*>/gi, '\n')
    .replace(/<\/p>/gi, '')
    .replace(/<div[^>]*>/gi, '\n')
    .replace(/<\/div>/gi, '')
    .replace(/<h[1-6][^>]*>/gi, '\n')
    .replace(/<\/h[1-6]>/gi, '\n\n')
    .replace(/<li[^>]*>/gi, '\n')
    .replace(/<\/li>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(parseInt(n)))
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
  return text
}

function extractChapterTitle(html) {
  const hMatch = html.match(/<h[1-3][^>]*>([^<]+)<\/h[1-3]>/i)
  if (hMatch) return hMatch[1].trim()
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i)
  if (titleMatch) return titleMatch[1].trim()
  return ''
}

// ============================================================
// EPUB TOC parsing - EPUB 3 NAV (nav.xhtml)
// ============================================================
function parseNavXhtml(html) {
  const tocItems = []

  // Find the toc nav element
  const navRegex = /<nav[^>]*epub:type="toc"[^>]*>([\s\S]*?)<\/nav>/i
  const navMatch = html.match(navRegex)
  if (!navMatch) return tocItems

  function parseOl(olHtml, parentIndex, depth) {
    const liRegex = /<li[^>]*>([\s\S]*?)<\/li>/gi
    let m
    while ((m = liRegex.exec(olHtml)) !== null) {
      const liContent = m[1]
      const aMatch = liContent.match(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/i)
      if (!aMatch) continue
      const href = aMatch[1]
      const label = aMatch[2].replace(/<[^>]+>/g, '').trim()

      const item = { label: label || '(无标题)', href, depth, children: [] }
      tocItems.push(item)
      const myIndex = tocItems.length - 1

      const childOlMatch = liContent.match(/<ol[^>]*>([\s\S]*?)<\/ol>/i)
      if (childOlMatch) {
        parseOl(childOlMatch[1], myIndex, depth + 1)
      }
    }
  }

  const olMatch = navMatch[1].match(/<ol[^>]*>([\s\S]*?)<\/ol>/i)
  if (olMatch) {
    parseOl(olMatch[1], -1, 0)
  }

  return tocItems
}

// ============================================================
// EPUB TOC parsing - EPUB 2 NCX (toc.ncx)
// ============================================================
function parseNcx(xml) {
  const tocItems = []

  function parseNavPoints(parentXml, parentIndex, depth) {
    const npRegex = /<navPoint[^>]*>([\s\S]*?)<\/navPoint>/gi
    let m
    while ((m = npRegex.exec(parentXml)) !== null) {
      const npContent = m[1]
      const labelMatch = npContent.match(/<navLabel>[\s\S]*?<text>([\s\S]*?)<\/text>/i)
      const srcMatch = npContent.match(/<content[^>]*src="([^"]*)"[^>]*\/?>/i)
      if (!srcMatch) continue
      const label = labelMatch ? labelMatch[1].trim() : '(无标题)'
      const href = srcMatch[1]

      const item = { label, href, depth, children: [] }
      tocItems.push(item)
      const myIndex = tocItems.length - 1

      parseNavPoints(npContent, myIndex, depth + 1)
    }
  }

  parseNavPoints(xml, -1, 0)
  return tocItems
}

function normalizePath(p) {
  // Strip fragment, then resolve . and .. segments
  return resolveRelative('', p.replace(/#.*$/, ''))
}

function resolveRelative(base, href) {
  const segments = (base || '').split('/').filter(s => s !== '')
  const relParts = href.split('/')
  for (const part of relParts) {
    if (part === '.' || part === '') continue
    if (part === '..') {
      if (segments.length) segments.pop()
    } else {
      segments.push(part)
    }
  }
  return segments.join('/')
}

// ============================================================
// Map TOC items to spine chapters
// ============================================================
function applyEpubToc(tocItems, spineEntries, baseDir) {
  // Build resolved physical paths for spine entries to match against
  const spineHrefMap = new Map()
  spineEntries.forEach((entry, idx) => {
    const rawHref = entry.href
    const clean = normalizePath(rawHref)
    const resolved = resolveRelative(baseDir, rawHref)
    spineHrefMap.set(clean, idx)
    if (resolved !== clean) spineHrefMap.set(resolved, idx)
  })

  // Walk the TOC flat list and assign spine index
  const tocToSpineIdx = new Map()
  let matchedCount = 0
  tocItems.forEach((item, i) => {
    const clean = normalizePath(item.href)
    let spineIdx = spineHrefMap.get(clean)
    if (spineIdx === undefined) {
      const withBase = normalizePath(baseDir + item.href)
      spineIdx = spineHrefMap.get(withBase)
    }
    if (spineIdx === undefined) {
      const resolved = resolveRelative(baseDir, item.href)
      spineIdx = spineHrefMap.get(resolved)
    }
    if (spineIdx !== undefined) {
      tocToSpineIdx.set(i, spineIdx)
      matchedCount++
    }
  })
  console.log(`[EPUB TOC] ${matchedCount}/${tocItems.length} TOC items matched to spine entries (of ${spineEntries.length} total spine entries)`)

  // Assign parent relationships based on TOC tree
  // tocItems is flat but contains depth and children info
  // Build parent map: for each item, its parent is the nearest preceding item with lower depth
  const parentMap = new Map()
  tocItems.forEach((item, i) => {
    if (item.depth === 0) {
      parentMap.set(i, -1)
    } else {
      // Find nearest preceding item with depth < current depth
      for (let j = i - 1; j >= 0; j--) {
        if (tocItems[j].depth < item.depth) {
          parentMap.set(i, j)
          break
        }
      }
      if (!parentMap.has(i)) parentMap.set(i, -1)
    }
  })

  // Now produce the final chapter hierarchy: map TOC -> spine order
  // Each TOC item that maps to a spine entry gets a parentId from its parent TOC item
  const result = []
  const tocIndexToChapterIndex = new Map()

  // Helper: walk up parent chain to find nearest ancestor with a spine entry
  function findAncestorSpineIdx(tocIdx) {
    let pIdx = tocIdx
    while (pIdx >= 0) {
      const pSpine = tocToSpineIdx.get(pIdx)
      if (pSpine !== undefined) return pSpine
      const next = parentMap.get(pIdx)
      if (next === undefined || next < 0) break
      pIdx = next
    }
    return -1
  }

  tocItems.forEach((item, i) => {
    const spineIdx = tocToSpineIdx.get(i)
    if (spineIdx === undefined) return
    const parentI = parentMap.get(i)
    let parentSpineIdx = -1
    if (parentI !== undefined && parentI >= 0) {
      parentSpineIdx = findAncestorSpineIdx(parentI)
    }
    result.push({
      tocLabel: item.label,
      spineIdx,
      parentSpineIdx: parentSpineIdx >= 0 ? parentSpineIdx : null,
      depth: item.depth,
    })
    tocIndexToChapterIndex.set(i, result.length - 1)
  })

  return result
}

function extractEpubMeta(zip) {
  let title = ''
  let author = ''
  try {
    const containerFile = zip.file('META-INF/container.xml')
    if (containerFile) {
      const containerXml = containerFile.async ? '' : ''
    }
    const opfFiles = Object.keys(zip.files).filter(f => f.endsWith('.opf'))
    if (opfFiles.length > 0) {
      const opfFile = zip.file(opfFiles[0])
      if (opfFile) {
        opfFile.async('text').then(opfXml => {
          const t = (opfXml.match(/<dc:title[^>]*>([^<]*)<\/dc:title>/i) || [])[1] || ''
          const c = (opfXml.match(/<dc:creator[^>]*>([^<]*)<\/dc:creator>/i) || [])[1] || ''
          title = t
          author = c
        })
      }
    }
  } catch { /* ignore */ }
  return { title, author }
}

// ============================================================
// EPUB Import Tab
// ============================================================
function EpubImportTab() {
  const { createWork, setChapters } = useAdmin()
  const fileRef = useRef(null)
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [extracted, setExtracted] = useState(null)
  const [workName, setWorkName] = useState('')
  const [workAuthor, setWorkAuthor] = useState('')
  const [success, setSuccess] = useState('')
  const [progress, setProgress] = useState('')

  const handleFile = async (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    setFile(f)
    setError('')
    setExtracted(null)
    setSuccess('')

    setLoading(true)
    try {
      setProgress('正在读取文件...')
      const arrayBuffer = await f.arrayBuffer()

      setProgress('正在解压EPUB...')
      const zip = await JSZip.loadAsync(arrayBuffer)

      const containerFile = zip.file('META-INF/container.xml')
      if (!containerFile) throw new Error('不是有效的EPUB文件（缺少META-INF/container.xml）')

      setProgress('正在读取目录结构...')
      const containerXml = await containerFile.async('text')
      const opfPath = parseContainerXml(containerXml)
      const baseDir = opfPath.includes('/') ? opfPath.substring(0, opfPath.lastIndexOf('/') + 1) : ''

      const opfFile = zip.file(opfPath)
      if (!opfFile) throw new Error(`找不到OPF文件: ${opfPath}`)

      const opfXml = await opfFile.async('text')
      const spineEntries = parseOpfSpine(opfXml)

      // Extract metadata
      const metaTitle = (opfXml.match(/<dc:title[^>]*>([^<]*)<\/dc:title>/i) || [])[1] ||
                        f.name.replace(/\.epub$/i, '')
      const metaAuthor = (opfXml.match(/<dc:creator[^>]*>([^<]*)<\/dc:creator>/i) || [])[1] || ''
      setWorkName(metaTitle)
      setWorkAuthor(metaAuthor)

      if (spineEntries.length === 0) throw new Error('EPUB中未找到任何内容章节')

      // ================ Parse EPUB TOC ================
      setProgress('正在解析目录...')
      let tocMapping = null
      // Try EPUB 3 NAV first
      const navFile = zip.file('nav.xhtml') || zip.file('OEBPS/nav.xhtml') || zip.file('OPS/nav.xhtml')
      if (navFile) {
        try {
          const navHtml = await navFile.async('text')
          const tocItems = parseNavXhtml(navHtml)
          if (tocItems.length > 0) {
            tocMapping = applyEpubToc(tocItems, spineEntries, baseDir)
          }
        } catch {
          // NAV parsing failed, fall through to NCX
        }
      }
      // Fallback to EPUB 2 NCX
      if (!tocMapping) {
        const tocIdMatch = opfXml.match(/toc="([^"]*)"/i) || opfXml.match(/id="([^"]*toc[^"]*)"/i)
        let ncxPath = 'toc.ncx'
        if (tocIdMatch) {
          const tocId = tocIdMatch[1]
          const itemRegex = new RegExp(`<item[^>]*id="${tocId}"[^>]*href="([^"]*)"`, 'i')
          const itemMatch = opfXml.match(itemRegex)
          if (itemMatch) ncxPath = itemMatch[1]
        }
        const ncxFile = zip.file(ncxPath) || zip.file(baseDir + ncxPath)
        if (ncxFile) {
          try {
            const ncxXml = await ncxFile.async('text')
            const tocItems = parseNcx(ncxXml)
            if (tocItems.length > 0) {
              tocMapping = applyEpubToc(tocItems, spineEntries, baseDir)
            }
          } catch {
            // NCX parsing failed, no TOC available
          }
        }
      }

      // ================ Build chapters from TOC + spine ================
      const spineContentCache = new Map()
      const processedSpines = new Set()

      const getSpineData = async (spineIdx) => {
        if (spineContentCache.has(spineIdx)) return spineContentCache.get(spineIdx)
        const entry = spineEntries[spineIdx]
        if (!entry) { spineContentCache.set(spineIdx, null); return null }
        const contentPath = (entry.href.startsWith('/') || entry.href.startsWith('http'))
          ? entry.href : resolveRelative(baseDir, entry.href)
        const contentFile = zip.file(contentPath)
        if (!contentFile) { spineContentCache.set(spineIdx, null); return null }
        const html = await contentFile.async('text')
        const text = extractPlainText(html)
        const hTitle = extractChapterTitle(html)
        const data = { text, htmlTitle: hTitle, id: entry.id }
        spineContentCache.set(spineIdx, data)
        return data
      }

      const chs = []

      if (tocMapping && tocMapping.length > 0) {
        // Create one chapter per TOC entry (not per spine entry)
        setProgress(`正在提取章节 (0/${tocMapping.length})...`)
        const tocToChsMap = {} // TOC result index → chs index

        for (let mi = 0; mi < tocMapping.length; mi++) {
          const m = tocMapping[mi]
          const data = await getSpineData(m.spineIdx)
          processedSpines.add(m.spineIdx)

          const isParent = tocMapping.some(pm => pm.parentSpineIdx === m.spineIdx)
          const hasText = data && data.text.trim()

          // Keep container entries (parents) even without text
          if (!hasText && !isParent) continue

          const fallback = data?.id?.replace(/[-_]/g, ' ') || `章节${chs.length + 1}`
          chs.push({
            _tid: `ep_${chs.length}`,
            _tocIdx: mi,
            _spineIdx: m.spineIdx,
            title: m.tocLabel || data?.htmlTitle || fallback,
            content: data?.text?.trim() || '',
            order: chs.length,
            parentId: null,
          })
          tocToChsMap[mi] = chs.length - 1

          if (mi % 5 === 0 || mi === tocMapping.length - 1) {
            setProgress(`正在提取章节 (${mi + 1}/${tocMapping.length})...`)
          }
        }

        // Apply parent-child relationships from TOC
        let hierarchyApplied = 0
        for (let mi = 0; mi < tocMapping.length; mi++) {
          const m = tocMapping[mi]
          const chsIdx = tocToChsMap[mi]
          if (chsIdx === undefined) continue
          if (m.parentSpineIdx !== null && m.parentSpineIdx !== undefined) {
            // Find the parent TOC entry (nearest preceding with matching spineIdx)
            for (let pi = mi - 1; pi >= 0; pi--) {
              if (tocMapping[pi].spineIdx === m.parentSpineIdx) {
                const parentChsIdx = tocToChsMap[pi]
                if (parentChsIdx !== undefined && parentChsIdx !== chsIdx) {
                  chs[chsIdx].parentId = chs[parentChsIdx]._tid
                  hierarchyApplied++
                }
                break
              }
            }
          }
        }
        console.log(`[EPUB Import] ${tocMapping.length} TOC items → ${chs.length} chapters, ${hierarchyApplied} parent-child relationships`)
      }

      // Add remaining spine entries not covered by TOC
      const remainingStart = chs.length
      for (let i = 0; i < spineEntries.length; i++) {
        if (processedSpines.has(i)) continue
        const data = await getSpineData(i)
        if (!data || !data.text.trim()) continue

        chs.push({
          _tid: `ep_${chs.length}`,
          _spineIdx: i,
          title: data.htmlTitle || data.id.replace(/[-_]/g, ' ') || `第${chs.length + 1}章`,
          content: data.text.trim(),
          order: chs.length,
          parentId: null,
        })
        processedSpines.add(i)

        if (i % 5 === 0 || i === spineEntries.length - 1) {
          setProgress(`正在提取文本 (${i + 1}/${spineEntries.length})...`)
        }
      }
      if (remainingStart < chs.length) {
        console.log(`[EPUB Import] Added ${chs.length - remainingStart} non-TOC spine chapters`)
      }

      if (chs.length === 0) {
        setError('未能从EPUB文件中提取到任何章节内容')
      } else {
        // Fallback hierarchy detection only when no TOC was available
        if (!tocMapping || tocMapping.length === 0) {
          detectChapterHierarchy(chs)
        }
        setExtracted({ chapters: chs, count: chs.length })
      }
    } catch (err) {
      setError(`EPUB解析失败: ${err.message}`)
      console.error(err)
    }
    setLoading(false)
    setProgress('')
  }

  const detectChapterHierarchy = (chs) => {
    // Assign temp IDs for parent linking
    chs.forEach((ch, i) => { ch._tid = `ep_${i}` })

    // Title patterns
    const isContainer = (title) =>
      /^第[一二三四五六七八九十\d]+[篇卷部编]/.test(title) ||
      /^(Part|Book|Volume)\s/i.test(title)

    const isChapter = (title) =>
      /^第[一二三四五六七八九十\d]+[章节]/.test(title) ||
      /^(Chapter|Section|第[一二三四五六七八九十\d]+节)\s/i.test(title)

    let currentParentId = null
    chs.forEach(ch => {
      if (isContainer(ch.title)) {
        ch.parentId = null
        currentParentId = ch._tid
      } else if (currentParentId && isChapter(ch.title)) {
        ch.parentId = currentParentId
      } else if (currentParentId) {
        // Generic content under a parent
        ch.parentId = currentParentId
      } else {
        ch.parentId = null
      }
    })
  }

  const handleImport = async () => {
    if (!extracted || !workName.trim()) return
    const finalName = workName.trim()
    const finalAuthor = workAuthor.trim()

    // Generate real IDs and resolve parent references
    const idMap = {}
    const resolvedChapters = extracted.chapters.map(ch => {
      const realId = `ep_ch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
      idMap[ch._tid] = realId
      return { ...ch, id: realId }
    })
    // Resolve parent IDs
    resolvedChapters.forEach(ch => {
      if (ch.parentId && idMap[ch.parentId]) {
        ch.parentId = idMap[ch.parentId]
      }
      delete ch._tid
      delete ch._tocIdx
      delete ch._spineIdx
    })

    const workId = createWork({
      title: finalName,
      author: finalAuthor,
      category: '政治',
      cover: 'linear-gradient(135deg, #C41E3A, #8B0000)',
      description: `从EPUB导入。共 ${extracted.count} 章。`,
      epubSource: true,
    })

    setChapters(workId, resolvedChapters)
    setSuccess(`「${finalName}」已创建，共 ${extracted.count} 章`)
    setExtracted(null)
    setFile(null)
    setWorkName('')
    setWorkAuthor('')
  }

  return (
    <Box>
      <Typography variant="subtitle1" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: 2, fontWeight: 600 }}>
        上传 EPUB 文件
      </Typography>

      <Paper variant="outlined" sx={{ p: 3, textAlign: 'center', cursor: loading ? 'default' : 'pointer', bgcolor: '#FDF8F0', borderColor: '#E8DDD0' }}
        onClick={() => !loading && fileRef.current?.click()}>
        <input ref={fileRef} type="file" accept=".epub" hidden onChange={handleFile} />
        {loading ? (
          <Box>
            <CircularProgress size={32} sx={{ color: '#C41E3A', mb: 1 }} />
            <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810' }}>
              {progress || '正在解析...'}
            </Typography>
          </Box>
        ) : (
          <>
            <UploadFileIcon sx={{ fontSize: 40, color: '#C41E3A', mb: 1 }} />
            <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810' }}>
              {file ? file.name : '点击选择 EPUB 文件'}
            </Typography>
            <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.5 }}>
              自动创建新著作，支持 .epub 格式
            </Typography>
          </>
        )}
      </Paper>

      {error && <Alert severity="error" sx={{ mt: 2, fontFamily: '"Noto Serif SC", serif' }}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mt: 2, fontFamily: '"Noto Serif SC", serif' }} onClose={() => setSuccess('')}>{success}</Alert>}

      {extracted && (
        <Box sx={{ mt: 3 }}>
          <Alert severity="info" sx={{ fontFamily: '"Noto Serif SC", serif', mb: 3 }}>
            已解析 {extracted.count} 个章节。请设置著作名称后导入。
          </Alert>

          <TextField fullWidth label="著作名称" value={workName}
            onChange={(e) => setWorkName(e.target.value)}
            sx={{ mb: 2, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }} />
          <TextField fullWidth label="作者" value={workAuthor}
            onChange={(e) => setWorkAuthor(e.target.value)}
            sx={{ mb: 2, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }} />

          <Box sx={{ mb: 2, maxHeight: '35vh', overflowY: 'auto' }}>
            <Typography variant="subtitle2" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: 1 }}>
              章节预览
            </Typography>
            {extracted.chapters.slice(0, 15).map((ch, i) => (
              <Paper key={i} variant="outlined" sx={{ p: 1, mb: 0.5, bgcolor: '#FDF8F0' }}>
                <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 600, color: '#8B0000' }}>
                  {ch.title}
                </Typography>
                <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.6, ml: 1 }}>
                  {ch.content.slice(0, 60)}...
                </Typography>
              </Paper>
            ))}
            {extracted.count > 15 && (
              <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.5, display: 'block', mt: 1 }}>
                ...还有 {extracted.count - 15} 章
              </Typography>
            )}
          </Box>

          <Button fullWidth variant="contained" onClick={handleImport} disabled={!workName.trim()}
            sx={{ bgcolor: '#C41E3A', fontFamily: '"Noto Serif SC", serif', py: 1.2, '&:hover': { bgcolor: '#8B0000' } }}>
            创建著作并导入 {extracted.count} 章
          </Button>
        </Box>
      )}
    </Box>
  )
}

// ============================================================
// Works Management Tab - simple list with delete
// ============================================================
function WorksManageTab() {
  const { adminData, trashWork } = useAdmin()

  const adminWorks = Object.entries(adminData.works)
    .filter(([, w]) => w.__isNew)
    .map(([id, w]) => ({ id, ...w }))

  const handleTrash = (workId) => {
    const w = adminWorks.find(x => x.id === workId)
    if (!w) return
    if (!window.confirm(`将「${w.title}」移入回收站？可随时恢复。`)) return
    trashWork(workId)
  }

  if (adminWorks.length === 0) {
    return (
      <Box>
        <Typography variant="subtitle1" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: 2, fontWeight: 600 }}>
          著作管理
        </Typography>
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center', bgcolor: '#FDF8F0' }}>
          <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.4 }}>
            暂无导入的著作，请先在「EPUB 导入」中导入
          </Typography>
        </Paper>
      </Box>
    )
  }

  return (
    <Box>
      <Typography variant="subtitle1" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: 2, fontWeight: 600 }}>
        著作管理 ({adminWorks.length})
      </Typography>
      {adminWorks.map(w => (
        <Paper key={w.id} variant="outlined" sx={{ p: 2, mb: 1, bgcolor: '#FDF8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
              <Typography variant="body2" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 600, color: '#2C1810' }}>
                {w.title}
              </Typography>
              {w.epubSource && <Chip label="EPUB" size="small" sx={{ bgcolor: '#D4A843', color: '#2C1810', fontSize: 10, height: 18 }} />}
            </Box>
            <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.5 }}>
              {w.author || '未知作者'} · {Object.keys(w.chapters || {}).length} 章
              · 创建于 {new Date(w.lastEdited).toLocaleString('zh-CN')}
            </Typography>
          </Box>
          <Button size="small" color="error" startIcon={<DeleteIcon />}
            onClick={() => handleTrash(w.id)}
            sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 12, flexShrink: 0 }}>
            删除
          </Button>
        </Paper>
      ))}
    </Box>
  )
}

// ============================================================
// Trash / Recycle Bin Tab
// ============================================================
function TrashTab() {
  const { getTrash, restoreWork, purgeWork } = useAdmin()
  const { getAnnotationTrash, restoreAnnotationTrash, purgeAnnotationTrash, getWork } = useApp()
  const [trash, setTrash] = useState(() => getTrash())
  const [annoTrash, setAnnoTrash] = useState([])
  const [trashTab, setTrashTab] = useState(0)

  const refresh = () => setTrash(getTrash())
  const refreshAnnos = useCallback(() => {
    setAnnoTrash(getAnnotationTrash().sort((a, b) => (b.trashedAt || 0) - (a.trashedAt || 0)))
  }, [getAnnotationTrash])

  useEffect(() => { refreshAnnos() }, [refreshAnnos])

  const formatTime = (ts) => {
    if (!ts) return ''
    const d = new Date(ts)
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`
  }

  const truncate = (text, len = 80) => {
    if (!text) return ''
    return text.length > len ? text.slice(0, len) + '...' : text
  }

  const handleRestore = (workId) => {
    if (restoreWork(workId)) refresh()
  }

  const handlePurge = (workId) => {
    const w = trash.find(t => t.id === workId)
    if (!window.confirm(`彻底删除「${w?.title}」？此操作不可恢复。`)) return
    purgeWork(workId)
    refresh()
  }

  const handlePurgeAll = () => {
    if (!window.confirm('彻底清空著作回收站？此操作不可恢复。')) return
    trash.forEach(w => purgeWork(w.id))
    refresh()
  }

  const handleRestoreAnno = (id) => {
    if (restoreAnnotationTrash(id)) refreshAnnos()
  }

  const handlePurgeAnno = (id) => {
    const a = annoTrash.find(t => t.id === id)
    if (!window.confirm(`彻底删除批注？此操作不可恢复。`)) return
    purgeAnnotationTrash(id)
    refreshAnnos()
  }

  const handlePurgeAllAnnos = () => {
    if (!window.confirm('彻底清空批注回收站？此操作不可恢复。')) return
    annoTrash.forEach(a => purgeAnnotationTrash(a.id))
    refreshAnnos()
  }

  return (
    <Box>
      <Tabs value={trashTab} onChange={(_, v) => setTrashTab(v)}
        sx={{
          mb: 2, borderBottom: 1, borderColor: 'divider',
          '& .MuiTab-root': { fontFamily: '"Noto Serif SC", serif', textTransform: 'none', fontSize: 13, minHeight: 40 },
          '& .Mui-selected': { color: '#C41E3A' },
          '& .MuiTabs-indicator': { bgcolor: '#C41E3A' },
        }}>
        <Tab label={`著作回收站 (${trash.length})`} />
        <Tab label={`批注回收站 (${annoTrash.length})`} />
      </Tabs>

      {trashTab === 0 && (
        <>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="subtitle1" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', fontWeight: 600 }}>
              已删除的著作
            </Typography>
            {trash.length > 0 && (
              <Button size="small" onClick={handlePurgeAll} color="error" startIcon={<DeleteForeverIcon />}
                sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 12 }}>清空</Button>
            )}
          </Box>

          {trash.length === 0 ? (
            <Paper variant="outlined" sx={{ p: 4, textAlign: 'center', bgcolor: '#FDF8F0' }}>
              <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.4 }}>
                回收站为空
              </Typography>
            </Paper>
          ) : (
            trash.map(w => (
              <Paper key={w.id} variant="outlined" sx={{ p: 2, mb: 1, bgcolor: '#FDF8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box>
                  <Typography variant="body2" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 600, color: '#2C1810' }}>
                    {w.title}
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.5 }}>
                    {w.author || '未知作者'} · {Object.keys(w.chapters || {}).length} 章
                    · 删除于 {formatTime(w.trashedAt)}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 0.5 }}>
                  <Button size="small" onClick={() => handleRestore(w.id)} startIcon={<RestoreIcon />}
                    sx={{ color: '#C41E3A', fontFamily: '"Noto Serif SC", serif', fontSize: 12 }}>恢复</Button>
                  <Button size="small" onClick={() => handlePurge(w.id)} startIcon={<DeleteForeverIcon />}
                    sx={{ color: '#999', fontFamily: '"Noto Serif SC", serif', fontSize: 12 }}>彻底删除</Button>
                </Box>
              </Paper>
            ))
          )}
        </>
      )}

      {trashTab === 1 && (
        <>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="subtitle1" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', fontWeight: 600 }}>
              已删除的批注
            </Typography>
            {annoTrash.length > 0 && (
              <Button size="small" onClick={handlePurgeAllAnnos} color="error" startIcon={<DeleteForeverIcon />}
                sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 12 }}>清空</Button>
            )}
          </Box>

          {annoTrash.length === 0 ? (
            <Paper variant="outlined" sx={{ p: 4, textAlign: 'center', bgcolor: '#FDF8F0' }}>
              <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.4 }}>
                回收站为空
              </Typography>
            </Paper>
          ) : (
            annoTrash.map(a => {
              const work = getWork(a.workId)
              return (
                <Paper key={a.id} variant="outlined" sx={{ p: 2, mb: 1, bgcolor: '#FDF8F0' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <Box sx={{ flex: 1 }}>
                      <Typography variant="body2" sx={{
                        fontFamily: '"Noto Serif SC", serif', color: '#2C1810',
                        bgcolor: 'rgba(196,30,58,0.05)', p: 1, borderRadius: 1,
                        mb: 1, fontStyle: 'italic', lineHeight: 1.5, fontSize: 13
                      }}>
                        {truncate(a.selectedText || a.comment || '无内容', 100)}
                      </Typography>
                      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                        {work && (
                          <Chip icon={<AutoStoriesIcon sx={{ fontSize: 14 }} />} label={work.title}
                            size="small" sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 11, height: 24 }} />
                        )}
                        {(a.tags || []).map(t => (
                          <Chip key={t} label={t} size="small" variant="outlined"
                            sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 10, height: 22 }} />
                        ))}
                      </Box>
                      <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.5, display: 'block', mt: 0.5 }}>
                        删除于 {formatTime(a.trashedAt)}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', gap: 0.5, ml: 1, flexShrink: 0 }}>
                      <Button size="small" onClick={() => handleRestoreAnno(a.id)} startIcon={<RestoreIcon />}
                        sx={{ color: '#C41E3A', fontFamily: '"Noto Serif SC", serif', fontSize: 12 }}>恢复</Button>
                      <Button size="small" onClick={() => handlePurgeAnno(a.id)} startIcon={<DeleteForeverIcon />}
                        sx={{ color: '#999', fontFamily: '"Noto Serif SC", serif', fontSize: 12 }}>彻底删除</Button>
                    </Box>
                  </Box>
                </Paper>
              )
            })
          )}
        </>
      )}
    </Box>
  )
}

// ============================================================
// Admin Login
// ============================================================
function AdminLogin({ onLogin }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = (e) => {
    e.preventDefault()
    setError('')
    if (password === ADMIN_PASSWORD) {
      onLogin()
    } else {
      setError('密码错误')
    }
  }

  return (
    <Box sx={{ maxWidth: 400, mx: 'auto', mt: 8, p: 4 }}>
      <Typography variant="h5" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: 2, fontWeight: 700, textAlign: 'center' }}>
        管理后台
      </Typography>
      <Typography variant="body2" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', mb: 3, textAlign: 'center', opacity: 0.7 }}>
        请输入管理员密码
      </Typography>
      <form onSubmit={handleSubmit}>
        <TextField fullWidth label="密码" type="password" value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus
          sx={{ mb: 2, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }} />
        {error && <Alert severity="error" sx={{ mb: 2, fontFamily: '"Noto Serif SC", serif' }}>{error}</Alert>}
        <Button type="submit" fullWidth variant="contained"
          sx={{ bgcolor: '#C41E3A', fontFamily: '"Noto Serif SC", serif', py: 1.2, '&:hover': { bgcolor: '#8B0000' } }}>
          进入管理后台
        </Button>
      </form>
    </Box>
  )
}

// ============================================================
// Main Admin Page
// ============================================================
export default function AdminPage() {
  const [loggedIn, setLoggedIn] = useState(false)
  const [tab, setTab] = useState(0)

  if (!loggedIn) {
    return <AdminLogin onLogin={() => setLoggedIn(true)} />
  }

  return (
    <Box sx={{ maxWidth: 900, mx: 'auto', px: 3, py: 4 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', fontWeight: 700 }}>
          管理后台
        </Typography>
        <Button size="small" onClick={() => setLoggedIn(false)} startIcon={<LogoutIcon />}
          sx={{ color: '#999', fontFamily: '"Noto Serif SC", serif' }}>
          退出
        </Button>
      </Box>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} centered
        sx={{ mb: 3, '& .MuiTab-root': { fontFamily: '"Noto Serif SC", serif', color: '#8B0000' },
          '& .Mui-selected': { color: '#C41E3A' },
          '& .MuiTabs-indicator': { bgcolor: '#C41E3A' } }}>
        <Tab label="EPUB 导入" />
        <Tab label="著作管理" />
        <Tab label="回收站" icon={<RestoreFromTrashIcon fontSize="small" />} iconPosition="start" />
      </Tabs>

      {tab === 0 && <EpubImportTab />}
      {tab === 1 && <WorksManageTab />}
      {tab === 2 && <TrashTab />}
    </Box>
  )
}
