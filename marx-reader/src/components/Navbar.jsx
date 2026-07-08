import React, { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  AppBar, Toolbar, Typography, IconButton, Drawer, List, ListItemButton,
  ListItemIcon, ListItemText, Box, Avatar, Menu, MenuItem, Divider,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField, Button,
  DialogContentText, Alert, CircularProgress,
} from '@mui/material'
import MenuIcon from '@mui/icons-material/Menu'
import HomeIcon from '@mui/icons-material/Home'
import LibraryBooksIcon from '@mui/icons-material/LibraryBooks'
import ForumIcon from '@mui/icons-material/Forum'
import SearchIcon from '@mui/icons-material/Search'
import LoginIcon from '@mui/icons-material/Login'
import LogoutIcon from '@mui/icons-material/Logout'
import NotesIcon from '@mui/icons-material/Notes'
import BarChartIcon from '@mui/icons-material/BarChart'
import SettingsIcon from '@mui/icons-material/Settings'
import CloudIcon from '@mui/icons-material/Cloud'
import SyncIcon from '@mui/icons-material/Sync'
import { useApp } from '../store/AppContext'
import { useAuth } from '../store/AuthContext'
import * as gistSync from '../services/gistSync'

const navItems = [
  { path: '/', label: '首页', icon: <HomeIcon /> },
  { path: '/library', label: '书库', icon: <LibraryBooksIcon /> },
  { path: '/annotations', label: '批注', icon: <NotesIcon /> },
  { path: '/discuss', label: '讨论', icon: <ForumIcon /> },
  { path: '/stats', label: '统计', icon: <BarChartIcon /> },
]

const adminItem = { path: '/admin', label: '管理后台', icon: <SettingsIcon /> }

