import React from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { List, ListItemButton, ListItemIcon, ListItemText, Box, Typography, Avatar, Divider, Dialog, DialogTitle, DialogContent, DialogContentText, TextField, DialogActions, Button, CircularProgress, Alert, IconButton } from '@mui/material'
import HomeIcon from '@mui/icons-material/Home'
import LibraryBooksIcon from '@mui/icons-material/LibraryBooks'
import NotesIcon from '@mui/icons-material/Notes'
import ForumIcon from '@mui/icons-material/Forum'
import BarChartIcon from '@mui/icons-material/BarChart'
import SearchIcon from '@mui/icons-material/Search'
import SettingsIcon from '@mui/icons-material/Settings'
import LoginIcon from '@mui/icons-material/Login'
import LogoutIcon from '@mui/icons-material/Logout'
import LockOpenIcon from '@mui/icons-material/LockOpen'
import LockIcon from '@mui/icons-material/Lock'
import DeleteIcon from '@mui/icons-material/Delete'
import CloudIcon from '@mui/icons-material/Cloud'
import SyncIcon from '@mui/icons-material/Sync'
import { useApp } from '../store/AppContext'
import { useAuth } from '../store/AuthContext'
import { useAdmin } from '../store/AdminContext'
import * as gistSync from '../services/gistSync'

const navItems = [
  { path: '/', label: '首页', icon: <HomeIcon /> },
  { path: '/library', label: '书库', icon: <LibraryBooksIcon /> },
  { path: '/annotations', label: '批注', icon: <NotesIcon /> },
  { path: '/discuss', label: '讨论', icon: <ForumIcon /> },
  { path: '/stats', label: '统计', icon: <BarChartIcon /> },
]

