<template>
  <div class="portal">
    <header class="p-header">
      <div class="p-inner">
        <router-link to="/portal" class="p-brand">
          <span class="logo" aria-hidden="true">R</span>
          <span class="org">{{ auth.organization?.name || 'RCMS' }}</span>
        </router-link>
        <div class="spacer" />
        <LanguageSwitcher class="hide-xs" />
        <NotificationBell
          all-link="/portal/notifications"
          :title="i18n.t('notifications.title')"
          :mark-all-text="i18n.t('notifications.markAll')"
          :empty-text="i18n.t('notifications.empty')"
          :all-text="i18n.t('common.viewAll')"
        />
        <router-link to="/portal/profile" class="me" :aria-label="i18n.t('nav.profile')">
          <span class="avatar">{{ initials(auth.user?.name) }}</span>
        </router-link>
      </div>
      <nav class="p-nav p-inner" aria-label="Portal navigation">
        <router-link v-for="n in nav" :key="n.to" :to="n.to" :class="['p-link', { active: isActive(n.to) }]">
          <span aria-hidden="true">{{ n.icon }}</span> {{ i18n.t(n.label) }}
        </router-link>
        <div class="spacer" />
        <button class="link-btn signout" @click="logout">{{ i18n.t('nav.signOut') }}</button>
      </nav>
    </header>

    <main id="main" class="p-main p-inner" tabindex="-1">
      <router-view v-slot="{ Component, route }">
        <transition name="fade" mode="out-in">
          <component :is="Component" :key="route.path" />
        </transition>
      </router-view>
    </main>

    <!-- Mobile bottom navigation -->
    <nav class="tabbar" aria-label="Portal navigation (mobile)">
      <router-link v-for="n in mobileNav" :key="n.to" :to="n.to" :class="['tb', { active: isActive(n.to) }]">
        <span class="tb-icon" aria-hidden="true">{{ n.icon }}</span>
        <span class="tb-label">{{ i18n.t(n.label) }}</span>
      </router-link>
      <button :class="['tb', { active: moreOpen }]" :aria-expanded="moreOpen" @click="moreOpen = !moreOpen">
        <span class="tb-icon" aria-hidden="true">☰</span><span class="tb-label">{{ i18n.t('nav.more') }}</span>
      </button>
    </nav>
    <div v-if="moreOpen" class="sheet-backdrop" @click="moreOpen = false" />
    <div v-if="moreOpen" class="sheet">
      <router-link v-for="n in moreNav" :key="n.to" :to="n.to" class="sheet-link" @click="moreOpen = false">
        <span aria-hidden="true">{{ n.icon }}</span> {{ i18n.t(n.label) }}
      </router-link>
      <div class="sheet-lang"><LanguageSwitcher /></div>
      <button class="btn signout-m" @click="logout">{{ i18n.t('nav.signOut') }}</button>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import NotificationBell from '../components/NotificationBell.vue';
import LanguageSwitcher from '../components/LanguageSwitcher.vue';
import { useAuthStore } from '../stores/auth';
import { useUiStore } from '../stores/ui';
import { useI18n } from '../i18n';
import { initials } from '../utils/format';

const auth = useAuthStore();
const ui = useUiStore();
const i18n = useI18n();
const route = useRoute();
const router = useRouter();
const moreOpen = ref(false);

const nav = [
  { to: '/portal', icon: '🏠', label: 'nav.home' },
  { to: '/portal/case', icon: '🗂️', label: 'nav.case' },
  { to: '/portal/tasks', icon: '✅', label: 'nav.tasks' },
  { to: '/portal/appointments', icon: '📅', label: 'nav.appointments' },
  { to: '/portal/documents', icon: '📄', label: 'nav.documents' },
  { to: '/portal/programs', icon: '🎓', label: 'nav.programs' },
  { to: '/portal/messages', icon: '💬', label: 'nav.messages' },
];
const mobileNav = nav.filter((n) => ['/portal', '/portal/tasks', '/portal/appointments', '/portal/messages'].includes(n.to));
const moreNav = [...nav.filter((n) => !mobileNav.includes(n)), { to: '/portal/notifications', icon: '🔔', label: 'nav.notifications' }, { to: '/portal/profile', icon: '👤', label: 'nav.profile' }];
const isActive = (to) => (to === '/portal' ? route.path === '/portal' : route.path.startsWith(to));