export default function Navbar() {
  const { displayName, gistSyncStatus, syncPullAndMerge } = useApp()
  const { currentUser, logout, updateNickname } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [anchorEl, setAnchorEl] = useState(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [nameInput, setNameInput] = useState(currentUser?.nickname || '')

  const [syncOpen, setSyncOpen] = useState(false)
  const [syncToken, setSyncToken] = useState('')
  const [syncChecking, setSyncChecking] = useState(false)
  const [syncError, setSyncError] = useState('')
  const [localStatus, setLocalStatus] = useState(gistSyncStatus)
  const [localSyncError, setLocalSyncError] = useState('')

  const handleQuickPull = async () => {
    const config = gistSync.getSyncConfig()
    if (!config?.token) {
      setLocalStatus('disabled')
      setSyncOpen(true)
      return
    }
    if (localStatus === 'syncing') return
    setLocalStatus('syncing')
    setLocalSyncError('')
    try {
      await syncPullAndMerge()
      setLocalStatus('synced')
    } catch (e) {
      setLocalSyncError(e.message || '同步失败')
      setLocalStatus('error')
    }
  }

  const handleProfileOpen = () => {
    setNameInput(currentUser?.nickname || '')
    setProfileOpen(true)
    setAnchorEl(null)
  }

  const handleSaveProfile = () => {
    if (nameInput.trim()) {
      updateNickname(nameInput.trim())
    }
    setProfileOpen(false)
  }

  const handleLogout = () => {
    logout()
    setAnchorEl(null)
    navigate('/')
  }

  const handleSyncOpen = () => {
    const config = gistSync.getSyncConfig()
    setSyncToken(config?.token || '')
    setSyncError('')
    setLocalStatus(gistSyncStatus)
    // Already synced: show status summary instead of full input dialog
    if (gistSyncStatus === 'synced') {
      setSyncToken('')
    }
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
      <AppBar position="sticky" className="lg:hidden" sx={{ bgcolor: '#8B0000', fontFamily: '"Noto Serif SC", serif' }}>
        <Toolbar>
          <IconButton color="inherit" edge="start" onClick={() => setDrawerOpen(true)} sx={{ mr: 1 }}>
            <MenuIcon />
          </IconButton>
          <Typography variant="h6" component={Link} to="/"
            sx={{ flexGrow: 1, fontFamily: '"Noto Serif SC", serif', fontWeight: 700, color: 'white', textDecoration: 'none', letterSpacing: 2 }}>
            马克思主义经典读书馆
          </Typography>
          <Box sx={{ display: { xs: 'none', md: 'flex' }, gap: 1 }}>
            {navItems.map(item => (
              <Button key={item.path} component={Link} to={item.path}
                sx={{
                  color: 'rgba(255,255,255,0.85)',
                  fontFamily: '"Noto Serif SC", serif',
                  borderBottom: location.pathname === item.path ? '2px solid #D4A843' : '2px solid transparent',
                  borderRadius: 0,
                  '&:hover': { bgcolor: 'rgba(255,255,255,0.1)', color: '#fff' }
                }}>
                {item.label}
              </Button>
            ))}
            <IconButton color="inherit" component={Link} to="/search" title="搜索"
              sx={{ ml: 0.5 }}>
              <SearchIcon />
            </IconButton>
            <Button component={Link} to="/admin"
              sx={{
                color: location.pathname === '/admin' ? '#D4A843' : 'rgba(255,255,255,0.6)',
                fontFamily: '"Noto Serif SC", serif',
                fontSize: 12,
                '&:hover': { bgcolor: 'rgba(255,255,255,0.1)', color: '#D4A843' }
              }}>
              <SettingsIcon sx={{ fontSize: 16, mr: 0.5 }} />管理
            </Button>
          </Box>

          {currentUser ? (
            <>
              <IconButton color="inherit" onClick={handleQuickPull} title="拉取同步"
                disabled={localStatus === 'syncing'}
                sx={{ mr: 0.5 }}>
                <SyncIcon sx={{
                  color: localStatus === 'synced' ? '#4CAF50' : localStatus === 'error' ? '#ff6b6b' : 'rgba(255,255,255,0.7)',
                  fontSize: 22,
                  ...(localStatus === 'syncing' ? { animation: 'spin 1s linear infinite' } : {}),
                }} />
              </IconButton>
              <IconButton color="inherit" onClick={handleSyncOpen} title="同步设置"
                sx={{ mr: 0.5, p: 0.5 }}>
                <SettingsIcon sx={{ fontSize: 16, color: 'rgba(255,255,255,0.4)' }} />
              </IconButton>
              <IconButton color="inherit" onClick={(e) => setAnchorEl(e.currentTarget)}>
                <Avatar sx={{ bgcolor: '#D4A843', width: 32, height: 32, fontSize: 14, fontFamily: '"Noto Serif SC", serif' }}>
                  {displayName[0]}
                </Avatar>
              </IconButton>
              <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
                <MenuItem disabled>
                  <Typography variant="body2" sx={{ fontFamily: '"Noto Serif SC", serif' }}>
                    {displayName}，你好
                  </Typography>
                </MenuItem>
                <MenuItem disabled>
                  <Typography variant="caption" sx={{ color: '#2C1810', opacity: 0.5 }}>
                    {currentUser.phone}
                  </Typography>
                </MenuItem>
                <Divider />
                <MenuItem onClick={handleProfileOpen}>修改昵称</MenuItem>
                <MenuItem onClick={handleLogout}>
                  <LogoutIcon sx={{ mr: 1, fontSize: 18 }} />
                  退出登录
                </MenuItem>
              </Menu>
      <Dialog open={syncOpen} onClose={() => setSyncOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontFamily: '"Noto Serif SC", serif', color: '#2C1810' }}>GitHub Gist 云同步</DialogTitle>
        <DialogContent>
          {localStatus === 'disabled' || localStatus === 'pending' ? (
            <>
              <DialogContentText sx={{ fontFamily: '"Noto Serif SC", serif', mb: 2, color: '#2C1810', opacity: 0.7 }}>
                输入 GitHub Personal Access Token 启用云同步。Token 仅需 gist 权限。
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
                {localSyncError && (
                  <Typography variant="caption" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#C41E3A', display: 'block', mt: 0.5 }}>
                    {localSyncError}
                  </Typography>
                )}
              </Box>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                <Button onClick={handleSyncRefresh}
                  startIcon={<SyncIcon />}
                  variant="outlined" sx={{ fontFamily: '"Noto Serif SC", serif', borderColor: '#1976D2', color: '#1976D2' }}>手动同步</Button>
                <Button onClick={() => { gistSync.disableSync(); setSyncToken(''); setLocalStatus('disabled') }}
                  variant="outlined" color="error" sx={{ fontFamily: '"Noto Serif SC", serif' }}>修改设置</Button>
                <Button onClick={() => { if (window.confirm('确定清空所有本地数据和云端数据？此操作不可撤销。')) { const keys = ['marx-annotations','marx-bookmarks','marx-notes','marx-reading-history','marx-discussions','marx-reading-progress','marx-tag-meta','marx-admin-works']; keys.forEach(k => localStorage.removeItem(k)); gistSync.disableSync(); window.location.reload() } }}
                  variant="outlined" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#C41E3A', borderColor: '#C41E3A' }}>重置数据</Button>
                <Button onClick={() => setSyncOpen(false)} sx={{ fontFamily: '"Noto Serif SC", serif' }}>关闭</Button>
              </Box>
            </>
          ) : (
            <>
              <Alert severity="info" sx={{ fontFamily: '"Noto Serif SC", serif', mb: 2 }}>
                同步状态异常，请检查网络或重新设置
              </Alert>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button onClick={handleSyncRefresh} disabled={localStatus === 'syncing'}
                  startIcon={<SyncIcon />}
                  variant="outlined" sx={{ fontFamily: '"Noto Serif SC", serif', borderColor: '#1976D2', color: '#1976D2' }}>重试</Button>
                <Button onClick={handleSyncDisable} variant="outlined" color="error" sx={{ fontFamily: '"Noto Serif SC", serif' }}>关闭同步</Button>
                <Button onClick={() => setSyncOpen(false)} sx={{ fontFamily: '"Noto Serif SC", serif', ml: 'auto' }}>关闭</Button>
              </Box>
            </>
          )}
        </DialogContent>
      </Dialog>

    </>
          ) : (
            <Button component={Link} to="/auth" state={{ from: location.pathname }}
              startIcon={<LoginIcon />}
              sx={{ color: '#D4A843', fontFamily: '"Noto Serif SC", serif', borderColor: '#D4A843', ml: 1 }}>
              登录
            </Button>
          )}
        </Toolbar>
      </AppBar>

      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)}>
        <Box sx={{ width: 240, bgcolor: '#2C1810', height: '100%', color: '#F5F0E8' }}>
          <Box sx={{ p: 2, textAlign: 'center', borderBottom: '1px solid #D4A843' }}>
            <Typography variant="h6" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#D4A843' }}>
              经典读书馆
            </Typography>
            {currentUser && (
              <Typography variant="body2" sx={{ fontFamily: '"Noto Serif SC", serif', color: '#F5F0E8', mt: 1 }}>
                {displayName}
              </Typography>
            )}
          </Box>
          <List>
            {navItems.map(item => (
              <ListItemButton key={item.path} component={Link} to={item.path}
                onClick={() => setDrawerOpen(false)}
                selected={location.pathname === item.path}
                sx={{
                  '&.Mui-selected': { bgcolor: '#C41E3A', '&:hover': { bgcolor: '#C41E3A' } },
                  '&:hover': { bgcolor: 'rgba(196,30,58,0.3)' }
                }}>
                <ListItemIcon sx={{ color: '#D4A843' }}>{item.icon}</ListItemIcon>
                <ListItemText primary={item.label} sx={{ '& .MuiListItemText-primary': { fontFamily: '"Noto Serif SC", serif', color: '#F5F0E8' } }} />
              </ListItemButton>
            ))}
            <Divider sx={{ borderColor: 'rgba(212,168,67,0.3)', my: 1 }} />
            <ListItemButton component={Link} to="/search" onClick={() => setDrawerOpen(false)}
              selected={location.pathname === '/search'}
              sx={{
                '&.Mui-selected': { bgcolor: '#C41E3A', '&:hover': { bgcolor: '#C41E3A' } },
                '&:hover': { bgcolor: 'rgba(196,30,58,0.3)' }
              }}>
              <ListItemIcon sx={{ color: '#D4A843' }}><SearchIcon /></ListItemIcon>
              <ListItemText primary="搜索" sx={{ '& .MuiListItemText-primary': { fontFamily: '"Noto Serif SC", serif', color: '#F5F0E8' } }} />
            </ListItemButton>
            <ListItemButton component={Link} to="/admin" onClick={() => setDrawerOpen(false)}
              selected={location.pathname === '/admin'}
              sx={{
                '&.Mui-selected': { bgcolor: '#C41E3A', '&:hover': { bgcolor: '#C41E3A' } },
                '&:hover': { bgcolor: 'rgba(196,30,58,0.3)' }
              }}>
              <ListItemIcon sx={{ color: '#D4A843' }}><SettingsIcon /></ListItemIcon>
              <ListItemText primary="管理后台" sx={{ '& .MuiListItemText-primary': { fontFamily: '"Noto Serif SC", serif', color: '#F5F0E8' } }} />
            </ListItemButton>
            <Divider sx={{ borderColor: 'rgba(212,168,67,0.3)', my: 1 }} />
            <ListItemButton onClick={() => { setDrawerOpen(false); handleSyncOpen() }}
              sx={{ '&:hover': { bgcolor: 'rgba(33,150,243,0.3)' } }}>
              <ListItemIcon sx={{ color: localStatus === 'synced' ? '#4CAF50' : 'rgba(212,168,67,0.6)' }}>
                <CloudIcon />
              </ListItemIcon>
              <ListItemText
                primary={localStatus === 'synced' ? '已同步' : '云同步'}
                sx={{ '& .MuiListItemText-primary': { fontFamily: '"Noto Serif SC", serif', color: '#F5F0E8', fontSize: 14 } }} />
            </ListItemButton>
            {currentUser ? (
              <ListItemButton onClick={handleLogout}>
                <ListItemIcon sx={{ color: '#D4A843' }}><LogoutIcon /></ListItemIcon>
                <ListItemText primary="退出登录" sx={{ '& .MuiListItemText-primary': { fontFamily: '"Noto Serif SC", serif', color: '#F5F0E8' } }} />
              </ListItemButton>
            ) : (
              <ListItemButton component={Link} to="/auth" state={{ from: location.pathname }}
                onClick={() => setDrawerOpen(false)}>
                <ListItemIcon sx={{ color: '#D4A843' }}><LoginIcon /></ListItemIcon>
                <ListItemText primary="登录 / 注册" sx={{ '& .MuiListItemText-primary': { fontFamily: '"Noto Serif SC", serif', color: '#F5F0E8' } }} />
              </ListItemButton>
            )}
          </List>
        </Box>
      </Drawer>

      <Dialog open={profileOpen} onClose={() => setProfileOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontFamily: '"Noto Serif SC", serif' }}>修改昵称</DialogTitle>
        <DialogContent>
          <TextField autoFocus fullWidth margin="dense" label="请输入昵称"
            value={nameInput} onChange={(e) => setNameInput(e.target.value)}
            sx={{ fontFamily: '"Noto Serif SC", serif' }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setProfileOpen(false)}>取消</Button>
          <Button onClick={handleSaveProfile} variant="contained" sx={{ bgcolor: '#C41E3A', '&:hover': { bgcolor: '#8B0000' } }}>
            保存
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
