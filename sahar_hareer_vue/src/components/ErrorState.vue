<template>
  <div class="error-box" role="alert">
    <div class="err-icon" aria-hidden="true">⚠️</div>
    <div>
      <strong>{{ title }}</strong>
      <p>{{ message }}</p>
      <button class="btn btn-sm" @click="$emit('retry')">{{ retryText }}</button>
    </div>
  </div>
</template>

<script setup>
defineProps({
  message: { type: String, default: 'Could not load data.' },
  title: { type: String, default: 'Something went wrong' },
  retryText: { type: String, default: 'Try again' },
});
defineEmits(['retry']);
</script>

<style scoped>
.error-box { display: flex; gap: 14px; align-items: flex-start; background: #fff6f6; border: 1px solid #f5c9c9; border-radius: var(--radius); padding: 18px 20px; margin: 10px 0; }
.err-icon { font-size: 22px; }
p { margin: 4px 0 10px; color: #7f1d1d; }
</style>
