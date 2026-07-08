const GIST_SYNC_KEY = 'marx-gist-sync-config'
const SYNC_FILENAME = 'marx-reader-data.json'

function migrateLegacyToken(config) {
  const envToken = import.meta.env?.VITE_GIST_TOKEN
  if (envToken && config?.token && config.token !== envToken) {
    return { token: envToken, gistId: null, lastSyncedAt: null }
  }
  if (envToken && !config?.token) {
    return { ...config || {}, token: envToken }
  }
  return config
}

function loadConfig() {
  try {
    const raw = localStorage.getItem(GIST_SYNC_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    const migrated = migrateLegacyToken(parsed)
    if (migrated !== parsed) {
      localStorage.setItem(GIST_SYNC_KEY, JSON.stringify(migrated))
    }
    return migrated
  } catch {
    return null
  }
}

function saveConfig(config) {
  localStorage.setItem(GIST_SYNC_KEY, JSON.stringify(config))
}

async function githubApi(token, path, options = {}) {
  const res = await fetch(`https://api.github.com${path}`, {
    ...options,
    headers: {
      Authorization: `token ${token}`,
      Accept: 'application/vnd.github.v3+json',
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.message || `GitHub API ${res.status}`)
  }
  return res.json()
}

export function getSyncConfig() {
  return loadConfig()
}

export async function setupSync(token) {
  const existing = loadConfig() || {}
  if (existing.token === token && existing.gistId) {
    console.log('[GistSync] reusing existing config, gistId:', existing.gistId?.slice(-8))
    return { ...existing, isNew: false }
  }
  let gistId = null
  let lastSyncedAt = null
  let isNew = false
  try {
    const gists = await githubApi(token, '/gists?per_page=100&sort=updated&direction=desc')
    const matchedGists = gists.filter(g =>
      g.description === '马克思主义经典读书馆 - 用户数据同步' &&
      g.files?.[SYNC_FILENAME]
    )
    if (matchedGists.length > 0) {
      matchedGists.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
      gistId = matchedGists[0].id
      lastSyncedAt = existing.lastSyncedAt
      console.log('[GistSync] found', matchedGists.length, 'gists, using latest:', gistId?.slice(-8))
    }
  } catch (e) {
    console.warn('[GistSync] search failed:', e.message)
  }

  if (!gistId) {
    try {
      console.log('[GistSync] no gist found, creating new one')
      const gist = await githubApi(token, '/gists', {
        method: 'POST',
        body: JSON.stringify({
          description: '马克思主义经典读书馆 - 用户数据同步',
          public: false,
          files: { [SYNC_FILENAME]: { content: '{}' } },
        }),
      })
      gistId = gist.id
      isNew = true
      console.log('[GistSync] created gist:', gistId?.slice(-8))
    } catch (e) {
      console.warn('[GistSync] create failed:', e.message)
    }
  }

  const config = { token, gistId, lastSyncedAt }
  saveConfig(config)
  return { ...config, isNew }
}

export async function disableSync() {
  localStorage.removeItem(GIST_SYNC_KEY)
}

export async function pullFromGist() {
  const config = loadConfig()
  if (!config?.token || !config?.gistId) {
    console.log('[GistSync] pull skipped: no token or gistId')
    return null
  }

  console.log('[GistSync] pulling from gist:', config.gistId?.slice(-8))
  const gist = await githubApi(config.token, `/gists/${config.gistId}`)
  const file = gist.files?.[SYNC_FILENAME]
  if (!file?.content) {
    console.log('[GistSync] no content in gist file')
    return null
  }

  try {
    const data = JSON.parse(file.content)
    config.lastSyncedAt = new Date().toISOString()
    saveConfig(config)
    console.log('[GistSync] pull success, data size:', file.content.length)
    return data
  } catch (e) {
    console.warn('[GistSync] parse error:', e.message)
    return null
  }
}

export async function pushToGist(data) {
  const config = loadConfig()
  if (!config?.token) {
    console.log('[GistSync] push skipped: no token')
    return false
  }

  const content = JSON.stringify(data, null, 2)

  if (!config.gistId) {
    console.log('[GistSync] creating new gist')
    const gist = await githubApi(config.token, '/gists', {
      method: 'POST',
      body: JSON.stringify({
        description: '马克思主义经典读书馆 - 用户数据同步',
        public: false,
        files: { [SYNC_FILENAME]: { content } },
      }),
    })
    config.gistId = gist.id
    config.lastSyncedAt = new Date().toISOString()
    saveConfig(config)
    console.log('[GistSync] created gist:', gist.id?.slice(-8))
    return true
  }

  console.log('[GistSync] pushing to gist:', config.gistId?.slice(-8))
  await githubApi(config.token, `/gists/${config.gistId}`, {
    method: 'PATCH',
    body: JSON.stringify({
      files: { [SYNC_FILENAME]: { content } },
    }),
  })
  config.lastSyncedAt = new Date().toISOString()
  saveConfig(config)
  console.log('[GistSync] push success, data size:', content.length)
  return true
}

export async function pushFullData() {
  const config = loadConfig()
  if (!config?.token) return false
  try {
    const data = {
      annotations: JSON.parse(localStorage.getItem('marx-annotations') || '[]'),
      bookmarks: JSON.parse(localStorage.getItem('marx-bookmarks') || '[]'),
      notes: JSON.parse(localStorage.getItem('marx-notes') || '[]'),
      history: JSON.parse(localStorage.getItem('marx-reading-history') || '[]'),
      discussions: JSON.parse(localStorage.getItem('marx-discussions') || '[]'),
      readingProgress: JSON.parse(localStorage.getItem('marx-reading-progress') || '[]'),
      tagMeta: JSON.parse(localStorage.getItem('marx-tag-meta') || '[]'),
      adminWorks: localStorage.getItem('marx-admin-works') || '',
    }
    console.log('[GistSync] pushing full localStorage data to gist')
    return await pushToGist(data)
  } catch (e) {
    console.warn('[GistSync] pushFullData failed:', e.message)
    return false
  }
}

export async function checkToken(token) {
  try {
    await githubApi(token, '/gists?per_page=1')
    return true
  } catch {
    return false
  }
}
