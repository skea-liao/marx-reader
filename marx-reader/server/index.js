import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.join(__dirname, 'data')
const PORT = 3001

const DIST_DIR = path.join(__dirname, '..', 'dist')

const app = express()
app.use(express.json({ limit: '10mb' }))

app.use(express.static(DIST_DIR))

function readJSON(filename) {
  const filePath = path.join(DATA_DIR, filename)
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'))
    }
  } catch {
    // file corrupted or unreadable, return null
  }
  return null
}

function writeJSON(filename, data) {
  const filePath = path.join(DATA_DIR, filename)
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8')
}

// ================ Auth ================

function getUsers() {
  return readJSON('users.json') || []
}

function saveUsers(users) {
  writeJSON('users.json', users)
}

app.post('/api/auth/register', (req, res) => {
  const { phone, password, nickname } = req.body || {}
  if (!phone || !password) {
    return res.status(400).json({ error: '手机号和密码不能为空' })
  }
  const users = getUsers()
  if (users.find(u => u.phone === phone)) {
    return res.status(409).json({ error: '该手机号已注册' })
  }
  const user = {
    id: Date.now().toString(),
    phone,
    password,
    nickname: nickname || '同志',
    createdAt: new Date().toISOString(),
  }
  users.push(user)
  saveUsers(users)
  res.json({ success: true, user: { id: user.id, phone: user.phone, nickname: user.nickname } })
})

app.post('/api/auth/login', (req, res) => {
  const { phone, password } = req.body || {}
  const users = getUsers()
  const user = users.find(u => u.phone === phone)
  if (!user) return res.status(401).json({ error: '手机号未注册' })
  if (user.password !== password) return res.status(401).json({ error: '密码错误' })
  res.json({ success: true, user: { id: user.id, phone: user.phone, nickname: user.nickname } })
})

// ================ Sync ================

function getUserFilePath(userId) {
  return `user_${userId}.json`
}

function getUserData(userId) {
  return readJSON(getUserFilePath(userId)) || { annotations: [], bookmarks: [], notes: [], history: [] }
}

function saveUserData(userId, data) {
  writeJSON(getUserFilePath(userId), data)
}

app.get('/api/sync/pull', (req, res) => {
  const userId = req.query.userId
  if (!userId) return res.status(400).json({ error: 'userId required' })
  const data = getUserData(userId)
  res.json({ data, serverTime: new Date().toISOString() })
})

app.post('/api/sync/push', (req, res) => {
  const { userId, data } = req.body || {}
  if (!userId || !data) return res.status(400).json({ error: 'userId and data required' })

  const existing = getUserData(userId)

  const mergeLists = (existingList, newList, key = 'id') => {
    const map = new Map()
    existingList.forEach(item => map.set(item[key], item))
    newList.forEach(item => { map.set(item[key], item) })
    return Array.from(map.values())
  }

  const merged = {
    annotations: mergeLists(existing.annotations || [], data.annotations || []),
    bookmarks: mergeLists(existing.bookmarks || [], data.bookmarks || [], 'workId'),
    notes: mergeLists(existing.notes || [], data.notes || []),
    history: (data.history || []).length > 0 ? data.history : (existing.history || []),
    lastSyncedAt: new Date().toISOString(),
  }

  saveUserData(userId, merged)
  res.json({ success: true, serverTime: new Date().toISOString() })
})

app.use((req, res) => {
  if (!req.path.startsWith('/api')) {
    const indexPath = path.join(DIST_DIR, 'index.html')
    if (fs.existsSync(indexPath)) {
      return res.sendFile(indexPath)
    }
  }
  res.status(404).json({ error: 'Not found' })
})

app.listen(PORT, () => {
  console.log(`Marx Reader Server running on http://localhost:${PORT}`)
})
