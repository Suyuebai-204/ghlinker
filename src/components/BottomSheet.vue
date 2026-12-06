<script setup lang="ts">
import MaterialIcon from './MaterialIcon.vue'

defineProps<{ title: string; subtitle?: string }>()
defineEmits<{ close: [] }>()
</script>

<template>
  <Teleport to="body">
    <div class="sheet-backdrop" @click="$emit('close')"></div>
    <section class="sheet" role="dialog" aria-modal="true">
      <div class="sheet__handle"></div>
      <div style="display: flex; align-items: flex-start; gap: 8px">
        <div style="flex: 1; min-width: 0">
          <div class="sheet__title">{{ title }}</div>
          <div v-if="subtitle" class="sheet__subtitle">{{ subtitle }}</div>
        </div>
        <button class="icon-btn" type="button" aria-label="关闭" @click="$emit('close')">
          <MaterialIcon name="close" :size="20" />
        </button>
      </div>
      <slot />
    </section>
  </Teleport>
</template>
