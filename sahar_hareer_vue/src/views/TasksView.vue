<template>
  <div class="page">
    <div class="page-header">
      <div><h1>Tasks</h1><p>Tasks for clients (shown in their portal) and for staff.</p></div>
      <button v-if="auth.canEdit" class="btn btn-primary" @click="edit(null)">+ New task</button>
    </div>

    <div class="tabs" role="tablist">
      <button v-for="v in views" :key="v.key" role="tab" :aria-selected="view === v.key" :class="['tab', { active: view === v.key }]" @click="view = v.key; reload()">{{ v.label }}</button>
    </div>
    <div class="card filters-bar">
      <input v-model="search" class="input grow" placeholder="🔍 Search tasks…" @input="debounced" />
      <select v-model="audience" class="input" @change="reload"><option value="">Clients & staff</option><option value="client">Client tasks</option><option value="staff">Staff tasks</option></select>
      <select v-model="priority" class="input" @change="reload"><option value="">Any priority</option><option v-for="p in PRIORITIES" :key="p">{{ p }}</option></select>
      <label class="check"><input v-model="mine" type="checkbox" @change="reload" /> Created by or assigned to me</label>
    </div>

    <ErrorState v-if="error" :message="error" @retry="load" />
    <div v-else class="card">
      <LoadingState v-if="loading" />
      <template v-else>
        <ul class="list">
          <li v-for="t in items" :key="t._id" :class="{ overdue: t.isOverdue }">
            <span class="state" aria-hidden="true">{{ t.status === 'Completed' ? '✅' : t.status === 'Submitted' ? '⏳' : t.status === 'Cancelled' ? '✖️' : '⬜' }}</span>
            <div class="grow">
              <div class="row gap6"><strong>{{ t.title }}</strong><span :class="['badge', t.audience === 'client' ? 'b-teal' : 'b-gray']">{{ t.audience === 'client' ? 'Client' : 'Staff' }}</span><StatusBadge v-if="t.priority !== 'Medium'" :value="t.priority" /></div>
              <div class="small muted">
                <router-link v-if="t.client" :to="`/clients/${t.client._id}`">{{ t.client.firstName }} {{ t.client.lastName }}</router-link>
                <span v-if="t.audience === 'staff' && t.assignedTo"> · 👤 {{ t.assignedTo.name }}</span>
                <span v-if="t.case"> · 🗂️ {{ t.case.title }}</span><span v-if="t.program"> · 🎓 {{ t.program.name }}</span>
              </div>
              <div v-if="t.clientNote" class="small note">💬 Client: “{{ t.clientNote }}”</div>
            </div>
            <span v-if="t.dueDate" :class="['small', 'due', { late: t.isOverdue }]">{{ t.status === 'Open' ? dueLabel(t.dueDate) : fmtDate(t.dueDate) }}</span>
            <StatusBadge :value="t.status" />
            <div v-if="auth.canEdit" class="row actions">
              <button v-if="t.status === 'Submitted'" class="btn btn-sm btn-primary" @click="setStatus(t, 'Completed')">Verify</button>
              <button v-if="t.status === 'Submitted'" class="btn btn-sm" @click="setStatus(t, 'Open')">Send back</button>
              <button v-if="t.status === 'Open'" class="btn btn-sm" @click="setStatus(t, 'Completed')">Complete</button>
              <button v-if="['Completed', 'Cancelled'].includes(t.status)" class="btn btn-sm btn-ghost" @click="setStatus(t, 'Open')">Reopen</button>
              <button class="btn btn-sm btn-ghost" aria-label="Edit task" @click="edit(t)">✏️</button>
            </div>
          </li>
        </ul>
        <EmptyState v-if="!items.length" icon="✅" title="No tasks here" text="Try another tab or filter." />
        <PaginationBar :page="page" :pages="pages" :total="total" :limit="20" @change="(p) => { page = p; load(); }" />
      </template>
    </div>
    <TaskForm v-if="showForm" :task="editing" @close="showForm = false" @saved="showForm = false; load()" />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import http from '../api/http';
import { useAuthStore } from '../stores/auth';
import { useUiStore } from '../stores/ui';
import StatusBadge from '../components/StatusBadge.vue';
import LoadingState from '../components/LoadingState.vue';
import ErrorState from '../components/ErrorState.vue';
import EmptyState from '../components/EmptyState.vue';
import PaginationBar from '../components/PaginationBar.vue';
import TaskForm from '../components/TaskForm.vue';
import { PRIORITIES } from '../utils/constants';
import { dueLabel, fmtDate } from '../utils/format';

const auth = useAuthStore();
const ui = useUiStore();
const views = [
  { key: 'open', label: 'Open', params: { status: 'Open' } },
  { key: 'review', label: 'Waiting for review', params: { status: 'Submitted' } },
  { key: 'overdue', label: 'Overdue', params: { overdue: true } },
  { key: 'done', label: 'Completed', params: { status: 'Completed' } },
  { key: 'all', label: 'All', params: {} },
];
const view = ref('open');
const items = ref([]);
const total = ref(0);
const pages = ref(1);
const page = ref(1);
const search = ref('');
const audience = ref('');
const priority = ref('');
const mine = ref(false);
const loading = ref(true);
const error = ref('');
const showForm = ref(false);
const editing = ref(null);

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const params = { ...views.find((v) => v.key === view.value).params, page: page.value, search: search.value || undefined, audience: audience.value || undefined, priority: priority.value || undefined, mine: mine.value || undefined };
    const { data } = await http.get('/tasks', { params });
    items.value = data.items; total.value = data.total; pages.value = data.pages;
  } catch (e) { error.value = e.message; } finally { loading.value = false; }
}
function reload() { page.value = 1; load(); }
let timer;
function debounced() { clearTimeout(timer); timer = setTimeout(reload, 300); }
function edit(t) { editing.value = t; showForm.value = true; }
async function setStatus(t, status) {
  try { await http.patch(`/tasks/${t._id}/status`, { status }); ui.notify(`Task ${status === 'Open' ? 'reopened' : status.toLowerCase()}`); load(); } catch (e) { ui.notify(e.message, 'error'); }
}
onMounted(load);
</script>

<style scoped>
.list { list-style: none; margin: 0; padding: 0; }
.list li { display: flex; align-items: center; gap: 14px; padding: 14px 20px; border-bottom: 1px solid #eef2f6; flex-wrap: wrap; }
.list li.overdue { background: #fffafa; }
.state { font-size: 18px; }
.grow { flex: 1; min-width: 220px; }
.gap6 { gap: 6px; }
.note { color: #475569; margin-top: 2px; }
.due { min-width: 90px; text-align: end; }
.late { color: var(--danger); font-weight: 600; }
.actions { gap: 6px; }
</style>
