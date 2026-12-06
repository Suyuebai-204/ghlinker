import type {
  ContentsEntry,
  RateLimit,
  Release,
  ReleaseAsset,
  RepoInfo,
  RepoRef,
} from '../types'

export type ApiErrorKind =
  | 'parse'
  | 'network'
  | 'timeout'
  | 'not_found'
  | 'rate_limit'
  | 'http'

export class ApiError extends Error {
  constructor(
    public readonly kind: ApiErrorKind,
    message: string,
    public readonly status?: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

interface ClientOptions {
  token?: string
  apiBase?: string
  timeoutMs?: number
  retries?: number
}

interface RequestResult<T> {
  data: T
  headers: Headers
}

interface RawAsset {
  id: number
  name: string
  size: number
  download_count: number
  browser_download_url: string
  content_type: string
}

interface RawRelease {
  id: number
  tag_name: string
  name: string | null
  body: string | null
  published_at: string | null
  created_at: string
  prerelease: boolean
  draft: boolean
  html_url: string
  tarball_url: string
  zipball_url: string
  assets: RawAsset[]
}

interface RawRepo {
  name: string
  full_name: string
  description: string | null
  stargazers_count: number
  default_branch: string
  html_url: string
  owner: { login: string }
}

interface RawContent {
  name: string
  path: string
  type: string
  size: number
  download_url: string | null
  html_url: string
  sha: string
  content?: string
  encoding?: string
}

interface RawRateLimit {
  resources?: {
    core?: { remaining: number; limit: number; reset: number }
  }
}

const DEFAULT_API = 'https://api.github.com'
const ACCEPT_HEADERS: Record<string, string> = {
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
}
const MAX_RELEASE_PAGES = 10

function normalizeRepo(owner: string, repo: string): RepoRef | null {
  const safeOwner = owner.trim()
  const safeRepo = repo.trim().replace(/\.git$/i, '')
  const pattern = /^[A-Za-z0-9_.-]+$/
  if (!pattern.test(safeOwner) || !pattern.test(safeRepo)) return null
  if (safeOwner === '.' || safeOwner === '..' || safeRepo === '.' || safeRepo === '..') return null
  return { owner: safeOwner, repo: safeRepo }
}

export function parseRepoInput(input: string): RepoRef | null {
  const value = input.trim()
  if (!value) return null

  const ssh = value.match(/^git@github\.com:([^/\s#?]+)\/([^/\s#?]+)/i)
  if (ssh) return normalizeRepo(ssh[1], ssh[2])

  const url = value.match(
    /(?:https?:\/\/)?(?:www\.)?github\.com[:/]([^/\s#?]+)\/([^/\s#?]+)/i,
  )
  if (url) return normalizeRepo(url[1], url[2])

  const short = value.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/)
  if (short) return normalizeRepo(short[1], short[2])

  return null
}

function parseNextPage(linkHeader: string | null): number | null {
  if (!linkHeader) return null
  for (const segment of linkHeader.split(',')) {
    if (!/rel="next"/.test(segment)) continue
    const match = segment.match(/<[^>]*[?&]page=(\d+)[^>]*>/)
    if (match) return Number(match[1])
  }
  return null
}

function encodePath(path: string): string {
  return path
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/')
}

function mapAsset(raw: RawAsset): ReleaseAsset {
  return {
    id: raw.id,
    name: raw.name,
    size: raw.size,
    downloadCount: raw.download_count,
    browserDownloadUrl: raw.browser_download_url,
    contentType: raw.content_type,
  }
}

function mapRelease(raw: RawRelease): Release {
  return {
    id: raw.id,
    tagName: raw.tag_name,
    name: raw.name ?? raw.tag_name,
    body: raw.body ?? '',
    publishedAt: raw.published_at ?? raw.created_at,
    createdAt: raw.created_at,
    prerelease: raw.prerelease,
    draft: raw.draft,
    htmlUrl: raw.html_url,
    tarballUrl: raw.tarball_url,
    zipballUrl: raw.zipball_url,
    assets: Array.isArray(raw.assets) ? raw.assets.map(mapAsset) : [],
  }
}

function mapRepo(raw: RawRepo): RepoInfo {
  return {
    owner: raw.owner.login,
    repo: raw.name,
    fullName: raw.full_name,
    description: raw.description ?? '',
    stars: raw.stargazers_count,
    defaultBranch: raw.default_branch,
    htmlUrl: raw.html_url,
  }
}

export class GitHubClient {
  private readonly token: string
  private readonly base: string
  private readonly timeoutMs: number
  private readonly retries: number

  constructor(options: ClientOptions = {}) {
    this.token = options.token?.trim() ?? ''
    this.base = (options.apiBase?.trim() || DEFAULT_API).replace(/\/+$/, '') + '/'
    this.timeoutMs = options.timeoutMs ?? 10_000
    this.retries = options.retries ?? 1
  }

  private headers(): Record<string, string> {
    const headers: Record<string, string> = { ...ACCEPT_HEADERS }
    if (this.token) headers.Authorization = `Bearer ${this.token}`
    return headers
  }

  private url(path: string, params?: Record<string, string | number>): URL {
    const url = new URL(
      path.startsWith('http') ? path : path.replace(/^\//, ''),
      path.startsWith('http') ? undefined : this.base,
    )
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        url.searchParams.set(key, String(value))
      }
    }
    return url
  }

  private async readError(response: Response): Promise<string> {
    try {
      const text = await response.text()
      return text.slice(0, 240)
    } catch {
      return ''
    }
  }

  private httpError(status: number, detail: string): ApiError {
    if (status === 404) {
      return new ApiError('not_found', '仓库不存在，或该仓库没有可访问的 Release', 404)
    }
    if (status === 403 || status === 429) {
      return new ApiError('rate_limit', '请求频率超限，建议到设置中填写 GitHub Token', status)
    }
    if (status === 401) {
      return new ApiError('http', 'GitHub Token 无效或已过期', 401)
    }
    if (status >= 500) {
      return new ApiError('http', 'GitHub 服务暂时不可用，请稍后重试', status)
    }
    return new ApiError('http', detail ? `请求失败（${status}）：${detail}` : `请求失败（${status}）`, status)
  }

  private normalizeError(error: unknown, timedOut = false): ApiError {
    if (error instanceof ApiError) return error
    if (timedOut || (error instanceof DOMException && error.name === 'AbortError')) {
      return new ApiError('timeout', '连接 GitHub API 超时，请检查网络后重试')
    }
    if (error instanceof TypeError) {
      return new ApiError('network', '网络异常，请检查网络连接')
    }
    const message = error instanceof Error ? error.message : '未知错误'
    return new ApiError('network', `网络异常：${message}`)
  }

  private shouldRetry(error: ApiError): boolean {
    return error.kind === 'timeout' || error.kind === 'network' || (error.status ?? 0) >= 500
  }

  async request<T>(path: string, params?: Record<string, string | number>): Promise<RequestResult<T>> {
    const target = this.url(path, params).toString()
    let lastError: ApiError | null = null

    for (let attempt = 0; attempt <= this.retries; attempt += 1) {
      const controller = new AbortController()
      let timedOut = false
      const timer = setTimeout(() => {
        timedOut = true
        controller.abort()
      }, this.timeoutMs)

      try {
        const response = await fetch(target, {
          headers: this.headers(),
          signal: controller.signal,
        })
        if (!response.ok) {
          throw this.httpError(response.status, await this.readError(response))
        }
        const data = (await response.json()) as T
        return { data, headers: response.headers }
      } catch (error) {
        const apiError = this.normalizeError(error, timedOut)
        lastError = apiError
        if (!this.shouldRetry(apiError) || attempt === this.retries) break
        await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)))
      } finally {
        clearTimeout(timer)
      }
    }

    throw lastError ?? new ApiError('network', '请求失败')
  }

  async getRepo(owner: string, repo: string): Promise<RepoInfo> {
    const { data } = await this.request<RawRepo>(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`)
    return mapRepo(data)
  }

  async getReleases(owner: string, repo: string): Promise<Release[]> {
    const basePath = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases`
    const releases: Release[] = []
    let page = 1

    while (page <= MAX_RELEASE_PAGES) {
      const { data, headers } = await this.request<RawRelease[]>(basePath, {
        per_page: 100,
        page,
      })
      releases.push(...data.map(mapRelease))
      const next = parseNextPage(headers.get('Link'))
      if (next === null || next <= page) break
      page = next
    }

    return releases
  }

  async getContents(owner: string, repo: string, path = '', ref?: string): Promise<ContentsEntry[]> {
    const params: Record<string, string | number> = {}
    if (ref) params.ref = ref
    const suffix = path ? `/${encodePath(path)}` : ''
    const { data } = await this.request<RawContent[] | RawContent>(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents${suffix}`,
      params,
    )
    const items = Array.isArray(data) ? data : [data]
    return items.map((item) => ({
      name: item.name,
      path: item.path,
      type: (item.type as ContentsEntry['type']) || 'unknown',
      size: item.size ?? 0,
      downloadUrl: item.download_url ?? '',
      htmlUrl: item.html_url,
      sha: item.sha ?? '',
      content: item.content,
      encoding: item.encoding,
    }))
  }

  async getRateLimit(): Promise<RateLimit | null> {
    const { data } = await this.request<RawRateLimit>('/rate_limit')
    const core = data.resources?.core
    if (!core) return null
    return {
      remaining: core.remaining,
      limit: core.limit,
      resetAt: new Date(core.reset * 1000).toISOString(),
    }
  }
}