function DesktopSidebar() {
  const { displayName, gistSyncStatus, gistSyncError, syncPullAndMerge } = useApp()
  const { currentUser, logout } = useAuth()
  const { adminMode, setAdminMode } = useAdmin()
  const location = useLocation()
  const navigate = useNavigate()
  const [pwOpen, setPwOpen] = React.useState(false)
  const [pwInput, setPwInput] = React.useState('')
  const [pwError, setPwError] = React.useState(false)
  const [syncOpen, setSyncOpen] = React.useState(false)
  const [syncToken, setSyncToken] = React.useState('')
  const [syncChecking, setSyncChecking] = React.useState(false)
  const [syncError, setSyncError] = React.useState('')
  const [localStatus, setLocalStatus] = React.useState(gistSyncStatus)
  const [lastPullInfo, setLastPullInfo] = React.useState(() => {
    const c = gistSync.getSyncConfig()
    return c?.lastSyncedAt ? new Date(c.lastSyncedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : null
  })

  const handleQuickPull = async () => {
    setLocalStatus('syncing')
    try {
      await syncPullAndMerge()
      setLocalStatus('synced')
      const c = gistSync.getSyncConfig()
      if (c?.lastSyncedAt) {
        setLastPullInfo(new Date(c.lastSyncedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }))
      }
    } catch {
      setLocalStatus('error')
    }
  }

  const handlePwSubmit = () => {
    if (pwInput === 'admin') {
      setAdminMode(true)
      setPwOpen(false)
      setPwInput('')
      setPwError(false)
    } else {
      setPwError(true)
    }
  }

  const handleExitAdmin = () => {
    setAdminMode(false)
    setPwOpen(false)
    setPwInput('')
    setPwError(false)
  }

  const handleSyncOpen = () => {
    const config = gistSync.getSyncConfig()
    setSyncToken(config?.token || '')
    setSyncError('')
    setLocalStatus(gistSyncStatus)
    setSyncOpen(true)
  }

  const handleSyncEnable = async () => {
    if (!syncToken.trim()) {
      setSyncError('请输入 GitHub Token')
      return
    }
    setSyncChecking(true)
    setSyncError('')
    try {
      const valid = await gistSync.checkToken(syncToken.trim())
      if (!valid) {
        setSyncError('Token 无效，请检查后重试')
        setSyncChecking(false)
        return
      }
      const result = await gistSync.setupSync(syncToken.trim())
      setLocalStatus('syncing')
      if (result.isNew) {
        await gistSync.pushFullData()
        setLocalStatus('synced')
      } else {
        await syncPullAndMerge()
        setLocalStatus('synced')
      }
    } catch (e) {
      setSyncError(e.message || '连接失败')
    }
    setSyncChecking(false)
  }

  const handleSyncDisable = () => {
    gistSync.disableSync()
    setLocalStatus('disabled')
    setSyncToken('')
  }

  const handleSyncRefresh = async () => {
    setLocalStatus('syncing')
    setSyncError('')
    try {
      await syncPullAndMerge()
      setLocalStatus('synced')
    } catch (e) {
      setSyncError(e.message || '同步失败')
      setLocalStatus('error')
    }
  }

  return (
    <>
    <aside className="w-[240px] flex-shrink-0 min-h-screen bg-[#2C1810] text-[#F5F0E8] flex flex-col sticky top-0 border-r border-[#1a0e08] shadow-[2px_0_12px_rgba(0,0,0,0.3)] z-10">
      <Box sx={{ p: 3, textAlign: 'center', borderBottom: '1px solid rgba(212,168,67,0.2)', position: 'relative' }}>
        <Box sx={{
          position: 'absolute', bottom: -1, left: '20%', width: '60%', height: 2,
          background: 'linear-gradient(90deg, transparent, #D4A843, transparent)',
        }} />
        <Typography component={Link} to="/"
          sx={{
            fontFamily: '"Noto Serif SC", serif', fontWeight: 800, fontSize: 19,
            color: '#D4A843', textDecoration: 'none', letterSpacing: 3,
            lineHeight: 1.4,
          }}>
          马克思主义<br />经典读书馆
        </Typography>
        {currentUser && (
          <Box sx={{ mt: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
            <Avatar sx={{ bgcolor: '#D4A843', width: 28, height: 28, fontSize: 12, fontFamily: '"Noto Serif SC", serif' }}>
              {displayName[0]}
            </Avatar>
            <Typography sx={{ fontFamily: '"Noto Serif SC", serif', fontSize: 12, color: '#F5F0E8' }}>
              {displayName}
            </Typography>
          </Box>
        )}
      </Box>

      <List sx={{ flex: 1, pt: 1 }}>
        {navItems.map(item => (
          <ListItemButton key={item.path} component={Link} to={item.path}
            selected={location.pathname === item.path}
            sx={{
              mx: 1, borderRadius: 1, mb: 0.5, transition: 'all 0.15s',
              '&.Mui-selected': { bgcolor: '#C41E3A', '&:hover': { bgcolor: '#C41E3A' } },
              '&:hover': { bgcolor: 'rgba(196,30,58,0.4)' },
            }}>
            <ListItemIcon sx={{ color: location.pathname === item.path ? '#D4A843' : 'rgba(255,255,255,0.6)', minWidth: 36 }}>
              {item.icon}
            </ListItemIcon>
            <ListItemText primary={item.label}
              sx={{
                '& .MuiListItemText-primary': {
                  fontFamily: '"Noto Serif SC", serif', fontSize: 14,
                  color: location.pathname === item.path ? '#F5F0E8' : 'rgba(255,255,255,0.75)',
                }
              }} />
          </ListItemButton>
        ))}
        <Divider sx={{ borderColor: 'rgba(212,168,67,0.2)', my: 1, mx: 1 }} />
        <ListItemButton component={Link} to="/search"
          selected={location.pathname === '/search'}
          sx={{
            mx: 1, borderRadius: 1, mb: 0.5,
            '&.Mui-selected': { bgcolor: '#C41E3A', '&:hover': { bgcolor: '#C41E3A' } },
            '&:hover': { bgcolor: 'rgba(196,30,58,0.4)' },
          }}>
          <ListItemIcon sx={{ color: 'rgba(255,255,255,0.6)', minWidth: 36 }}>
            <SearchIcon />
          </ListItemIcon>
          <ListItemText primary="搜索" sx={{ '& .MuiListItemText-primary': { fontFamily: '"Noto Serif SC", serif', fontSize: 14, color: 'rgba(255,255,255,0.75)' } }} />
        </ListItemButton>
        <ListItemButton component={Link} to="/admin"
          selected={location.pathname === '/admin'}
          sx={{
            mx: 1, borderRadius: 1, mb: 0.5,
            '&.Mui-selected': { bgcolor: '#C41E3A', '&:hover': { bgcolor: '#C41E3A' } },
            '&:hover': { bgcolor: 'rgba(196,30,58,0.4)' },
          }}>
          <ListItemIcon sx={{ color: 'rgba(255,255,255,0.6)', minWidth: 36 }}>
            <SettingsIcon />
          </ListItemIcon>
          <ListItemText primary="管理后台" sx={{ '& .MuiListItemText-primary': { fontFamily: '"Noto Serif SC", serif', fontSize: 14, color: 'rgba(255,255,255,0.75)' } }} />
        </ListItemButton>
        <ListItemButton component={Link} to="/trash"
          selected={location.pathname === '/trash'}
          sx={{
            mx: 1, borderRadius: 1, mb: 0.5,
            '&.Mui-selected': { bgcolor: '#C41E3A', '&:hover': { bgcolor: '#C41E3A' } },
            '&:hover': { bgcolor: 'rgba(196,30,58,0.4)' },
          }}>
          <ListItemIcon sx={{ color: 'rgba(255,255,255,0.6)', minWidth: 36 }}>
            <DeleteIcon />
          </ListItemIcon>
          <ListItemText primary="回收站" sx={{ '& .MuiListItemText-primary': { fontFamily: '"Noto Serif SC", serif', fontSize: 14, color: 'rgba(255,255,255,0.75)' } }} />
        </ListItemButton>
        <ListItemButton onClick={() => adminMode ? handleExitAdmin() : setPwOpen(true)}
          sx={{
            mx: 1, borderRadius: 1, mb: 0.5,
            '&:hover': { bgcolor: adminMode ? 'rgba(196,30,58,0.6)' : 'rgba(76,175,80,0.4)' },
          }}>
          <ListItemIcon sx={{ color: adminMode ? '#ff6b6b' : 'rgba(255,255,255,0.4)', minWidth: 36 }}>
            {adminMode ? <LockOpenIcon /> : <LockIcon />}
          </ListItemIcon>
          <ListItemText
            primary={adminMode ? '退出管理' : '管理员'}
            sx={{
              '& .MuiListItemText-primary': {
                fontFamily: '"Noto Serif SC", serif', fontSize: 13,
                color: adminMode ? '#ff6b6b' : 'rgba(255,255,255,0.5)',
              }
            }} />
        </ListItemButton>
      </List>

      <Box sx={{ p: 1.5, borderTop: '1px solid rgba(212,168,67,0.2)' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
          <ListItemButton onClick={handleQuickPull}
            disabled={localStatus === 'disabled' || localStatus === 'syncing'}
            sx={{ flex: 1, borderRadius: 1, '&:hover': { bgcolor: 'rgba(33,150,243,0.3)' } }}>
            <ListItemIcon sx={{ color: localStatus === 'synced' ? '#4CAF50' : localStatus === 'disabled' ? 'rgba(255,255,255,0.3)' : '#FFC107', minWidth: 36 }}>
              {localStatus === 'syncing' ? <SyncIcon sx={{ animation: 'spin 1s linear infinite' }} /> : <CloudIcon />}
            </ListItemIcon>
            <ListItemText
              primary={localStatus === 'synced' ? '已同步' : localStatus === 'syncing' ? '同步中...' : localStatus === 'pending' ? '待同步' : localStatus === 'error' ? '同步失败' : '云同步'}
              secondary={gistSyncError || (lastPullInfo ? `上次: ${lastPullInfo}` : null)}
              sx={{ '& .MuiListItemText-primary': {
                fontFamily: '"Noto Serif SC", serif', fontSize: 12,
                color: localStatus === 'synced' ? '#4CAF50' : localStatus === 'disabled' ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.55)',
              }, '& .MuiListItemText-secondary': {
                fontFamily: '"Noto Serif SC", serif', fontSize: 10, color: gistSyncError ? '#ff6b6b' : 'rgba(255,255,255,0.3)',
              }}} />
          </ListItemButton>
          <IconButton size="small" onClick={handleSyncOpen}
            sx={{ color: 'rgba(255,255,255,0.4)', '&:hover': { color: '#D4A843' } }}>
            <SettingsIcon fontSize="small" />
          </IconButton>
        </Box>
        {currentUser ? (
          <ListItemButton onClick={() => { logout(); navigate('/') }}
            sx={{ borderRadius: 1, '&:hover': { bgcolor: 'rgba(196,30,58,0.4)' } }}>
            <ListItemIcon sx={{ color: 'rgba(255,255,255,0.5)', minWidth: 36 }}>
              <LogoutIcon />
            </ListItemIcon>
            <ListItemText primary="退出登录" sx={{ '& .MuiListItemText-primary': { fontFamily: '"Noto Serif SC", serif', fontSize: 13, color: 'rgba(255,255,255,0.5)' } }} />
          </ListItemButton>
        ) : (
          <ListItemButton component={Link} to="/auth" state={{ from: location.pathname }}
            sx={{ borderRadius: 1, '&:hover': { bgcolor: 'rgba(196,30,58,0.4)' } }}>
            <ListItemIcon sx={{ color: 'rgba(255,255,255,0.5)', minWidth: 36 }}>
              <LoginIcon />
            </ListItemIcon>
            <ListItemText primary="登录 / 注册" sx={{ '& .MuiListItemText-primary': { fontFamily: '"Noto Serif SC", serif', fontSize: 13, color: 'rgba(255,255,255,0.5)' } }} />
          </ListItemButton>
        )}
      </Box>
    </aside>
    <Dialog open={pwOpen} onClose={() => { setPwOpen(false); setPwError(false); setPwInput('') }}>
      <DialogTitle sx={{ fontFamily: '"Noto Serif SC", serif', color: '#8B0000' }}>管理员验证</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ fontFamily: '"Noto Serif SC", serif', mb: 2, color: '#2C1810', opacity: 0.7 }}>
          请输入管理员密码以进入管理模式
        </DialogContentText>
        <TextField
          autoFocus
          fullWidth
          type="password"
          value={pwInput}
          onChange={(e) => { setPwInput(e.target.value); setPwError(false) }}
          onKeyDown={(e) => { if (e.key === 'Enter') handlePwSubmit() }}
          error={pwError}
          helperText={pwError ? '密码错误' : ''}
          placeholder="请输入密码"
          sx={{ '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={() => { setPwOpen(false); setPwError(false); setPwInput('') }} sx={{ fontFamily: '"Noto Serif SC", serif' }}>取消</Button>
        <Button onClick={handlePwSubmit} variant="contained" sx={{ bgcolor: '#C41E3A', fontFamily: '"Noto Serif SC", serif', '&:hover': { bgcolor: '#8B0000' } }}>确认</Button>
      </DialogActions>
    </Dialog>

    {/* Cloud Sync Dialog */}
    <Dialog open={syncOpen} onClose={() => setSyncOpen(false)} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810' }}>GitHub Gist 云同步</DialogTitle>
      <DialogContent>
        {localStatus === 'disabled' || localStatus === 'pending' ? (
          <>
            <DialogContentText sx={{ fontFamily: '"Noto Serif SC", serif', mb: 2, color: '#2C1810', opacity: 0.7 }}>
              输入 GitHub Personal Access Token 启用云同步。Token 需要 gist 权限。
            </DialogContentText>
            <DialogContentText sx={{ fontFamily: '"Noto Serif SC", serif', mb: 2, fontSize: 12, color: '#2C1810', opacity: 0.5 }}>
              创建 Token：GitHub Settings → Developer settings → Personal access tokens → Tokens (classic)，勾选 gist 权限即可。
            </DialogContentText>
            <TextField
              autoFocus
              fullWidth
              value={syncToken}
              onChange={(e) => setSyncToken(e.target.value)}
              placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
              sx={{ '& .MuiInputBase-root': { fontFamily: 'monospace', fontSize: 13 } }}
            />
            {syncError && (
              <Alert severity="error" sx={{ mt: 1.5, fontFamily: '"Noto Serif SC", serif' }}>{syncError}</Alert>
            )}
            <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
              <Button onClick={() => setSyncOpen(false)} sx={{ fontFamily: '"Noto Serif SC", serif' }}>取消</Button>
              <Button onClick={handleSyncEnable} variant="contained" disabled={syncChecking}
                sx={{ bgcolor: '#1976D2', fontFamily: '"Noto Serif SC", serif', '&:hover': { bgcolor: '#1565C0' } }}>
                {syncChecking ? <CircularProgress size={18} sx={{ color: '#fff', mr: 1 }} /> : null}
                启用同步
              </Button>
            </Box>
          </>
        ) : localStatus === 'synced' ? (
          <>
            <Alert severity="success" icon={false} sx={{ fontFamily: '"Noto Serif SC", serif', mb: 2, display: 'flex', alignItems: 'center' }}>
              数据已通过 GitHub Gist 自动同步。每次操作后自动保存，打开页面自动拉取。
            </Alert>
            <Box sx={{ mb: 2 }}>
              <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.6, display: 'block' }}>
                Gist ID: {gistSync.getSyncConfig()?.gistId?.slice(-8) || '未知'}
              </Typography>
              <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810', opacity: 0.6, display: 'block' }}>
                上次同步: {lastPullInfo || '从未'}
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button onClick={handleSyncRefresh}
                startIcon={<SyncIcon />}
                variant="outlined" sx={{ fontFamily: '"Noto Serif SC", serif', borderColor: '#1976D2', color: '#1976D2' }}>
                手动同步
              </Button>
              <Button onClick={handleSyncDisable}
                variant="outlined" color="error" sx={{ fontFamily: '"Noto Serif SC", serif' }}>
                修改设置
              </Button>
              <Button onClick={() => setSyncOpen(false)}
                sx={{ fontFamily: '"Noto Serif SC", serif', ml: 'auto' }}>
                关闭
              </Button>
            </Box>
          </>
        ) : (
          <>
            <Alert severity="info" sx={{ fontFamily: '"Noto Serif SC", serif', mb: 2 }}>
              同步状态异常，请检查网络或重新设置
            </Alert>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              <Button onClick={handleSyncRefresh}
                startIcon={<SyncIcon />}
                variant="outlined" sx={{ fontFamily: '"Noto Serif SC", serif', borderColor: '#1976D2', color: '#1976D2' }}>手动同步</Button>
              <Button onClick={handleSyncDisable}
                variant="outlined" color="error" sx={{ fontFamily: '"Noto Serif SC", serif' }}>修改设置</Button>
              <Button onClick={() => { if (window.confirm('确定清空所有本地数据和云端数据？此操作不可撤销。')) { const keys = ['marx-annotations','marx-bookmarks','marx-notes','marx-reading-history','marx-discussions','marx-reading-progress','marx-tag-meta','marx-admin-works']; keys.forEach(k => localStorage.removeItem(k)); gistSync.disableSync(); window.location.reload() } }}
                variant="outlined" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#C41E3A', borderColor: '#C41E3A' }}>重置数据</Button>
              <Button onClick={() => setSyncOpen(false)}
                sx={{ fontFamily: '"Noto Serif SC", serif' }}>
                关闭
              </Button>
            </Box>
          </>
        )}
      </DialogContent>
    </Dialog>

    </>
  )
}

export default function Layout({ children }) {
  return (
    <div className="min-h-screen bg-marx-warm lg:flex">
      <div className="hidden lg:block">
        <DesktopSidebar />
      </div>
      <div className="lg:flex-1 lg:min-w-0">
        {children}
        <footer className="bg-marx-ink text-marx-paper py-8 mt-16">
          <div className="max-w-6xl mx-auto px-4 lg:max-w-[80rem] lg:px-12 text-center">
            <p className="font-serif text-marx-gold text-lg mb-2">马克思主义经典读书馆</p>
            <p className="text-sm text-marx-dim">
              全世界无产者，联合起来！
            </p>
          </div>
        </footer>
      </div>
    </div>
  )
}
