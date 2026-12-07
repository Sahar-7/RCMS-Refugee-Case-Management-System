<template>
  <div class="loading">
    <div class="spinner" />
    <span>{{ text }}</span>
  </div>
</template>

<script setup>
defineProps({ text: { type: String, default: 'Loading…' } });
</script>

<style scoped>
.loading { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 60px 20px; color: var(--muted); }
.spinner { width: 34px; height: 34px; border: 3px solid #dbe4ef; border-top-color: var(--primary); border-radius: 50%; animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
</style>
