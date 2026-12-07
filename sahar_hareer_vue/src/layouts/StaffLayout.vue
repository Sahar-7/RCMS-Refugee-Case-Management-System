<template>
  <div class="shell">
    <AppSidebar :open="menuOpen" @close="menuOpen = false" />
    <div class="main">
      <header class="topbar">
        <button class="btn btn-ghost menu-btn" aria-label="Open menu" @click="menuOpen = true">☰</button>
        <span class="topbar-title">RCMS</span>
        <div class="spacer" />
        <NotificationBell />
        <span :class="['badge', roleBadge]">{{ auth.user?.role }}</span>
        <span class="hide-sm name">{{ auth.user?.name }}</span>
      </header>
      <main id="main" tabindex="-1">
        <router-view v-slot="{ Component, route }">
          <transition name="fade" mode="out-in">
            <component :is="Component" :key="route.path" />
          </transition>
        </router-view>
      </main>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, onMounted, onBeforeUnmount } from 'vue';
import AppSidebar from '../components/AppSidebar.vue';
import NotificationBell from '../components/NotificationBell.vue';
import { useAuthStore } from '../stores/auth';
import { useUiStore } from '../stores/ui';

const auth = useAuthStore();
const ui = useUiStore();
const menuOpen = ref(false);
const roleBadge = computed(() => ({ admin: 'b-purple', caseworker: 'b-blue', viewer: 'b-gray' }[auth.role] || 'b-gray'));

onMounted(() => {
  document.documentElement.setAttribute('dir', 'ltr');
  document.documentElement.setAttribute('lang', 'en');
  ui.startPolling(true, auth.canEdit);
});
onBeforeUnmount(() => ui.stopPolling());
</script>

<style scoped>
.shell { display: grid; grid-template-columns: 252px 1fr; min-height: 100vh; }
.main { min-width: 0; }
main { outline: none; }
.topbar { display: flex; align-items: center; gap: 12px; padding: 10px 28px; background: var(--surface); border-bottom: 1px solid var(--border); position: sticky; top: 0; z-index: 30; }
.topbar .menu-btn, .topbar .topbar-title { display: none; }
.topbar .menu-btn { font-size: 18px; padding: 4px 10px; }
.topbar-title { font-weight: 700; color: var(--primary); }
.name { font-weight: 500; }
@media (max-width: 900px) {
  .shell { grid-template-columns: 1fr; }
  .topbar .menu-btn, .topbar .topbar-title { display: inline-flex; }
  .topbar { padding: 8px 14px; }
}
</style>
