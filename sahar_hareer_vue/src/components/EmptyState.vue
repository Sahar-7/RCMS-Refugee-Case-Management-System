<template>
  <div class="empty-state">
    <div class="icon" aria-hidden="true">{{ icon }}</div>
    <h3>{{ title }}</h3>
    <p v-if="text">{{ text }}</p>
    <slot />
  </div>
</template>

<script setup>
defineProps({ icon: { type: String, default: '📭' }, title: { type: String, required: true }, text: { type: String, default: '' } });
</script>

<style scoped>
.empty-state { text-align: center; padding: 44px 20px; color: var(--muted); display: flex; flex-direction: column; align-items: center; gap: 8px; }
.icon { font-size: 34px; }
h3 { color: var(--text); }
p { margin: 0; max-width: 420px; }
</style>
