<script setup lang="ts">
import MaterialIcon from './MaterialIcon.vue'

withDefaults(
  defineProps<{
    icon?: string
    title: string
    message?: string
    actionText?: string
    tone?: 'normal' | 'error'
  }>(),
  { icon: 'info', message: '', actionText: '', tone: 'normal' },
)

defineEmits<{ action: [] }>()
</script>

<template>
  <div class="state-panel">
    <div class="state-panel__icon" :class="{ 'state-panel__icon--error': tone === 'error' }">
      <MaterialIcon :name="icon" :size="28" />
    </div>
    <div class="state-panel__title">{{ title }}</div>
    <div v-if="message" class="state-panel__message">{{ message }}</div>
    <button
      v-if="actionText"
      type="button"
      class="btn btn--tonal state-panel__action"
      @click="$emit('action')"
    >
      {{ actionText }}
    </button>
  </div>
</template>
