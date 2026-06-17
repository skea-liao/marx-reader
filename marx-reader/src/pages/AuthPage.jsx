import React, { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Card, CardContent, Typography, TextField, Button, Box, Alert, Tab, Tabs } from '@mui/material'
import { useAuth } from '../store/AuthContext'

export default function AuthPage() {
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from || '/'

  const [tab, setTab] = useState(0)
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [nickname, setNickname] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = (e) => {
    e.preventDefault()
    setError('')

    if (!/^1[3-9]\d{9}$/.test(phone)) {
      setError('请输入有效的11位手机号')
      return
    }
    if (password.length < 4) {
      setError('密码至少4位')
      return
    }
    if (tab === 1 && !nickname.trim()) {
      setError('请输入昵称')
      return
    }

    setLoading(true)
    const result = tab === 0
      ? login(phone, password)
      : register(phone, password, nickname.trim())

    if (result.success) {
      navigate(from, { replace: true })
    } else {
      setError(result.error)
    }
    setLoading(false)
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4"
      style={{
        background: 'linear-gradient(135deg, #2C1810 0%, #8B0000 40%, #C41E3A 100%)',
      }}>
      <Card sx={{ maxWidth: 420, width: '100%', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{
          background: 'linear-gradient(135deg, #8B0000, #C41E3A)',
          padding: '24px',
          textAlign: 'center',
        }}>
          <Typography variant="h5" sx={{ fontFamily: '"Noto Serif SC", serif', fontWeight: 900, color: '#D4A843', letterSpacing: 2 }}>
            马克思主义经典读书馆
          </Typography>
        </div>

        <Tabs value={tab} onChange={(_, v) => { setTab(v); setError('') }}
          variant="fullWidth"
          sx={{
            '& .MuiTab-root': { fontFamily: '"Noto Serif SC", serif', fontSize: 15 },
            '& .Mui-selected': { color: '#C41E3A' },
            '& .MuiTabs-indicator': { bgcolor: '#C41E3A' },
          }}>
          <Tab label="登录" />
          <Tab label="注册" />
        </Tabs>

        <CardContent sx={{ p: 3 }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2, fontFamily: '"Noto Serif SC", serif' }}>
              {error}
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit}>
            <TextField fullWidth label="手机号" value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="请输入11位手机号"
              sx={{ mb: 2, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }}
              inputProps={{ maxLength: 11 }}
              autoFocus />

            <TextField fullWidth label="密码" type="password" value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={tab === 1 ? '请设置密码（至少4位）' : '请输入密码'}
              sx={{ mb: 2, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }} />

            {tab === 1 && (
              <TextField fullWidth label="昵称" value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="给自己取个昵称吧"
                sx={{ mb: 3, '& .MuiInputBase-root': { fontFamily: '"Noto Serif SC", serif' } }} />
            )}

            <Button type="submit" variant="contained" fullWidth size="large"
              disabled={loading}
              sx={{
                mt: tab === 0 ? 1 : 0,
                py: 1.5,
                bgcolor: '#C41E3A',
                fontFamily: '"Noto Serif SC", serif',
                fontSize: 16,
                fontWeight: 700,
                '&:hover': { bgcolor: '#8B0000' }
              }}>
              {tab === 0 ? '登录' : '注册并登录'}
            </Button>
          </Box>
        </CardContent>
      </Card>
    </div>
  )
}
