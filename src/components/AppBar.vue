<script setup lang="ts">
import { useRouter } from 'vue-router'
import MaterialIcon from './MaterialIcon.vue'

withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    back?: boolean
    loading?: boolean
  }>(),
  { subtitle: '', back: false, loading: false },
)

const router = useRouter()

function goBack(): void {
  if (router.currentRoute.value.path !== '/') router.back()
}
</script>

<template>
  <header class="app-bar">
    <div v-if="loading" class="linear-progress"></div>
    <div class="app-bar__row">
      <button v-if="back" class="icon-btn" type="button" aria-label="返回" @click="goBack">
        <MaterialIcon name="arrow_back" />
      </button>
      <div class="app-bar__titles">
        <div class="app-bar__title">{{ title }}</div>
        <div v-if="subtitle" class="app-bar__subtitle">{{ subtitle }}</div>
      </div>
      <div class="app-bar__actions">
        <slot />
      </div>
    </div>
  </header>
</template>
