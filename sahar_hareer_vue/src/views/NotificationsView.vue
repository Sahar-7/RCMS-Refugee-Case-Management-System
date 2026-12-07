<template>
  <div class="page">
    <div class="page-header">
      <div><h1>Notifications</h1><p>Updates about your clients, cases, documents and messages.</p></div>
      <div class="row">
        <router-link to="/settings" class="btn">⚙️ Preferences</router-link>
        <button class="btn" :disabled="!items.some((n) => !n.readAt)" @click="readAll">Mark all as read</button>
      </div>
    </div>
    <div class="card filters-bar">
      <select v-model="category" class="input" @change="load">
        <option value="">All types</option>
        <option v-for="c in CATS" :key="c.key" :value="c.key">{{ c.icon }} {{ c.label }}</option>
      </select>
      <label class="check"><input v-model="unread" type="checkbox" @change="load" /> Unread only</label>
    </div>
    <ErrorState v-if="error" :message="error" @retry="load" />
    <div v-else class="card">
      <LoadingState v-if="loading" />
      <ul v-else class="list">
        <li v-for="n in items" :key="n._id" :class="{ unread: !n.readAt }">
          <button class="item" @click="go(n)">
            <span class="ico" aria-hidden="true">{{ CATS.find((c) => c.key === n.category)?.icon || '🔔' }}</span>
            <span class="grow"><strong>{{ n.title }}</strong><span class="small muted">{{ n.message }}</span></span>
            <span class="small muted">{{ timeAgo(n.createdAt) }}</span>
          </button>
        </li>
      </ul>
      <EmptyState v-if="!loading && !items.length" icon="🔔" title="You're all caught up" />
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import http from '../api/http';
import { useUiStore } from '../stores/ui';
import LoadingState from '../components/LoadingState.vue';
import ErrorState from '../components/ErrorState.vue';
import EmptyState from '../components/EmptyState.vue';
import { timeAgo } from '../utils/format';

const CATS = [
  { key: 'messages', icon: '💬', label: 'Messages' }, { key: 'documents', icon: '📄', label: 'Documents' }, { key: 'tasks', icon: '✅', label: 'Tasks' },
  { key: 'appointments', icon: '📅', label: 'Appointments' }, { key: 'cases', icon: '🗂️', label: 'Cases' }, { key: 'programs', icon: '🎓', label: 'Programs' },
  { key: 'clients', icon: '👤', label: 'Clients' }, { key: 'system', icon: '🔔', label: 'System' },
];
const ui = useUiStore();
const router = useRouter();
const items = ref([]);
const loading = ref(true);
const error = ref('');
const category = ref('');
const unread = ref(false);

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const { data } = await http.get('/notifications', { params: { limit: 100, category: category.value || undefined, unread: unread.value || undefined } });
    items.value = data.items;
    ui.unreadNotifications = data.unread;
  } catch (e) { error.value = e.message; } finally { loading.value = false; }
}
async function go(n) {
  if (!n.readAt) { await http.patch(`/notifications/${n._id}/read`).catch(() => {}); n.readAt = new Date(); ui.unreadNotifications = Math.max(0, ui.unreadNotifications - 1); }
  if (n.link) router.push(n.link);
}
async function readAll() { await http.patch('/notifications/read-all'); ui.unreadNotifications = 0; load(); }
onMounted(load);
</script>

<style scoped>
.list { list-style: none; margin: 0; padding: 0; }
.item { width: 100%; display: flex; gap: 14px; align-items: center; padding: 14px 20px; border: none; border-bottom: 1px solid #eef2f6; background: none; text-align: start; font: inherit; cursor: pointer; }
.item:hover { background: #f8fbff; }
.unread .item { background: #f3f8ff; }
.ico { font-size: 20px; }
.grow { flex: 1; display: flex; flex-direction: column; min-width: 0; }
</style>
