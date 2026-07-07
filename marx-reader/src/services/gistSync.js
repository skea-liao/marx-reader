const GIST_SYNC_KEY = 'marx-gist-sync-config'
const SYNC_FILENAME = 'marx-reader-data.json'

function migrateLegacyToken(config) {
  const envToken = import.meta.env?.VITE_GIST_TOKEN
  if (envToken && config?.token && config.token !== envToken) {
    return { ...config, token: envToken }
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
    return existing
  }
  let gistId = null
  let lastSyncedAt = null
  try {
    const gists = await githubApi(token, '/gists?per_page=100')
    const found = gists.find(g =>
      g.description === '马克思主义经典读书馆 - 用户数据同步' &&
      g.files?.[SYNC_FILENAME]
    )
    if (found) {
      gistId = found.id
      lastSyncedAt = existing.lastSyncedAt
    }
  } catch {}
  const config = { token, gistId, lastSyncedAt }
  saveConfig(config)
  return config
}

export async function disableSync() {
  localStorage.removeItem(GIST_SYNC_KEY)
}

export async function pullFromGist() {
  const config = loadConfig()
  if (!config?.token || !config?.gistId) return null

  const gist = await githubApi(config.token, `/gists/${config.gistId}`)
  const file = gist.files?.[SYNC_FILENAME]
  if (!file?.content) return null

  try {
    const data = JSON.parse(file.content)
    config.lastSyncedAt = new Date().toISOString()
    saveConfig(config)
    return data
  } catch {
    return null
  }
}

export async function pushToGist(data) {
  const config = loadConfig()
  if (!config?.token) return false

  const content = JSON.stringify(data, null, 2)

  if (!config.gistId) {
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
    return true
  }

  await githubApi(config.token, `/gists/${config.gistId}`, {
    method: 'PATCH',
    body: JSON.stringify({
      files: { [SYNC_FILENAME]: { content } },
    }),
  })
  config.lastSyncedAt = new Date().toISOString()
  saveConfig(config)
  return true
}

export async function checkToken(token) {
  try {
    await githubApi(token, '/gists?per_page=1')
    return true
  } catch {
    return false
  }
}
