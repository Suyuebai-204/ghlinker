<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppBar from '../components/AppBar.vue'
import MaterialIcon from '../components/MaterialIcon.vue'
import { ApiError, parseRepoInput } from '../services/github'
import { useAppStore } from '../stores/app'
import { notify, readClipboard } from '../utils/native'
import { formatRelative } from '../utils/format'
import type { RepoRef } from '../types'

const router = useRouter()
const store = useAppStore()
const input = ref('')
const error = ref('')
const loading = ref(false)

const recents = computed(() => store.state.recents)

function onInput(): void {
  if (input.value.trim()) error.value = ''
}

async function paste(): Promise<void> {
  const text = await readClipboard()
  if (!text) {
    await notify('剪贴板为空')
    return
  }
  input.value = text.trim()
  onInput()
}

function remember(ref: RepoRef): void {
  sessionStorage.setItem('ghlinker.currentRepo', JSON.stringify(ref))
}

async function openRepo(ref: RepoRef): Promise<void> {
  remember(ref)
  await router.push(`/repo/${ref.owner}/${ref.repo}`)
}

async function submit(): Promise<void> {
  const parsed = parseRepoInput(input.value)
  if (!parsed) {
    error.value = '无法识别这个 GitHub 链接，请输入完整地址或 owner/repo'
    return
  }
  error.value = ''
  loading.value = true
  try {
    await store.createClient().getRepo(parsed.owner, parsed.repo)
    await store.addRecent(parsed)
    await openRepo(parsed)
  } catch (reason) {
    error.value = reason instanceof ApiError ? reason.message : '请检查网络后重试'
  } finally {
    loading.value = false
  }
}

async function openRecent(ref: RepoRef): Promise<void> {
  await openRepo(ref)
}

async function removeRecent(ref: RepoRef): Promise<void> {
  await store.removeRecent(ref)
  await notify('已移除记录')
}
</script>

<template>
  <div class="page">
    <AppBar title="GHLinker" subtitle="GitHub Release 信息" :loading="loading">
      <button class="icon-btn" type="button" aria-label="关于" @click="router.push('/about')">
        <MaterialIcon name="settings" />
      </button>
    </AppBar>

    <div class="page-scroll">
      <div style="padding: 16px">
        <div class="field">
          <label class="field__label" for="repo-input">GitHub 仓库地址</label>
          <div class="field__control">
            <div class="field__input-wrap">
              <input
                id="repo-input"
                v-model="input"
                type="text"
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
                placeholder="粘贴链接或输入 owner/repo"
                @input="onInput"
                @keyup.enter="submit"
              />
            </div>
            <button v-if="input" class="icon-btn field__action" type="button" aria-label="清空" @click="input = ''">
              <MaterialIcon name="clear" :size="20" />
            </button>
            <button class="icon-btn field__action" type="button" aria-label="粘贴" @click="paste">
              <MaterialIcon name="paste" :size="20" />
            </button>
          </div>
          <span v-if="error" class="field__helper field__helper--error">{{ error }}</span>
          <span v-else class="field__helper">支持 tree、blob、.git 后缀与 owner/repo 简写</span>
        </div>

        <button class="btn btn--filled btn--block" type="button" style="margin-top: 16px" :disabled="loading" @click="submit">
          查看 Releases
        </button>
      </div>

      <div v-if="recents.length" class="section">
        <div class="section__title">最近查看</div>
        <div v-for="item in recents" :key="`${item.owner}/${item.repo}`" class="list-item" @click="openRecent(item)">
          <div class="list-item__leading">
            <MaterialIcon name="folder" :size="20" />
          </div>
          <div class="list-item__body">
            <div class="list-item__title">{{ item.repo }}</div>
            <div class="list-item__subtitle">
              {{ item.owner }} · {{ formatRelative(new Date(item.visitedAt).toISOString()) }}
            </div>
          </div>
          <div class="list-item__trailing">
            <button class="icon-btn" type="button" aria-label="移除记录" @click.stop="removeRecent(item)">
              <MaterialIcon name="delete" :size="18" />
            </button>
            <MaterialIcon name="chevron_right" :size="20" />
          </div>
        </div>
      </div>

      <div class="note-row">
        <span class="note-row__icon"><MaterialIcon name="info" :size="18" /></span>
        <span>默认直连 GitHub API 获取元信息；文件下载链接会按设置中的代理模板转换，代理服务与 GitHub 无关。</span>
      </div>
    </div>
  </div>
</template>
