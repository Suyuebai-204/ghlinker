<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import MaterialIcon from './MaterialIcon.vue'

const route = useRoute()
const router = useRouter()

const items = [
  { key: 'home', label: '查询', icon: 'search', path: '/' },
  { key: 'repo', label: '仓库', icon: 'list', path: '/repo' },
  { key: 'about', label: '关于', icon: 'info', path: '/about' },
]

const active = computed(() => {
  if (route.path.startsWith('/repo')) return 'repo'
  if (route.path.startsWith('/about') || route.path.startsWith('/settings')) return 'about'
  return 'home'
})

function open(item: (typeof items)[number]): void {
  if (item.key === active.value) return
  if (item.key === 'repo') {
    const recent = useRecent()
    if (recent) {
      router.push(`/repo/${recent.owner}/${recent.repo}`)
      return
    }
    router.push('/')
    return
  }
  router.push(item.path)
}

function useRecent(): { owner: string; repo: string } | null {
  const value = sessionStorage.getItem('ghlinker.currentRepo')
  if (!value) return null
  try {
    return JSON.parse(value) as { owner: string; repo: string }
  } catch {
    return null
  }
}
</script>

<template>
  <nav class="bottom-nav" aria-label="主导航">
    <button
      v-for="item in items"
      :key="item.key"
      type="button"
      class="bottom-nav__item"
      :class="{ 'bottom-nav__item--active': active === item.key }"
      @click="open(item)"
    >
      <span class="bottom-nav__indicator" v-if="active === item.key"></span>
      <MaterialIcon :name="item.icon" :size="24" />
      <span class="bottom-nav__label">{{ item.label }}</span>
    </button>
  </nav>
</template>
