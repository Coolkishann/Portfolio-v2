import type { PortfolioContent } from '@/lib/portfolio-content'

export interface GitHubConfig {
  owner: string
  repo: string
  branch: string
  path: string
  token: string
}

export const DEFAULT_GITHUB_CONFIG: Omit<GitHubConfig, 'token'> = {
  owner: 'Coolkishann',
  repo: 'Portfolio-v2',
  branch: 'main',
  path: 'src/content/portfolio.json',
}

const STORAGE_KEY = 'portfolio_admin_github_config'

export function loadSavedGitHubConfig(): { config: GitHubConfig; remembered: boolean } | null {
  if (typeof window === 'undefined') return null
  try {
    const local = window.localStorage.getItem(STORAGE_KEY)
    if (local) {
      const parsed = JSON.parse(local) as Partial<GitHubConfig>
      if (parsed.owner && parsed.repo && parsed.token) {
        return {
          config: {
            ...DEFAULT_GITHUB_CONFIG,
            ...parsed,
            token: parsed.token,
          },
          remembered: true,
        }
      }
    }
    const session = window.sessionStorage.getItem(STORAGE_KEY)
    if (session) {
      const parsed = JSON.parse(session) as Partial<GitHubConfig>
      if (parsed.owner && parsed.repo && parsed.token) {
        return {
          config: {
            ...DEFAULT_GITHUB_CONFIG,
            ...parsed,
            token: parsed.token,
          },
          remembered: false,
        }
      }
    }
  } catch {
    return null
  }
  return null
}

export function saveGitHubConfig(config: GitHubConfig, remember: boolean): void {
  if (typeof window === 'undefined') return
  const payload = JSON.stringify(config)
  if (remember) {
    window.localStorage.setItem(STORAGE_KEY, payload)
    window.sessionStorage.removeItem(STORAGE_KEY)
  } else {
    window.sessionStorage.setItem(STORAGE_KEY, payload)
    window.localStorage.removeItem(STORAGE_KEY)
  }
}

export function clearGitHubConfig(): void {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(STORAGE_KEY)
  window.sessionStorage.removeItem(STORAGE_KEY)
}

function encodeBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str)
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode(...chunk)
  }
  return btoa(binary)
}

function decodeBase64Utf8(base64: string): string {
  const binary = atob(base64.replace(/\s/g, ''))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new TextDecoder().decode(bytes)
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode(...chunk)
  }
  return btoa(binary)
}

function buildHeaders(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token.trim()}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  }
}

async function parseGitHubError(res: Response, fallback: string): Promise<string> {
  if (res.status === 401) {
    return 'Invalid or expired GitHub token. Please check your Personal Access Token.'
  }
  if (res.status === 403) {
    return 'Permission denied. Ensure your token has Contents: Read & Write access to this repository.'
  }
  if (res.status === 404) {
    return 'Repository, branch, or file not found. Double-check owner, repo, branch, and path.'
  }
  if (res.status === 409) {
    return 'Conflict: the file was updated on GitHub. Pull the latest version and try again.'
  }
  try {
    const data = (await res.json()) as { message?: string }
    if (data?.message) return data.message
  } catch {
    // ignore JSON parse error
  }
  return `${fallback} (HTTP ${res.status})`
}

export interface RepoVerification {
  fullName: string
  defaultBranch: string
  canPush: boolean
}

export async function verifyGitHubConnection(config: GitHubConfig): Promise<RepoVerification> {
  const url = `https://api.github.com/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}`
  const res = await fetch(url, {
    headers: buildHeaders(config.token),
    cache: 'no-store',
  })

  if (!res.ok) {
    if (res.status === 404) {
      let who = ''
      try {
        const userRes = await fetch('https://api.github.com/user', {
          headers: buildHeaders(config.token),
          cache: 'no-store',
        })
        if (userRes.ok) {
          const userData = (await userRes.json()) as { login?: string }
          if (userData.login) who = ` (authenticated as @${userData.login})`
        }
      } catch {
        // ignore diagnostic lookup errors
      }
      throw new Error(
        `Cannot access ${config.owner}/${config.repo}${who}. Check that the repo name is exact and your token grants access to it (classic token: "repo" scope; fine-grained: Repository access → ${config.owner}/${config.repo} with Contents: Read & write).`
      )
    }
    throw new Error(await parseGitHubError(res, 'Failed to connect to GitHub repository'))
  }

  const data = (await res.json()) as {
    full_name: string
    default_branch: string
    permissions?: { push?: boolean }
  }

  return {
    fullName: data.full_name,
    defaultBranch: data.default_branch,
    canPush: Boolean(data.permissions?.push),
  }
}

