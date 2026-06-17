import React, { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  AppBar, Toolbar, Typography, IconButton, Drawer, List, ListItemButton,
  ListItemIcon, ListItemText, Box, Avatar, Menu, MenuItem, Divider,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField, Button,
} from '@mui/material'
import MenuIcon from '@mui/icons-material/Menu'
import HomeIcon from '@mui/icons-material/Home'
import LibraryBooksIcon from '@mui/icons-material/LibraryBooks'
import BookmarkIcon from '@mui/icons-material/Bookmark'
import ForumIcon from '@mui/icons-material/Forum'
import SearchIcon from '@mui/icons-material/Search'
import LoginIcon from '@mui/icons-material/Login'
import LogoutIcon from '@mui/icons-material/Logout'
import NotesIcon from '@mui/icons-material/Notes'
import SettingsIcon from '@mui/icons-material/Settings'
import { useApp } from '../store/AppContext'
import { useAuth } from '../store/AuthContext'

const navItems = [
  { path: '/', label: '首页', icon: <HomeIcon /> },
  { path: '/library', label: '书库', icon: <LibraryBooksIcon /> },
  { path: '/annotations', label: '批注', icon: <NotesIcon /> },
  { path: '/bookmarks', label: '书签', icon: <BookmarkIcon /> },
  { path: '/discuss', label: '讨论', icon: <ForumIcon /> },
  { path: '/search', label: '搜索', icon: <SearchIcon /> },
]

const adminItem = { path: '/admin', label: '管理后台', icon: <SettingsIcon /> }

export default function Navbar() {
  const { displayName } = useApp()
  const { currentUser, logout, updateNickname } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [anchorEl, setAnchorEl] = useState(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [nameInput, setNameInput] = useState(currentUser?.nickname || '')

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

  return (
    <>
      <AppBar position="sticky" sx={{ bgcolor: '#8B0000', fontFamily: '"Noto Serif SC", serif' }}>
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
            <ListItemButton component={Link} to="/admin" onClick={() => setDrawerOpen(false)}
              selected={location.pathname === '/admin'}
              sx={{
                '&.Mui-selected': { bgcolor: '#C41E3A', '&:hover': { bgcolor: '#C41E3A' } },
                '&:hover': { bgcolor: 'rgba(196,30,58,0.3)' }
              }}>
              <ListItemIcon sx={{ color: '#D4A843' }}><SettingsIcon /></ListItemIcon>
              <ListItemText primary="管理后台" sx={{ '& .MuiListItemText-primary': { fontFamily: '"Noto Serif SC", serif', color: '#F5F0E8' } }} />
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
