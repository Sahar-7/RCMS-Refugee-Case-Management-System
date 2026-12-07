<template>
  <teleport to="body">
    <div class="overlay" @mousedown.self="$emit('close')" @keydown.esc="$emit('close')">
      <div ref="box" class="modal card" :style="{ maxWidth: width }" role="dialog" aria-modal="true" :aria-label="title" tabindex="-1">
        <div class="card-header">
          <h2>{{ title }}</h2>
          <button class="btn btn-ghost btn-sm" aria-label="Close" @click="$emit('close')">✕</button>
        </div>
        <div class="modal-body"><slot /></div>
        <div v-if="$slots.footer" class="modal-footer"><slot name="footer" /></div>
      </div>
    </div>
  </teleport>
</template>

<script setup>
import { ref, onMounted } from 'vue';

defineProps({ title: { type: String, required: true }, width: { type: String, default: '640px' } });
defineEmits(['close']);
const box = ref(null);
onMounted(() => {
  const first = box.value?.querySelector('input, select, textarea');
  (first || box.value)?.focus();
});
</script>

<style scoped>
.overlay { position: fixed; inset: 0; background: rgba(15, 23, 42, 0.5); display: flex; align-items: flex-start; justify-content: center; padding: 40px 16px; z-index: 90; overflow-y: auto; }
.modal { width: 100%; box-shadow: var(--shadow-lg); animation: pop 0.15s ease; outline: none; }
.modal-body { padding: 20px; }
.modal-footer { padding: 14px 20px; border-top: 1px solid var(--border); display: flex; justify-content: flex-end; gap: 10px; flex-wrap: wrap; }
@keyframes pop { from { transform: scale(0.97); opacity: 0; } to { transform: none; opacity: 1; } }
</style>
