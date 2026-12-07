<template>
  <div class="bell-wrap">
    <button class="btn btn-ghost bell" :aria-label="`Notifications, ${ui.unreadNotifications} unread`" :aria-expanded="open" @click="toggle">
      🔔<span v-if="ui.unreadNotifications" class="dot">{{ ui.unreadNotifications > 9 ? '9+' : ui.unreadNotifications }}</span>
    </button>
    <div v-if="open" class="panel card" role="dialog" aria-label="Notifications">
      <div class="panel-head">
        <strong>{{ title }}</strong>
        <button v-if="items.some((n) => !n.readAt)" class="link-btn small" @click="readAll">{{ markAllText }}</button>
      </div>
      <LoadingState v-if="loading" />
      <ul v-else class="list">
        <li v-for="n in items" :key="n._id" :class="{ unread: !n.readAt }" tabindex="0" @click="openItem(n)" @keydown.enter="openItem(n)">
          <span class="cat" aria-hidden="true">{{ ICONS[n.category] || '🔔' }}</span>
          <div class="grow">
            <div class="t">{{ n.title }}</div>
            <div class="small muted">{{ n.message }}</div>
            <div class="small muted">{{ timeAgo(n.createdAt) }}</div>
          </div>
        </li>
        <li v-if="!items.length" class="none">{{ emptyText }}</li>
      </ul>
      <router-link :to="allLink" class="all" @click="open = false">{{ allText }}</router-link>
    </div>
    <div v-if="open" class="click-away" @click="open = false" />
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import http from '../api/http';
import { useUiStore } from '../stores/ui';
import LoadingState from './LoadingState.vue';
import { timeAgo } from '../utils/format';

defineProps({
  allLink: { type: String, default: '/notifications' },
  title: { type: String, default: 'Notifications' },
  markAllText: { type: String, default: 'Mark all as read' },
  emptyText: { type: String, default: "You're all caught up." },
  allText: { type: String, default: 'View all notifications' },
});
const ICONS = { messages: '💬', documents: '📄', tasks: '✅', appointments: '📅', cases: '🗂️', programs: '🎓', clients: '👤', system: '🔔' };
const ui = useUiStore();
const router = useRouter();
const open = ref(false);
const loading = ref(false);
const items = ref([]);

async function toggle() {
  open.value = !open.value;
  if (!open.value) return;
  loading.value = true;
  try {
    const { data } = await http.get('/notifications', { params: { limit: 8 } });
    items.value = data.items;
    ui.unreadNotifications = data.unread;
  } finally { loading.value = false; }
}
async function openItem(n) {
  if (!n.readAt) {
    await http.patch(`/notifications/${n._id}/read`).catch(() => {});
    ui.unreadNotifications = Math.max(0, ui.unreadNotifications - 1);
  }
  open.value = false;
  if (n.link) router.push(n.link);
}
async function readAll() {
  await http.patch('/notifications/read-all');
  items.value.forEach((n) => { n.readAt = new Date(); });
  ui.unreadNotifications = 0;
}
</script>

<style scoped>
.bell-wrap { position: relative; }
.bell { font-size: 18px; position: relative; padding: 6px 10px; }
.dot { position: absolute; top: 0; right: 2px; background: var(--danger); color: #fff; border-radius: 99px; font-size: 10px; font-weight: 700; min-width: 17px; height: 17px; display: flex; align-items: center; justify-content: center; padding: 0 4px; }
.panel { position: absolute; right: 0; top: 44px; width: 360px; max-width: calc(100vw - 24px); z-index: 60; box-shadow: var(--shadow-lg); overflow: hidden; }
[dir='rtl'] .panel { right: auto; left: 0; }
.panel-head { display: flex; justify-content: space-between; align-items: center; padding: 14px 16px; border-bottom: 1px solid var(--border); }
.list { list-style: none; margin: 0; padding: 0; max-height: 380px; overflow-y: auto; }
.list li { display: flex; gap: 10px; padding: 12px 16px; border-bottom: 1px solid #f1f4f8; cursor: pointer; }
.list li:hover { background: #f8fbff; }
.list li.unread { background: #f3f8ff; }
.list li.unread .t { font-weight: 600; }
.list li.none { justify-content: center; color: var(--muted); cursor: default; padding: 28px; }
.cat { font-size: 18px; }
.grow { flex: 1; min-width: 0; }
.all { display: block; text-align: center; padding: 11px; font-weight: 500; border-top: 1px solid var(--border); }
.click-away { position: fixed; inset: 0; z-index: 55; }
</style>
