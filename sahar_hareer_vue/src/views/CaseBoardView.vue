<template>
  <div class="page wide">
    <div class="page-header">
      <div>
        <h1>Case Board</h1>
        <p>{{ auth.canEdit ? 'Drag cases between columns to update their stage. Every move is saved and recorded in the case history.' : 'Read-only view of cases.' }}</p>
      </div>
      <button v-if="auth.canEdit" class="btn btn-primary" @click="showForm = true">+ Open case</button>
    </div>

    <div class="card filters">
      <input v-model="search" class="input" placeholder="🔍 Search case titles…" />
      <select v-model="type" class="input"><option value="">All types</option><option v-for="t in CASE_TYPES" :key="t">{{ t }}</option></select>
      <select v-model="priority" class="input"><option value="">All priorities</option><option v-for="p in PRIORITIES" :key="p">{{ p }}</option></select>
      <select v-model="worker" class="input">
        <option value="">All caseworkers</option>
        <option value="me">My cases</option>
        <option v-for="s in ui.staff.filter((x) => x.role !== 'viewer')" :key="s._id" :value="s._id">{{ s.name }}</option>
      </select>
      <label class="check"><input v-model="overdueOnly" type="checkbox" /> Overdue</label>
      <label class="check"><input v-model="escalatedOnly" type="checkbox" /> Escalated</label>
    </div>

    <LoadingState v-if="loading" text="Loading cases…" />
    <ErrorState v-else-if="error" :message="error" @retry="load" />
    <div v-else class="board">
      <KanbanColumn
        v-for="s in STAGES"
        :key="s"
        :stage="s"
        :cases="filtered.filter((c) => c.stage === s)"
        :can-drop="auth.canEdit"
        :class="{ dim: focusStage && focusStage !== s }"
        @move="move"
      />
    </div>

    <CaseForm v-if="showForm" @close="showForm = false" @saved="showForm = false; load()" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import http from '../api/http';
import { useAuthStore } from '../stores/auth';
import { useUiStore } from '../stores/ui';
import KanbanColumn from '../components/KanbanColumn.vue';
import CaseForm from '../components/CaseForm.vue';
import LoadingState from '../components/LoadingState.vue';
import ErrorState from '../components/ErrorState.vue';
import { STAGES, CASE_TYPES, PRIORITIES } from '../utils/constants';

const auth = useAuthStore();
const ui = useUiStore();
const cases = ref([]);
const loading = ref(true);
const error = ref('');
const showForm = ref(false);
const route = useRoute();
// Filters can come from dashboard drill-down links, e.g. /cases?type=Housing
const search = ref('');
const type = ref(route.query.type || '');
const priority = ref(route.query.priority || '');
const worker = ref(route.query.assignedTo || '');
const overdueOnly = ref(route.query.overdue === 'true');
const escalatedOnly = ref(route.query.escalated === 'true');
const focusStage = ref(route.query.stage || '');

const PRIORITY_ORDER = { Urgent: 0, High: 1, Medium: 2, Low: 3 };

// Client-side filtering so the board reacts instantly while typing
const filtered = computed(() => {
  const q = search.value.toLowerCase();
  return cases.value
    .filter((c) => !q || c.title.toLowerCase().includes(q) || `${c.client?.firstName} ${c.client?.lastName}`.toLowerCase().includes(q))
    .filter((c) => !type.value || c.type === type.value)
    .filter((c) => !priority.value || c.priority === priority.value)
    .filter((c) => !worker.value || (worker.value === 'me' ? c.assignedTo?._id === auth.user?._id : c.assignedTo?._id === worker.value))
    .filter((c) => !overdueOnly.value || c.isOverdue)
    .filter((c) => !escalatedOnly.value || c.escalation?.isEscalated)
    .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
});

async function load() {
  loading.value = !cases.value.length;
  error.value = '';
  try {
    const { data } = await http.get('/cases');
    cases.value = data;
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}

// Optimistic update: move the card right away, then save via the API (roll back on failure)
async function move({ id, stage }) {
  const c = cases.value.find((x) => x._id === id);
  if (!c || c.stage === stage) return;
  const prev = c.stage;
  c.stage = stage;
  try {
    const { data } = await http.patch(`/cases/${id}/stage`, { stage });
    Object.assign(c, { stage: data.stage, isOverdue: data.isOverdue, resolvedAt: data.resolvedAt });
    ui.notify(`Moved to ${stage}`);
  } catch (e) {
    c.stage = prev;
    ui.notify(e.message, 'error');
  }
}

onMounted(() => {
  load();
  ui.loadStaff().catch(() => {});
});
</script>

<style scoped>
.wide { max-width: 1600px; }
.dim { opacity: 0.45; }
.filters { display: grid; grid-template-columns: 2fr repeat(3, 1fr) auto auto; gap: 10px; padding: 14px; margin-bottom: 16px; align-items: center; }
.board { display: grid; grid-template-columns: repeat(4, minmax(250px, 1fr)); gap: 14px; overflow-x: auto; padding-bottom: 8px; }
@media (max-width: 900px) { .filters { grid-template-columns: 1fr 1fr; } }
</style>