function encodeRepoPath(path: string): string {
  return path
    .replace(/^\/+/, '')
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')
}

export async function fetchPortfolioFromGitHub(
  config: GitHubConfig
): Promise<{ content: PortfolioContent; sha: string } | null> {
  const encodedPath = encodeRepoPath(config.path)
  const url = `https://api.github.com/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/contents/${encodedPath}?ref=${encodeURIComponent(config.branch)}`

  const res = await fetch(url, {
    headers: buildHeaders(config.token),
    cache: 'no-store',
  })

  if (res.status === 404) {
    return null
  }

  if (!res.ok) {
    throw new Error(await parseGitHubError(res, 'Failed to load portfolio.json from GitHub'))
  }

  const data = (await res.json()) as { content: string; sha: string }
  const decoded = decodeBase64Utf8(data.content)
  const parsed = JSON.parse(decoded) as PortfolioContent

  return { content: parsed, sha: data.sha }
}

export async function commitPortfolioToGitHub(
  config: GitHubConfig,
  content: PortfolioContent,
  message: string,
  currentSha?: string | null
): Promise<{ sha: string; commitUrl?: string }> {
  const encodedPath = encodeRepoPath(config.path)
  const url = `https://api.github.com/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/contents/${encodedPath}`

  let sha = currentSha ?? undefined
  if (!sha) {
    const getRes = await fetch(`${url}?ref=${encodeURIComponent(config.branch)}`, {
      headers: buildHeaders(config.token),
      cache: 'no-store',
    })
    if (getRes.ok) {
      const existing = (await getRes.json()) as { sha: string }
      sha = existing.sha
    }
  }

  const formattedJson = `${JSON.stringify(content, null, 2)}\n`

  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      ...buildHeaders(config.token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: message.trim() || 'chore(content): update portfolio via /admin',
      content: encodeBase64Utf8(formattedJson),
      branch: config.branch,
      ...(sha ? { sha } : {}),
    }),
  })

  if (!res.ok) {
    throw new Error(await parseGitHubError(res, 'Failed to publish changes to GitHub'))
  }

  const data = (await res.json()) as {
    content?: { sha?: string }
    commit?: { html_url?: string }
  }

  return {
    sha: data.content?.sha ?? '',
    commitUrl: data.commit?.html_url,
  }
}

export async function uploadAssetToGitHub(
  config: GitHubConfig,
  file: File,
  customFilename?: string
): Promise<{ publicPath: string; commitUrl?: string }> {
  const safeName = (customFilename || file.name)
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '-')
    .replace(/-+/g, '-')
  const repoPath = `public/${safeName}`
  const encodedPath = encodeRepoPath(repoPath)
  const url = `https://api.github.com/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/contents/${encodedPath}`

  let sha: string | undefined
  const getRes = await fetch(`${url}?ref=${encodeURIComponent(config.branch)}`, {
    headers: buildHeaders(config.token),
    cache: 'no-store',
  })
  if (getRes.ok) {
    const existing = (await getRes.json()) as { sha: string }
    sha = existing.sha
  }

  const buffer = await file.arrayBuffer()
  const base64 = arrayBufferToBase64(buffer)

  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      ...buildHeaders(config.token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: `chore(assets): upload ${safeName} via /admin`,
      content: base64,
      branch: config.branch,
      ...(sha ? { sha } : {}),
    }),
  })

  if (!res.ok) {
    throw new Error(await parseGitHubError(res, 'Failed to upload asset to GitHub'))
  }

  const data = (await res.json()) as { commit?: { html_url?: string } }
  return {
    publicPath: `/${safeName}`,
    commitUrl: data.commit?.html_url,
  }
}
