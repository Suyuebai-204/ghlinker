<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppBar from '../components/AppBar.vue'
import FilePreview from '../components/FilePreview.vue'
import MaterialIcon from '../components/MaterialIcon.vue'
import ReleaseItem from '../components/ReleaseItem.vue'
import StatePanel from '../components/StatePanel.vue'
import { ApiError } from '../services/github'
import { useAppStore } from '../stores/app'
import { formatBytes, formatCount } from '../utils/format'
import { openExternal } from '../utils/native'
import type { ContentsEntry, Release, RepoInfo } from '../types'

const props = defineProps<{ owner: string; repo: string }>()
const route = useRoute()
const router = useRouter()
const store = useAppStore()

const tab = ref<'releases' | 'files'>('releases')
const releases = ref<Release[]>([])
const repoInfo = ref<RepoInfo | null>(null)
const loadingReleases = ref(false)
const releasesError = ref('')
const files = ref<ContentsEntry[]>([])
const loadingFiles = ref(false)
const filesError = ref('')
const canShowFiles = computed(() => store.state.settings.showFiles)
const currentPath = computed(() => (typeof route.query.path === 'string' ? route.query.path : ''))
const previewPath = computed(() => (typeof route.query.preview === 'string' ? route.query.preview : ''))
const previewFile = computed(() => files.value.find((item) => item.path === previewPath.value) ?? null)
const proxyTemplate = computed(() => store.state.settings.proxyTemplate)
const subtitle = computed(() => {
  if (!repoInfo.value) return `${props.owner}/${props.repo}`
  const parts: string[] = [repoInfo.value.description || '公开仓库']
  if (repoInfo.value.stars > 0) parts.push(`Star ${formatCount(repoInfo.value.stars)}`)
  return parts.join(' · ')
})
const loading = computed(() =>
  tab.value === 'files' ? loadingFiles.value : loadingReleases.value,
)

function errorMessage(reason: unknown): string {
  if (reason instanceof ApiError) return reason.message
  return '网络异常，请检查网络连接'
}

async function loadReleases(): Promise<void> {
  loadingReleases.value = true
  releasesError.value = ''
  const client = store.createClient()
  const infoTask = client
    .getRepo(props.owner, props.repo)
    .then((info) => {
      repoInfo.value = info
    })
    .catch(() => {
      repoInfo.value = null
    })
  const releaseTask = client
    .getReleases(props.owner, props.repo)
    .then((items) => {
      releases.value = items
    })
    .catch((reason: unknown) => {
      releasesError.value = errorMessage(reason)
    })
  await Promise.all([infoTask, releaseTask])
  loadingReleases.value = false
}

async function loadFiles(): Promise<void> {
  if (!canShowFiles.value) return
  loadingFiles.value = true
  filesError.value = ''
  const client = store.createClient()
  try {
    let branch = repoInfo.value?.defaultBranch
    if (!branch) {
      try {
        repoInfo.value = await client.getRepo(props.owner, props.repo)
        branch = repoInfo.value.defaultBranch
      } catch {
        branch = undefined
      }
    }
    files.value = await client.getContents(props.owner, props.repo, currentPath.value, branch)
  } catch (reason) {
    filesError.value = errorMessage(reason)
  } finally {
    loadingFiles.value = false
  }
}

function refresh(): void {
  if (tab.value === 'files') void loadFiles()
  else void loadReleases()
}

function openEntry(entry: ContentsEntry): void {
  const query = { ...route.query }
  delete query.preview
  if (entry.type === 'dir') {
    query.path = entry.path
    void router.push({ path: route.path, query })
    return
  }
  query.preview = entry.path
  void router.push({ path: route.path, query })
}

function closePreview(): void {
  const query = { ...route.query }
  delete query.preview
  void router.replace({ path: route.path, query })
}

function goUp(): void {
  const segments = currentPath.value.split('/').filter(Boolean)
  segments.pop()
  const parent = segments.join('/')
  const query = { ...route.query }
  delete query.preview
  if (parent) query.path = parent
  else delete query.path
  void router.push({ path: route.path, query })
}

function openRepoPage(): void {
  const url = repoInfo.value?.htmlUrl || `https://github.com/${props.owner}/${props.repo}`
  void openExternal(url)
}

watch(tab, (value) => {
  if (value === 'files' && !files.value.length && !filesError.value) void loadFiles()
})

