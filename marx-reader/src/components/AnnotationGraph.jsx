import React, { useMemo, useState } from 'react'
import { Typography, Box, Tooltip } from '@mui/material'
import HubIcon from '@mui/icons-material/Hub'

const COLORS = [
  '#C41E3A', '#D4A843', '#2196F3', '#4CAF50', '#9C27B0',
  '#FF9800', '#00BCD4', '#E91E63', '#3F51B5', '#009688',
]

export default function AnnotationGraph({ linkedPairs, annotations, getWork, onNodeClick }) {
  const [hoveredNode, setHoveredNode] = useState(null)

  const graphData = useMemo(() => {
    if (linkedPairs.length === 0) return null

    const nodeMap = {}
    const edges = []

    linkedPairs.forEach((pair) => {
      if (!nodeMap[pair.a.id]) {
        nodeMap[pair.a.id] = { id: pair.a.id, label: pair.a.selectedText?.slice(0, 20) || pair.a.id.slice(-6), work: getWork(pair.a.workId)?.title || '', ann: pair.a }
      }
      if (!nodeMap[pair.b.id]) {
        nodeMap[pair.b.id] = { id: pair.b.id, label: pair.b.selectedText?.slice(0, 20) || pair.b.id.slice(-6), work: getWork(pair.b.workId)?.title || '', ann: pair.b }
      }
      edges.push({ source: pair.a.id, target: pair.b.id })
    })

    const nodes = Object.values(nodeMap)
    const workGroups = {}
    nodes.forEach(n => {
      const w = n.work
      if (!workGroups[w]) workGroups[w] = []
      workGroups[w].push(n)
    })

    const workNames = Object.keys(workGroups)
    workNames.forEach((name, i) => {
      workGroups[name].forEach(n => { n.color = COLORS[i % COLORS.length] })
    })

    const cx = 400, cy = 250, radius = 180
    nodes.forEach((n, i) => {
      const angle = (2 * Math.PI * i) / nodes.length - Math.PI / 2
      n.x = cx + radius * Math.cos(angle)
      n.y = cy + radius * Math.sin(angle)
    })

    return { nodes, edges, cx, cy }
  }, [linkedPairs, annotations])

  if (!graphData) {
    return (
      <div className="text-center py-16">
        <Typography sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.5 }}>
          还没有批注关联，在批注详情中点击「关联管理」建立关联
        </Typography>
      </div>
    )
  }

  const { nodes, edges, cx, cy } = graphData

  return (
    <div>
      <Typography variant="subtitle1" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000', mb: 1 }}>
        <HubIcon sx={{ fontSize: 18, mr: 0.5, verticalAlign: 'middle', color: '#D4A843' }} />
        批注关联网络 ({nodes.length} 个节点, {edges.length} 条连线)
      </Typography>
      <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.4, mb: 2, display: 'block' }}>
        点击节点查看详情，相同颜色表示同一著作
      </Typography>

      <Box sx={{ overflow: 'auto', border: '1px solid #E8DDD0', borderRadius: 2, bgcolor: '#FDF8F0' }}>
        <svg viewBox="0 0 800 500" style={{ width: '100%', minHeight: 400 }}>
          <defs>
            <filter id="glow">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>

          {edges.map((edge, i) => {
            const src = nodes.find(n => n.id === edge.source)
            const tgt = nodes.find(n => n.id === edge.target)
            if (!src || !tgt) return null
            const midX = (src.x + tgt.x) / 2
            const midY = (src.y + tgt.y) / 2
            return (
              <g key={i}>
                <line x1={src.x} y1={src.y} x2={tgt.x} y2={tgt.y}
                  stroke="#D4A843" strokeWidth={1} opacity={0.4} />
                <circle cx={midX} cy={midY} r={3} fill="#D4A843" opacity={0.6} />
              </g>
            )
          })}

          {nodes.map(node => {
            const isHovered = hoveredNode === node.id
            return (
              <g key={node.id}
                onClick={() => onNodeClick(node.ann)}
                onMouseEnter={() => setHoveredNode(node.id)}
                onMouseLeave={() => setHoveredNode(null)}
                style={{ cursor: 'pointer' }}>
                {isHovered && (
                  <circle cx={node.x} cy={node.y} r={22} fill="none" stroke={node.color}
                    strokeWidth={2} strokeDasharray="4 2" opacity={0.5}>
                    <animateTransform attributeName="transform" type="rotate" from={`0 ${node.x} ${node.y}`} to={`360 ${node.x} ${node.y}`} dur="8s" repeatCount="indefinite" />
                  </circle>
                )}
                <circle cx={node.x} cy={node.y} r={14} fill={node.color} opacity={isHovered ? 1 : 0.8}
                  stroke="white" strokeWidth={2} filter={isHovered ? 'url(#glow)' : undefined} />
                <text x={node.x} y={node.y + 0.5} textAnchor="middle" dominantBaseline="central"
                  fill="white" fontSize={8} fontFamily="Noto Serif SC, serif" fontWeight={600}
                  style={{ pointerEvents: 'none' }}>
                  {node.label.length > 4 ? node.label.slice(0, 4) : node.label}
                </text>
                <title>{node.work}</title>
              </g>
            )
          })}

          {hoveredNode && (() => {
            const node = nodes.find(n => n.id === hoveredNode)
            if (!node) return null
            return (
              <g style={{ pointerEvents: 'none' }}>
                <rect x={node.x + 20} y={node.y - 20} rx={4}
                  width={Math.min(node.label.length * 12 + 24, 200)}
                  height={18}
                  fill="rgba(44,24,16,0.85)" />
                <text x={node.x + 32} y={node.y - 7}
                  fill="white" fontSize={10} fontFamily="Noto Serif SC, serif">
                  {node.label}
                </text>
              </g>
            )
          })()}
        </svg>
      </Box>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mt: 3 }}>
        {Array.from(new Set(nodes.map(n => n.work))).map((work, i) => (
          <Box key={work} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: COLORS[i % COLORS.length] }} />
            <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.6, fontSize: 10 }}>
              {work}
            </Typography>
          </Box>
        ))}
      </Box>
    </div>
  )
}
