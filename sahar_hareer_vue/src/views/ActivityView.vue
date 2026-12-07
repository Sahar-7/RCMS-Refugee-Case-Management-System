<template>
  <div class="page">
    <div class="page-header">
      <div><h1>Audit Log</h1><p>Read-only record of sign-ins, changes, exports and security events. Entries cannot be edited or deleted.</p></div>
    </div>
    <div class="card filters-bar">
      <select v-model="entity" class="input" @change="reload"><option value="">All records</option><option v-for="e in ENTITIES" :key="e">{{ e }}</option></select>
      <select v-model="action" class="input" @change="reload"><option value="">All actions</option><option v-for="a in ACTIONS" :key="a">{{ a }}</option></select>
      <label class="small">From <input v-model="from" type="date" class="input auto" @change="reload" /></label>
      <label class="small">To <input v-model="to" type="date" class="input auto" @change="reload" /></label>
    </div>
    <ErrorState v-if="error" :message="error" @retry="load" />
    <div v-else class="card">
      <LoadingState v-if="loading" />
      <template v-else>
        <ul class="feed">
          <li v-for="a in items" :key="a._id">
            <span :class="['icon', a.action]" aria-hidden="true">{{ ICONS[a.action] || '•' }}</span>
            <div class="grow">
              <div><strong>{{ a.userName || 'System' }}</strong> <span v-if="a.userRole" class="small muted">({{ a.userRole }})</span> · {{ a.message }}</div>
              <div class="small muted">{{ a.entity }} · {{ a.action }} · {{ fmtDateTime(a.createdAt) }}</div>
            </div>
            <span class="small muted">{{ timeAgo(a.createdAt) }}</span>
          </li>
        </ul>
        <EmptyState v-if="!items.length" icon="🛡️" title="No activity for these filters" />
        <PaginationBar :page="page" :pages="pages" :total="total" :limit="50" @change="(p) => { page = p; load(); }" />
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import http from '../api/http';
import LoadingState from '../components/LoadingState.vue';
import ErrorState from '../components/ErrorState.vue';
import EmptyState from '../components/EmptyState.vue';
import PaginationBar from '../components/PaginationBar.vue';
import { fmtDateTime, timeAgo } from '../utils/format';

const ICONS = { create: '➕', update: '✏️', delete: '🗑', login: '🔑', logout: '🚪', login_failed: '⛔', ai: '🤖', export: '⬇️', view: '👁', review: '✅', security: '🛡️', message: '💬' };
const ENTITIES = ['Client', 'Household', 'Case', 'Note', 'Task', 'Program', 'Enrollment', 'Appointment', 'Document', 'Referral', 'Conversation', 'User', 'Report', 'Organization'];
const ACTIONS = Object.keys(ICONS);
const items = ref([]);
const total = ref(0);
const pages = ref(1);
const page = ref(1);
const loading = ref(true);
const error = ref('');
const entity = ref('');
const action = ref('');
const from = ref('');
const to = ref('');

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const { data } = await http.get('/activity', { params: { page: page.value, entity: entity.value || undefined, action: action.value || undefined, from: from.value || undefined, to: to.value ? `${to.value}T23:59:59` : undefined } });
    items.value = data.items; total.value = data.total; pages.value = data.pages;
  } catch (e) { error.value = e.message; } finally { loading.value = false; }
}
function reload() { page.value = 1; load(); }
onMounted(load);
</script>

<style scoped>
.auto { width: auto !important; min-width: 0 !important; margin-inline-start: 6px; }
.feed { list-style: none; margin: 0; padding: 0; }
.feed li { display: flex; align-items: center; gap: 14px; padding: 12px 20px; border-bottom: 1px solid #eef2f6; }
.icon { width: 34px; height: 34px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-shrink: 0; background: #eef2f7; }
.icon.create { background: #e3f6ec; } .icon.update { background: #e6efff; } .icon.delete, .icon.login_failed { background: #fde8e8; } .icon.ai { background: #f0e9ff; } .icon.security { background: #fff3dc; }
.grow { flex: 1; min-width: 0; }
</style>
