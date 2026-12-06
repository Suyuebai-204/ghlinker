<script setup lang="ts">
import { computed, ref } from 'vue'
import MaterialIcon from './MaterialIcon.vue'
import { buildDownloadUrl } from '../utils/download'
import { copyText, openExternal } from '../utils/native'
import { formatBytes, formatCount, formatDate, formatRelative } from '../utils/format'
import { renderMarkdown, resolveMarkdownHref } from '../utils/markdown'
import type { Release } from '../types'

const props = defineProps<{ release: Release; proxyTemplate: string }>()
const expanded = ref(false)
const bodyHtml = computed(() => renderMarkdown(props.release.body))

function onBodyClick(event: MouseEvent): void {
  const anchor = (event.target as HTMLElement).closest('a')
  const href = anchor?.getAttribute('href')
  if (!href) return
  event.preventDefault()
  void openExternal(resolveMarkdownHref(href, props.release.htmlUrl))
}

function proxyUrl(url: string): string {
  return buildDownloadUrl(url, props.proxyTemplate)
}

async function copyOriginal(url: string): Promise<void> {
  await copyText(url, '原始直链已复制')
}

async function copyProxy(url: string): Promise<void> {
  await copyText(proxyUrl(url), '代理链接已复制')
}

async function openProxy(url: string): Promise<void> {
  await openExternal(proxyUrl(url))
}
</script>

<template>
  <article class="release">
    <button class="release__header" type="button" @click="expanded = !expanded">
      <div class="release__body-main">
        <div class="release__tag-row">
          <span class="release__tag">{{ release.tagName }}</span>
          <span v-if="release.prerelease" class="badge badge--pre">预发布</span>
          <span v-if="release.draft" class="badge badge--draft">草稿</span>
          <span v-else-if="!release.prerelease" class="badge badge--success">正式版</span>
        </div>
        <div class="release__name">{{ release.name }}</div>
        <div class="release__meta">
          <span>{{ formatRelative(release.publishedAt) }}</span>
          <span>{{ formatDate(release.publishedAt) }}</span>
          <span>{{ release.assets.length }} 个文件</span>
        </div>
      </div>
      <MaterialIcon :name="expanded ? 'expand_less' : 'expand_more'" :size="20" />
    </button>

    <div v-if="expanded" class="release__detail">
      <div class="release__actions">
        <button class="btn btn--tonal" type="button" @click="openProxy(release.htmlUrl)">
          <MaterialIcon name="open_in_new" :size="18" />
          查看发布页
        </button>
      </div>

      <div
        v-if="bodyHtml"
        class="release__body selectable"
        @click="onBodyClick"
        v-html="bodyHtml"
      ></div>

      <template v-if="release.assets.length">
        <div class="detail-label">发布附件</div>
        <div v-for="asset in release.assets" :key="asset.id" class="asset">
          <div class="list-item__leading" style="width: 36px; height: 36px">
            <MaterialIcon name="download" :size="18" />
          </div>
          <div class="asset__body">
            <div class="asset__name">{{ asset.name }}</div>
            <div class="asset__meta">
              {{ formatBytes(asset.size) }} · 下载 {{ formatCount(asset.downloadCount) }} 次
            </div>
          </div>
          <div class="asset__actions">
            <button class="icon-btn" type="button" title="复制原始直链" @click="copyOriginal(asset.browserDownloadUrl)">
              <MaterialIcon name="content_copy" :size="20" />
            </button>
            <button
              v-if="proxyTemplate"
              class="icon-btn icon-btn--primary"
              type="button"
              title="复制代理链接"
              @click="copyProxy(asset.browserDownloadUrl)"
            >
              <MaterialIcon name="link" :size="20" />
            </button>
            <button
              class="icon-btn icon-btn--primary"
              type="button"
              title="用代理打开"
              @click="openProxy(asset.browserDownloadUrl)"
            >
              <MaterialIcon name="open_in_new" :size="20" />
            </button>
          </div>
        </div>
      </template>

      <div class="detail-label">源码归档</div>
      <div class="source-row">
        <div class="source-row__label">
          <div style="font-size: 14px">tar.gz 源码包</div>
          <div class="source-row__hint">GitHub 官方归档地址</div>
        </div>
        <button class="icon-btn" type="button" title="复制 tar.gz 直链" @click="copyOriginal(release.tarballUrl)">
          <MaterialIcon name="content_copy" :size="20" />
        </button>
        <button
          v-if="proxyTemplate"
          class="icon-btn icon-btn--primary"
          type="button"
          title="复制代理链接"
          @click="copyProxy(release.tarballUrl)"
        >
          <MaterialIcon name="link" :size="20" />
        </button>
      </div>
      <div class="source-row">
        <div class="source-row__label">
          <div style="font-size: 14px">zip 源码包</div>
          <div class="source-row__hint">GitHub 官方归档地址</div>
        </div>
        <button class="icon-btn" type="button" title="复制 zip 直链" @click="copyOriginal(release.zipballUrl)">
          <MaterialIcon name="content_copy" :size="20" />
        </button>
        <button
          v-if="proxyTemplate"
          class="icon-btn icon-btn--primary"
          type="button"
          title="复制代理链接"
          @click="copyProxy(release.zipballUrl)"
        >
          <MaterialIcon name="link" :size="20" />
        </button>
      </div>
    </div>
  </article>
</template>
