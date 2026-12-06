<script setup lang="ts">
import { useRouter } from 'vue-router'
import AppBar from '../components/AppBar.vue'
import MaterialIcon from '../components/MaterialIcon.vue'
import { openExternal } from '../utils/native'

const router = useRouter()
const DOWNLOAD_URL = 'https://github.com/Suyuebai-wys/GHLinker/releases'

function openDownloadPage(): void {
  void openExternal(DOWNLOAD_URL)
}
</script>

<template>
  <div class="page about-page">
    <AppBar title="关于">
      <button class="icon-btn" type="button" aria-label="设置" @click="router.push('/settings')">
        <MaterialIcon name="settings" />
      </button>
    </AppBar>

    <div class="page-scroll">
      <div class="about-hero">
        <div class="about-hero__icon">
          <MaterialIcon name="link" :size="36" />
        </div>
        <div class="about-hero__name">GHLinker</div>
        <div class="about-hero__version">版本 1.0.0</div>
      </div>

      <div class="section__title">应用信息</div>
      <div class="section">
        <div class="list-item list-item--static">
          <div class="list-item__leading">
            <MaterialIcon name="list" :size="20" />
          </div>
          <div class="list-item__body">
            <div class="list-item__title">功能</div>
            <div class="list-item__subtitle">获取 GitHub Release 与文件目录，复制直链并交由代理下载</div>
          </div>
        </div>
        <div class="list-item list-item--static">
          <div class="list-item__leading">
            <MaterialIcon name="code" :size="20" />
          </div>
          <div class="list-item__body">
            <div class="list-item__title">技术栈</div>
            <div class="list-item__subtitle">Vue 3 + Vite + Capacitor + Android WebView</div>
          </div>
        </div>
        <div class="list-item list-item--static">
          <div class="list-item__leading">
            <MaterialIcon name="link" :size="20" />
          </div>
          <div class="list-item__body">
            <div class="list-item__title">网络模式</div>
            <div class="list-item__subtitle">默认客户端直连 api.github.com</div>
          </div>
        </div>
      </div>

      <div class="section__title">开发者</div>
      <div class="section">
        <div class="list-item list-item--static">
          <div class="list-item__leading">
            <MaterialIcon name="star" :size="20" />
          </div>
          <div class="list-item__body">
            <div class="list-item__title">苏月白</div>
            <div class="list-item__subtitle">GHLinker 开发者</div>
          </div>
        </div>
        <div class="list-item list-item--static">
          <div class="list-item__leading">
            <MaterialIcon name="mail" :size="20" />
          </div>
          <div class="list-item__body">
            <div class="list-item__title">联系方式</div>
            <div class="list-item__subtitle">suyuebai-wys@outlook.com</div>
          </div>
        </div>
      </div>

      <div class="section__title">更多</div>
      <div class="section">
        <div class="list-item" @click="openDownloadPage">
          <div class="list-item__leading">
            <MaterialIcon name="open-source" :size="20" />
          </div>
          <div class="list-item__body">
            <div class="list-item__title">开源与下载</div>
            <div class="list-item__subtitle">尚未开源</div>
          </div>
          <MaterialIcon name="chevron_right" :size="20" />
        </div>
      </div>

      <div class="note-row">
        <span class="note-row__icon">
          <MaterialIcon name="info" :size="18" />
        </span>
        <span>下载加速代理为第三方中转，和 GitHub 无关。应用只展示公开元信息，不缓存也不分发二进制文件。</span>
      </div>
    </div>
  </div>
</template>
