<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import AppBar from '../components/AppBar.vue'
import MaterialIcon from '../components/MaterialIcon.vue'
import { ApiError } from '../services/github'
import { useAppStore } from '../stores/app'
import { notify } from '../utils/native'
import { formatDate } from '../utils/format'
import type { RateLimit } from '../types'

const store = useAppStore()
const draft = reactive({ ...store.state.settings })
const saving = ref(false)
const rate = ref<RateLimit | null>(null)
const rateLoading = ref(false)
const rateError = ref('')

const proxyPresets = [
  { label: 'gh-proxy.org', value: 'https://gh-proxy.org/{url}' },
  { label: 'v4.gh-proxy.org', value: 'https://v4.gh-proxy.org/{url}' },
  { label: 'v6.gh-proxy.org', value: 'https://v6.gh-proxy.org/{url}' },
  { label: 'cdn.gh-proxy.org', value: 'https://cdn.gh-proxy.org/{url}' },
]

function applyPreset(value: string): void {
  draft.proxyTemplate = value
}

onMounted(() => {
  Object.assign(draft, store.state.settings)
})

async function save(): Promise<void> {
  saving.value = true
  await store.saveSettings({ ...draft })
  saving.value = false
  await notify('设置已保存到本机')
}

async function clearRecents(): Promise<void> {
  await store.clearRecents()
  await notify('最近记录已清空')
}

async function checkRate(): Promise<void> {
  rateLoading.value = true
  rateError.value = ''
  try {
    rate.value = await store.createClient().getRateLimit()
  } catch (reason) {
    rate.value = null
    rateError.value = reason instanceof ApiError ? reason.message : '查询失败，请检查网络'
  } finally {
    rateLoading.value = false
  }
}
</script>

<template>
  <div class="page settings-page">
    <AppBar title="设置" back :loading="saving || rateLoading">
      <button class="icon-btn icon-btn--primary" type="button" aria-label="保存设置" @click="save">
        <MaterialIcon name="check" />
      </button>
    </AppBar>

    <div class="page-scroll">
      <div class="section__title">GitHub</div>
      <div class="section">
        <div style="padding: 12px 16px; border-bottom: 1px solid var(--divider)">
          <div class="field">
            <label class="field__label" for="token-input">个人 Token（可选）</label>
            <div class="field__control">
              <div class="field__input-wrap">
                <input
                  id="token-input"
                  v-model="draft.token"
                  type="password"
                  autocomplete="off"
                  autocapitalize="off"
                  spellcheck="false"
                  placeholder="ghp_..."
                />
              </div>
            </div>
            <span class="field__helper">只保存在本机，不随应用备份；可将限额提升到 5000 次/小时</span>
          </div>
        </div>

        <div style="padding: 12px 16px; border-bottom: 1px solid var(--divider)">
          <div class="field">
            <label class="field__label" for="api-input">API 根地址</label>
            <div class="field__control">
              <div class="field__input-wrap">
                <input
                  id="api-input"
                  v-model="draft.apiBase"
                  type="url"
                  autocomplete="off"
                  autocapitalize="off"
                  spellcheck="false"
                  placeholder="https://api.github.com"
                />
              </div>
            </div>
            <span class="field__helper">留空即直连官方 API；只有你有自己的中转服务时才修改</span>
          </div>
        </div>

        <div style="padding: 12px 16px">
          <div class="field">
            <label class="field__label" for="proxy-input">下载代理模板</label>
            <div class="field__control">
              <div class="field__input-wrap">
                <input
                  id="proxy-input"
                  v-model="draft.proxyTemplate"
                  type="text"
                  autocomplete="off"
                  autocapitalize="off"
                  spellcheck="false"
                  placeholder="https://proxy.example.com/gh?url={url}"
                />
              </div>
            </div>
            <span class="field__helper">用 {url} 代表原始直链，例如 https://gh-proxy.org/{url}</span>
            <div class="preset-row">
              <button
                v-for="preset in proxyPresets"
                :key="preset.value"
                class="preset-chip"
                :class="{ 'preset-chip--active': draft.proxyTemplate === preset.value }"
                type="button"
                @click="applyPreset(preset.value)"
              >
                {{ preset.label }}
              </button>
              <button
                class="preset-chip"
                :class="{ 'preset-chip--active': !draft.proxyTemplate }"
                type="button"
                @click="applyPreset('')"
              >
                原始直链
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="section__title">体验</div>
      <div class="section">
        <div class="list-item">
          <div class="list-item__leading">
            <MaterialIcon name="folder" :size="20" />
          </div>
          <div class="list-item__body">
            <div class="list-item__title">显示仓库文件目录</div>
            <div class="list-item__subtitle">获取失败时会提示，但不影响 Release</div>
          </div>
          <button
            class="switch"
            :class="{ 'switch--on': draft.showFiles }"
            type="button"
            role="switch"
            :aria-checked="draft.showFiles"
            @click="draft.showFiles = !draft.showFiles"
          >
            <span class="switch__thumb"></span>
          </button>
        </div>

        <div class="list-item" @click="checkRate">
          <div class="list-item__leading">
            <MaterialIcon name="schedule" :size="20" />
          </div>
          <div class="list-item__body">
            <div class="list-item__title">API 配额</div>
            <div class="list-item__subtitle">
              {{ rate ? `剩余 ${rate.remaining}/${rate.limit} · ${formatDate(rate.resetAt)} 重置` : rateError || '点击查询当前环境的剩余次数' }}
            </div>
          </div>
          <div class="list-item__trailing">
            <MaterialIcon name="refresh" :size="20" />
          </div>
        </div>
      </div>

      <div class="section__title">数据</div>
      <div class="section">
        <div class="list-item" @click="clearRecents">
          <div class="list-item__leading">
            <MaterialIcon name="delete" :size="20" />
          </div>
          <div class="list-item__body">
            <div class="list-item__title">清除最近仓库记录</div>
            <div class="list-item__subtitle">不会删除 Token 和代理设置</div>
          </div>
          <MaterialIcon name="chevron_right" :size="20" />
        </div>
      </div>

      <div class="section__title">说明</div>
      <div class="note-row">
        <span class="note-row__icon"><MaterialIcon name="info" :size="18" /></span>
        <span>下载加速代理为第三方中转，和 GitHub 无关。应用只展示公开元信息，不缓存也不分发受版权保护的二进制文件。</span>
      </div>
      <div class="note-row">
        <span class="note-row__icon"><MaterialIcon name="link" :size="18" /></span>
        <span>文件元数据来自 GitHub REST API；下载直链不计入 API 配额。</span>
      </div>

      <div style="padding: 20px 16px">
        <button class="btn btn--filled btn--block" type="button" :disabled="saving" @click="save">
          保存设置
        </button>
      </div>
    </div>
  </div>
</template>
