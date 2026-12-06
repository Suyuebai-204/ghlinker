<script setup lang="ts">
import { computed, ref } from 'vue'
import MaterialIcon from './MaterialIcon.vue'
import StatePanel from './StatePanel.vue'
import { buildDownloadUrl } from '../utils/download'
import { formatBytes } from '../utils/format'
import { copyText, openExternal } from '../utils/native'
import type { ContentsEntry } from '../types'

const props = defineProps<{ entry: ContentsEntry; proxyTemplate: string }>()
const emit = defineEmits<{ close: [] }>()

const imageError = ref(false)
const lowerName = computed(() => props.entry.name.toLowerCase())

const kind = computed(() => {
  if (/\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(lowerName.value)) return 'image' as const
  const textPattern =
    /\.(md|txt|json|js|ts|jsx|tsx|vue|css|scss|less|html?|xml|ya?ml|toml|ini|cfg|conf|properties|gradle|py|java|kt|kts|go|rs|rb|php|c|h|cpp|cs|sh|bat|cmd|ps1|sql|csv|log|env)$/i
  if (
    textPattern.test(lowerName.value) ||
    lowerName.value.startsWith('.') ||
    lowerName.value === 'dockerfile'
  ) {
    return 'text' as const
  }
  return 'unknown' as const
})

const text = computed(() => {
  if (props.entry.encoding !== 'base64' || !props.entry.content) return ''
  try {
    const binary = atob(props.entry.content.replace(/\s/g, ''))
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    return new TextDecoder('utf-8').decode(bytes)
  } catch {
    return ''
  }
})

function proxied(): string {
  return buildDownloadUrl(props.entry.downloadUrl, props.proxyTemplate)
}

async function copyOriginal(): Promise<void> {
  if (props.entry.downloadUrl) await copyText(props.entry.downloadUrl, '原始直链已复制')
}

async function copyProxy(): Promise<void> {
  await copyText(proxied(), '代理链接已复制')
}

async function openProxy(): Promise<void> {
  await openExternal(proxied())
}
</script>

<template>
  <div class="preview-overlay" :class="`preview-overlay--${kind}`">
    <header class="preview-bar">
      <button class="icon-btn" type="button" aria-label="关闭预览" @click="emit('close')">
        <MaterialIcon name="arrow_back" />
      </button>
      <div class="preview-bar__title">
        <div class="preview-bar__name">{{ entry.name }}</div>
        <div class="preview-bar__meta">{{ formatBytes(entry.size) }}</div>
      </div>
      <button class="icon-btn" type="button" aria-label="复制原始直链" @click="copyOriginal">
        <MaterialIcon name="content_copy" :size="20" />
      </button>
      <button
        v-if="proxyTemplate"
        class="icon-btn"
        type="button"
        aria-label="复制代理链接"
        @click="copyProxy"
      >
        <MaterialIcon name="link" :size="20" />
      </button>
      <button class="icon-btn" type="button" aria-label="用浏览器打开" @click="openProxy">
        <MaterialIcon name="open_in_new" :size="20" />
      </button>
    </header>

    <div class="preview-body">
      <div v-if="kind === 'image'" class="preview-image-wrap">
        <img
          v-if="entry.downloadUrl && !imageError"
          :src="entry.downloadUrl"
          :alt="entry.name"
          @error="imageError = true"
        />
        <StatePanel
          v-else
          icon="error"
          tone="error"
          title="图片加载失败"
          message="可以在浏览器中打开原图，或复制直链自行处理"
          action-text="用浏览器打开"
          @action="openProxy"
        />
      </div>

      <div v-else-if="kind === 'text'" class="preview-text-wrap">
        <pre v-if="text" class="preview-text selectable">{{ text }}</pre>
        <StatePanel
          v-else
          icon="file"
          title="无法预览这个文件"
          message="文件较大或接口未返回文本内容，请用浏览器打开原始链接"
          action-text="用浏览器打开"
          @action="openProxy"
        />
      </div>

      <StatePanel
        v-else
        icon="file"
        title="暂不支持预览该格式"
        message="可以复制原始直链，或用浏览器打开"
        action-text="用浏览器打开"
        @action="openProxy"
      />
    </div>
  </div>
</template>