onMounted(() => {
  if (auth.user?.preferredLanguage && !localStorage.getItem('rcms_lang')) i18n.setLanguage(auth.user.preferredLanguage);
  i18n.apply();
  ui.startPolling(false, false);
});
onBeforeUnmount(() => {
  ui.stopPolling();
  document.documentElement.setAttribute('dir', 'ltr');
});

async function logout() {
  ui.stopPolling();
  await auth.logout();
  router.push('/login');
}
</script>

<style scoped>
.portal { min-height: 100vh; background: #f3f6f9; font-size: 16px; padding-bottom: 80px; }
.p-inner { max-width: 1080px; margin: 0 auto; padding-left: 20px; padding-right: 20px; }
.p-header { background: #fff; border-bottom: 1px solid var(--border); position: sticky; top: 0; z-index: 30; }
.p-header > .p-inner { display: flex; align-items: center; gap: 12px; height: 64px; }
.p-brand { display: flex; align-items: center; gap: 10px; color: var(--text); font-weight: 700; min-width: 0; }
.p-brand:hover { text-decoration: none; }
.logo { width: 36px; height: 36px; border-radius: 10px; background: linear-gradient(135deg, #0e9f8c, #2d7dd2); color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 800; flex-shrink: 0; }
.org { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 15px; }
.me .avatar { background: #0e9f8c; }
.p-nav { display: flex; gap: 4px; align-items: center; overflow-x: auto; }
.p-link { padding: 12px 12px; color: #475569; font-weight: 500; border-bottom: 3px solid transparent; white-space: nowrap; font-size: 15px; }
.p-link:hover { color: var(--text); text-decoration: none; }
.p-link.active { color: #0b7a6b; border-bottom-color: #0e9f8c; font-weight: 600; }
.signout { white-space: nowrap; color: var(--muted); }
.p-main { padding-top: 24px; padding-bottom: 32px; outline: none; }
.tabbar, .sheet, .sheet-backdrop { display: none; }
@media (max-width: 760px) {
  .p-nav { display: none; }
  .hide-xs { display: none; }
  .p-inner { padding-left: 14px; padding-right: 14px; }
  .tabbar { display: grid; grid-template-columns: repeat(5, 1fr); position: fixed; bottom: 0; left: 0; right: 0; background: #fff; border-top: 1px solid var(--border); z-index: 40; padding-bottom: env(safe-area-inset-bottom); }
  .tb { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 8px 2px 10px; color: #64748b; font-size: 11.5px; background: none; border: none; font: inherit; cursor: pointer; }
  .tb:hover { text-decoration: none; }
  .tb.active { color: #0b7a6b; font-weight: 600; }
  .tb-icon { font-size: 21px; }
  .tb-label { font-size: 11.5px; text-align: center; line-height: 1.2; }
  .sheet-backdrop { display: block; position: fixed; inset: 0; background: rgba(15, 23, 42, 0.4); z-index: 41; }
  .sheet { display: flex; flex-direction: column; position: fixed; left: 0; right: 0; bottom: 64px; background: #fff; border-radius: 18px 18px 0 0; padding: 14px; z-index: 42; box-shadow: var(--shadow-lg); }
  .sheet-link { padding: 14px 12px; font-size: 17px; color: var(--text); border-radius: 10px; }
  .sheet-link:hover { background: #f3f6f9; text-decoration: none; }
  .sheet-lang { padding: 12px; }
  .signout-m { margin: 6px 12px; }
}
</style>
