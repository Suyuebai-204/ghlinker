export interface RepoRef {
  owner: string
  repo: string
}

export interface RepoInfo {
  owner: string
  repo: string
  fullName: string
  description: string
  stars: number
  defaultBranch: string
  htmlUrl: string
}

export interface ReleaseAsset {
  id: number
  name: string
  size: number
  downloadCount: number
  browserDownloadUrl: string
  contentType: string
}

export interface Release {
  id: number
  tagName: string
  name: string
  body: string
  publishedAt: string
  createdAt: string
  prerelease: boolean
  draft: boolean
  htmlUrl: string
  tarballUrl: string
  zipballUrl: string
  assets: ReleaseAsset[]
}

export interface ContentsEntry {
  name: string
  path: string
  type: 'file' | 'dir' | 'symlink' | 'submodule' | 'unknown'
  size: number
  downloadUrl: string
  htmlUrl: string
  sha: string
  content?: string
  encoding?: string
}

export interface RateLimit {
  remaining: number
  limit: number
  resetAt: string
}

export interface AppSettings {
  token: string
  apiBase: string
  proxyTemplate: string
  showFiles: boolean
}

export interface RecentRepo extends RepoRef {
  visitedAt: number
}
