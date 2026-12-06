<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Capacitor } from '@capacitor/core'
import { App as CapacitorApp } from '@capacitor/app'
import { Toast } from '@capacitor/toast'
import BottomNav from './components/BottomNav.vue'

const route = useRoute()
const router = useRouter()
const transitionName = ref('fade')
let backListener: { remove: () => Promise<void> } | null = null
let lastBackAt = 0

function depth(path: string): number {
  if (path.startsWith('/repo') || path.startsWith('/settings')) return 2
  if (path.startsWith('/about')) return 1
  return 0
}

watch(
  () => route.fullPath,
  (to, from) => {
    transitionName.value = depth(to) >= depth(from) ? 'slide-left' : 'slide-right'
  },
)

const hasNav = computed(() => true)

onMounted(async () => {
  if (!Capacitor.isNativePlatform()) return
  backListener = await CapacitorApp.addListener('backButton', () => {
    const current = router.currentRoute.value
    if (current.path !== '/') {
      if (window.history.length > 1) router.back()
      else router.replace('/')
      return
    }
    const now = Date.now()
    if (now - lastBackAt < 2000) {
      void CapacitorApp.exitApp()
      return
    }
    lastBackAt = now
    void Toast.show({ text: '再按一次退出 GHLinker', duration: 'short' })
  })
})

onUnmounted(() => {
  void backListener?.remove()
})
</script>

<template>
  <div class="app-shell" :class="{ 'has-nav': hasNav }">
    <div class="page-host">
      <router-view v-slot="{ Component }">
        <transition :name="transitionName">
          <component :is="Component" class="page" />
        </transition>
      </router-view>
    </div>
    <BottomNav v-if="hasNav" />
  </div>
</template>
