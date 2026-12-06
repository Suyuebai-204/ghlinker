import { reactive } from 'vue'
import { Preferences } from '@capacitor/preferences'
import { GitHubClient } from '../services/github'
import type { AppSettings, RecentRepo, RepoRef } from '../types'

const SETTINGS_KEY = 'ghlinker.settings'
const RECENTS_KEY = 'ghlinker.recents'

const defaultSettings: AppSettings = {
  token: '',
  apiBase: '',
  proxyTemplate: '',
  showFiles: true,
}

const state = reactive({
  settings: { ...defaultSettings } as AppSettings,
  recents: [] as RecentRepo[],
  ready: false,
})

function sameRepo(a: RepoRef, b: RepoRef): boolean {
  return a.owner.toLowerCase() === b.owner.toLowerCase() && a.repo.toLowerCase() === b.repo.toLowerCase()
}

export function useAppStore() {
  async function load(): Promise<void> {
    try {
      const [settingsResult, recentsResult] = await Promise.all([
        Preferences.get({ key: SETTINGS_KEY }),
        Preferences.get({ key: RECENTS_KEY }),
      ])
      if (settingsResult.value) {
        Object.assign(state.settings, defaultSettings, JSON.parse(settingsResult.value))
      }
      if (recentsResult.value) {
        const parsed = JSON.parse(recentsResult.value)
        if (Array.isArray(parsed)) state.recents = parsed
      }
    } catch {
      // 本地存储损坏时使用默认值
    }
    state.ready = true
  }

  async function saveSettings(patch: Partial<AppSettings>): Promise<void> {
    Object.assign(state.settings, patch)
    try {
      await Preferences.set({ key: SETTINGS_KEY, value: JSON.stringify(state.settings) })
    } catch {
      // 忽略存储失败，设置仍在本次会话生效
    }
  }

  function createClient(): GitHubClient {
    return new GitHubClient({
      token: state.settings.token,
      apiBase: state.settings.apiBase,
      timeoutMs: 10_000,
      retries: 1,
    })
  }

  async function addRecent(ref: RepoRef): Promise<void> {
    state.recents = [
      { ...ref, visitedAt: Date.now() },
      ...state.recents.filter((item) => !sameRepo(item, ref)),
    ].slice(0, 8)
    try {
      await Preferences.set({ key: RECENTS_KEY, value: JSON.stringify(state.recents) })
    } catch {
      // 忽略存储失败
    }
  }

  async function removeRecent(ref: RepoRef): Promise<void> {
    state.recents = state.recents.filter((item) => !sameRepo(item, ref))
    try {
      await Preferences.set({ key: RECENTS_KEY, value: JSON.stringify(state.recents) })
    } catch {
      // 忽略存储失败
    }
  }

  async function clearRecents(): Promise<void> {
    state.recents = []
    try {
      await Preferences.remove({ key: RECENTS_KEY })
    } catch {
      // 忽略存储失败
    }
  }

  return {
    state,
    load,
    saveSettings,
    createClient,
    addRecent,
    removeRecent,
    clearRecents,
  }
}