watch(currentPath, () => {
  if (tab.value === 'files') void loadFiles()
})

watch(previewPath, (path) => {
  if (path) tab.value = 'files'
})

onMounted(async () => {
  sessionStorage.setItem('ghlinker.currentRepo', JSON.stringify({ owner: props.owner, repo: props.repo }))
  await loadReleases()
})
</script>

<template>
  <div class="page">
    <AppBar :title="`${owner}/${repo}`" :subtitle="subtitle" back :loading="loading">
      <button class="icon-btn" type="button" aria-label="刷新" @click="refresh">
        <MaterialIcon name="refresh" />
      </button>
      <button class="icon-btn" type="button" aria-label="在浏览器打开" @click="openRepoPage">
        <MaterialIcon name="open_in_new" />
      </button>
    </AppBar>

    <div v-if="canShowFiles" class="tabs">
      <button class="tab" :class="{ 'tab--active': tab === 'releases' }" type="button" @click="tab = 'releases'">
        Releases
        <span v-if="tab === 'releases'" class="tab__indicator"></span>
      </button>
      <button class="tab" :class="{ 'tab--active': tab === 'files' }" type="button" @click="tab = 'files'">
        文件
        <span v-if="tab === 'files'" class="tab__indicator"></span>
      </button>
    </div>

    <div class="page-scroll">
      <template v-if="tab === 'releases'">
        <StatePanel
          v-if="loadingReleases && !releases.length"
          icon="schedule"
          title="正在获取 Release 列表"
          message="客户端直连 GitHub API，请保持网络畅通"
        />
        <StatePanel
          v-else-if="releasesError && !releases.length"
          icon="error"
          tone="error"
          title="获取 Release 失败"
          :message="releasesError"
          action-text="重试"
          @action="loadReleases"
        />
        <StatePanel
          v-else-if="!releases.length"
          icon="list"
          title="没有可用的 Release"
          message="该仓库可能尚未发布正式版本"
          action-text="重新加载"
          @action="loadReleases"
        />
        <template v-else>
          <ReleaseItem
            v-for="release in releases"
            :key="release.id"
            :release="release"
            :proxy-template="proxyTemplate"
          />
          <div class="note-row">
            <span class="note-row__icon"><MaterialIcon name="info" :size="18" /></span>
            <span>共 {{ releases.length }} 个 Release。草稿版本已灰色标记；文件下载请复制直链后交给你的代理处理。</span>
          </div>
        </template>
      </template>

      <template v-else>
        <div class="list-item" style="border-bottom: 1px solid var(--divider)">
          <button class="icon-btn" type="button" aria-label="返回上级目录" :disabled="!currentPath" @click="goUp">
            <MaterialIcon name="arrow_back" />
          </button>
          <div class="list-item__body">
            <div class="list-item__title">{{ currentPath || repo }}</div>
            <div class="list-item__subtitle">{{ currentPath ? '当前目录' : '仓库根目录' }}</div>
          </div>
          <MaterialIcon name="folder" :size="20" />
        </div>

        <StatePanel
          v-if="loadingFiles && !files.length"
          icon="schedule"
          title="正在读取目录"
          message="目录获取失败不会影响 Release 列表"
        />
        <StatePanel
          v-else-if="filesError && !files.length"
          icon="error"
          tone="error"
          title="获取目录失败，可忽略"
          :message="filesError"
          action-text="重试"
          @action="loadFiles"
        />
        <StatePanel
          v-else-if="!files.length"
          icon="folder"
          title="这个目录是空的"
          message="可以返回上级目录继续查看"
        />
        <div v-else>
          <div v-for="entry in files" :key="entry.sha || entry.path" class="list-item" @click="openEntry(entry)">
            <div class="list-item__leading">
              <MaterialIcon :name="entry.type === 'dir' ? 'folder' : 'file'" :size="20" />
            </div>
            <div class="list-item__body">
              <div class="list-item__title">{{ entry.name }}</div>
              <div class="list-item__subtitle">
                {{ entry.type === 'dir' ? '文件夹' : formatBytes(entry.size) }}
              </div>
            </div>
            <div class="list-item__trailing">
              <MaterialIcon name="chevron_right" :size="20" />
            </div>
          </div>
        </div>
      </template>
    </div>

    <FilePreview
      v-if="previewFile"
      :entry="previewFile"
      :proxy-template="proxyTemplate"
      @close="closePreview"
    />
  </div>
</template>
