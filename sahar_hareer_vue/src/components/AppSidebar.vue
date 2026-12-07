<template>
  <div v-if="open" class="backdrop" @click="$emit('close')" />
  <aside :class="['sidebar', { open }]" aria-label="Main navigation">
    <div class="brand">
      <div class="logo" aria-hidden="true">R</div>
      <div>
        <div class="brand-name">RCMS</div>
        <div class="brand-sub">{{ auth.organization?.name || 'Refugee Case Management' }}</div>
      </div>
    </div>
    <nav>
      <template v-for="group in visibleGroups" :key="group.label">
        <div class="group-label">{{ group.label }}</div>
        <router-link
          v-for="item in group.items"
          :key="item.to"
          :to="item.to"
          :class="['nav-link', { active: isActive(item.to) }]"
          @click="$emit('close')"
        >
          <span class="icon" aria-hidden="true">{{ item.icon }}</span>
          <span class="label">{{ item.label }}</span>
          <span v-if="item.badge" class="badge-count">{{ item.badge }}</span>
        </router-link>
      </template>
    </nav>
    <div class="sidebar-footer">
      <router-link to="/settings" class="user" @click="$emit('close')">
        <span class="avatar">{{ initials(auth.user?.name) }}</span>
        <div class="user-info">
          <div class="user-name">{{ auth.user?.name }}</div>
          <div class="user-email">{{ auth.user?.role }} · {{ auth.user?.email }}</div>
        </div>
      </router-link>
      <button class="btn btn-sm logout" @click="logout">Sign out</button>
    </div>
  </aside>
</template>

<script setup>
import { computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useUiStore } from '../stores/ui';
import { initials } from '../utils/format';

defineProps({ open: { type: Boolean, default: false } });
defineEmits(['close']);

const auth = useAuthStore();
const ui = useUiStore();
const router = useRouter();
const route = useRoute();

const groups = computed(() => [
  { label: 'Overview', items: [
    { to: '/', icon: '📊', label: 'Dashboard' },
    { to: '/reports', icon: '📈', label: 'Reports' },
  ] },
  { label: 'Clients & cases', items: [
    { to: '/clients', icon: '👥', label: 'Clients' },
    { to: '/households', icon: '🏠', label: 'Households' },
    { to: '/cases', icon: '🗂️', label: 'Case Board' },
    { to: '/tasks', icon: '✅', label: 'Tasks' },
  ] },
  { label: 'Services', items: [
    { to: '/programs', icon: '🎓', label: 'Programs' },
    { to: '/appointments', icon: '📅', label: 'Appointments' },
    { to: '/documents', icon: '📄', label: 'Documents', roles: ['admin', 'caseworker'] },
    { to: '/referrals', icon: '🤝', label: 'Referrals' },
  ] },
  { label: 'Communication', items: [
    { to: '/messages', icon: '💬', label: 'Messages', roles: ['admin', 'caseworker'], badge: ui.unreadMessages || null },
  ] },
  { label: 'Administration', items: [
    { to: '/team', icon: '🧑‍💼', label: 'Team' },
    { to: '/activity', icon: '🛡️', label: 'Audit Log', roles: ['admin'] },
    { to: '/settings', icon: '⚙️', label: 'Settings' },
  ] },
]);

const visibleGroups = computed(() => groups.value
  .map((g) => ({ ...g, items: g.items.filter((i) => !i.roles || i.roles.includes(auth.role)) }))
  .filter((g) => g.items.length));

const isActive = (to) => (to === '/' ? route.path === '/' : route.path.startsWith(to));

async function logout() {
  ui.stopPolling();
  await auth.logout();
  router.push('/login');
}
</script>

<style scoped>
.sidebar { background: var(--navy); color: #cdd8e6; display: flex; flex-direction: column; padding: 18px 12px; position: sticky; top: 0; height: 100vh; overflow-y: auto; }
.brand { display: flex; align-items: center; gap: 12px; padding: 2px 8px 18px; }
.logo { width: 38px; height: 38px; border-radius: 10px; background: linear-gradient(135deg, #2d7dd2, #0e9f8c); color: #fff; font-weight: 800; font-size: 18px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.brand-name { color: #fff; font-weight: 700; font-size: 17px; letter-spacing: 0.02em; }
.brand-sub { font-size: 11px; color: #8fa3bb; line-height: 1.3; }
nav { display: flex; flex-direction: column; gap: 1px; flex: 1; }
.group-label { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.08em; color: #6f86a3; font-weight: 600; padding: 14px 12px 6px; }
.nav-link { display: flex; align-items: center; gap: 11px; padding: 8px 12px; border-radius: 8px; color: #cdd8e6; font-weight: 500; transition: background 0.15s; }
.nav-link:hover { background: rgba(255, 255, 255, 0.07); text-decoration: none; color: #fff; }
.nav-link.active { background: rgba(45, 125, 210, 0.3); color: #fff; }
.icon { width: 20px; text-align: center; }
.label { flex: 1; }
.badge-count { background: #e0533d; color: #fff; border-radius: 99px; font-size: 11px; font-weight: 700; padding: 1px 7px; }
.sidebar-footer { border-top: 1px solid rgba(255, 255, 255, 0.1); padding-top: 14px; margin-top: 12px; display: flex; flex-direction: column; gap: 10px; }
.user { display: flex; align-items: center; gap: 10px; min-width: 0; color: inherit; border-radius: 8px; padding: 4px; }
.user:hover { background: rgba(255, 255, 255, 0.06); text-decoration: none; }
.user .avatar { background: #2d7dd2; }
.user-info { min-width: 0; }
.user-name { color: #fff; font-weight: 600; font-size: 13px; }
.user-email { font-size: 11px; color: #8fa3bb; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.logout { background: transparent; color: #cdd8e6; border-color: rgba(255, 255, 255, 0.2); }
.logout:hover { background: rgba(255, 255, 255, 0.08); color: #fff; }
.backdrop { display: none; }
@media (max-width: 900px) {
  .sidebar { position: fixed; left: 0; top: 0; z-index: 50; width: 264px; transform: translateX(-100%); transition: transform 0.2s ease; }
  .sidebar.open { transform: none; }
  .backdrop { display: block; position: fixed; inset: 0; background: rgba(15, 23, 42, 0.45); z-index: 40; }
}
</style>
