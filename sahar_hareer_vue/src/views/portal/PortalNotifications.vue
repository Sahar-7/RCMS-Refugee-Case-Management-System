<template>
  <div>
    <div class="head">
      <h1 class="title">{{ t('notifications.title') }}</h1>
      <button v-if="data?.items.some((n) => !n.readAt)" class="btn" @click="readAll">{{ t('notifications.markAll') }}</button>
    </div>
    <LoadingState v-if="loading" :text="t('common.loading')" />
    <ErrorState v-else-if="error" :message="error" :title="t('common.error')" :retry-text="t('common.retry')" @retry="load" />
    <div v-else-if="data" class="card">
      <EmptyState v-if="!data.items.length" icon="🔔" :title="t('notifications.empty')" />
      <ul class="list">
        <li v-for="n in data.items" :key="n._id" :class="{ unread: !n.readAt }">
          <button class="item" @click="go(n)">
            <span class="ico" aria-hidden="true">{{ ICONS[n.category] || '🔔' }}</span>
            <span class="grow"><strong>{{ n.title }}</strong><span class="small muted">{{ n.message }}</span></span>
            <span class="small muted">{{ i18n.date(n.createdAt) }}</span>
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router';
import http from '../../api/http';
import { useI18n } from '../../i18n';
import { useUiStore } from '../../stores/ui';
import { useAsync } from '../../utils/useAsync';
import LoadingState from '../../components/LoadingState.vue';
import ErrorState from '../../components/ErrorState.vue';
import EmptyState from '../../components/EmptyState.vue';

const ICONS = { messages: '💬', documents: '📄', tasks: '✅', appointments: '📅', cases: '🗂️', programs: '🎓', system: '🔔' };
const i18n = useI18n();
const ui = useUiStore();
const router = useRouter();
const t = (...a) => i18n.t(...a);
const { data, loading, error, load } = useAsync(async () => (await http.get('/notifications', { params: { limit: 50 } })).data);
async function go(n) {
  if (!n.readAt) { await http.patch(`/notifications/${n._id}/read`).catch(() => {}); ui.unreadNotifications = Math.max(0, ui.unreadNotifications - 1); }
  if (n.link) router.push(n.link);
}
async function readAll() {
  await http.patch('/notifications/read-all');
  ui.unreadNotifications = 0;
  await load();
}
</script>

<style scoped>
.head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; gap: 10px; }
.title { font-size: 26px; }
.list { list-style: none; margin: 0; padding: 0; }
.item { width: 100%; display: flex; gap: 12px; align-items: center; padding: 16px 18px; border: none; border-bottom: 1px solid #eef2f6; background: none; text-align: start; font: inherit; cursor: pointer; }
.item:hover { background: #f6faf9; }
.unread .item { background: #f0f8ff; }
.ico { font-size: 22px; }
.grow { flex: 1; display: flex; flex-direction: column; min-width: 0; }
</style>
