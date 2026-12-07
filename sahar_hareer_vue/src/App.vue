<template>
  <a href="#main" class="skip-link">Skip to main content</a>
  <router-view />
  <div class="toasts" role="status" aria-live="polite">
    <div v-for="t in ui.toasts" :key="t.id" :class="['toast', t.type]">{{ t.message }}</div>
  </div>
  <ConfirmDialog />
</template>

<script setup>
import { useUiStore } from './stores/ui';
import ConfirmDialog from './components/ConfirmDialog.vue';

const ui = useUiStore();
</script>

<style>
.toasts { position: fixed; right: 20px; bottom: 20px; display: flex; flex-direction: column; gap: 8px; z-index: 120; }
.toast { padding: 12px 16px; border-radius: 10px; color: #fff; background: var(--success); box-shadow: var(--shadow-lg); font-weight: 500; max-width: 380px; animation: slidein 0.2s ease; }
.toast.error { background: var(--danger); }
.toast.info { background: var(--primary); }
@keyframes slidein { from { transform: translateY(10px); opacity: 0; } to { transform: none; opacity: 1; } }
[dir='rtl'] .toasts { right: auto; left: 20px; }
.fade-enter-active, .fade-leave-active { transition: opacity 0.15s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
