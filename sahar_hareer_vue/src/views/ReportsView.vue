<template>
  <div class="page">
    <div class="page-header">
      <div><h1>Reports</h1><p>{{ auth.role === 'caseworker' ? 'Reports cover your own caseload.' : 'Reports cover your whole organization.' }} Exports are logged in the audit trail.</p></div>
    </div>
    <div class="layout">
      <nav class="card menu" aria-label="Reports">
        <button v-for="r in REPORTS" :key="r.key" :class="['item', { active: report === r.key }]" @click="report = r.key; load()">
          <span aria-hidden="true">{{ r.icon }}</span><span><strong>{{ r.label }}</strong><span class="small muted d">{{ r.desc }}</span></span>
        </button>
      </nav>
      <div class="main">
        <div class="card filters-bar">
          <label class="small">From <input v-model="from" type="date" class="input auto" @change="load" /></label>
          <label class="small">To <input v-model="to" type="date" class="input auto" @change="load" /></label>
          <div class="spacer" />
          <template v-if="auth.can('reports.export')">
            <button class="btn" :disabled="!data?.rows.length" @click="exportAs('csv')">⬇ CSV</button>
            <button class="btn" :disabled="!data?.rows.length" @click="exportAs('pdf')">⬇ PDF</button>
          </template>
          <span v-else class="small muted">Ask an admin for export permission</span>
        </div>
        <LoadingState v-if="loading" />
        <ErrorState v-else-if="error" :message="error" @retry="load" />
        <template v-else-if="data">
          <ChartCard v-if="chart" :title="data.title" :type="chart.type || 'bar'" :labels="chart.labels" :values="chart.values" :datasets="chart.datasets" height="260px" />
          <div class="card table-card">
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th v-for="c in data.columns" :key="c">{{ c }}</th></tr></thead>
                <tbody><tr v-for="(row, i) in data.rows" :key="i"><td v-for="(cell, j) in row" :key="j">{{ cell }}</td></tr></tbody>
              </table>
            </div>
            <EmptyState v-if="!data.rows.length" icon="📊" title="No records for this period" />
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import http, { download } from '../api/http';
import { useAuthStore } from '../stores/auth';
import { useUiStore } from '../stores/ui';
import ChartCard from '../components/ChartCard.vue';
import LoadingState from '../components/LoadingState.vue';
import ErrorState from '../components/ErrorState.vue';
import EmptyState from '../components/EmptyState.vue';

const auth = useAuthStore();
const ui = useUiStore();
const REPORTS = [
  { key: 'cases', icon: '🗂️', label: 'Cases', desc: 'Opened, resolved and time to resolve' },
  { key: 'programs', icon: '🎓', label: 'Programs', desc: 'Enrollment and completion' },
  { key: 'caseworkers', icon: '🧑‍💼', label: 'Caseworker workload', desc: 'Clients, cases and overdue items' },
  { key: 'clients', icon: '👥', label: 'Client registrations', desc: 'New clients by month and category' },
  { key: 'appointments', icon: '📅', label: 'Appointment attendance', desc: 'Completed, missed and cancelled' },
  { key: 'referrals', icon: '🤝', label: 'Referral outcomes', desc: 'Success rate by category' },
  { key: 'tasks', icon: '⏰', label: 'Overdue tasks', desc: 'Open tasks past their due date' },
];
const report = ref('cases');
const from = ref(new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10));
const to = ref(new Date().toISOString().slice(0, 10));
const data = ref(null);
const loading = ref(true);
const error = ref('');

// Pick a sensible chart for each report
const chart = computed(() => {
  const d = data.value;
  if (!d?.rows.length) return null;
  const col = (i) => d.rows.map((r) => (typeof r[i] === 'number' ? r[i] : parseFloat(r[i]) || 0));
  const labels = d.rows.map((r) => r[0]);
  switch (report.value) {
    case 'cases': return { type: 'bar', labels, datasets: [{ label: 'Opened', values: col(1) }, { label: 'Resolved', values: col(2), color: '#0e9f8c' }] };
    case 'programs': return { type: 'stacked', labels, datasets: [{ label: 'Active', values: col(4) }, { label: 'Completed', values: col(5), color: '#0e9f8c' }] };
    case 'caseworkers': return { type: 'bar', labels, datasets: [{ label: 'Open cases', values: col(3) }, { label: 'Overdue cases', values: col(4), color: '#d93a3a' }] };
    case 'appointments': return { type: 'stacked', labels, datasets: [{ label: 'Completed', values: col(2), color: '#0e9f8c' }, { label: 'No-show', values: col(3), color: '#d93a3a' }, { label: 'Cancelled', values: col(4), color: '#5b6b82' }] };
    case 'referrals': return { type: 'stacked', labels, datasets: [{ label: 'Completed', values: col(2), color: '#0e9f8c' }, { label: 'Declined', values: col(3), color: '#d93a3a' }, { label: 'Open', values: col(4) }] };
    case 'clients': {
      const months = [...new Set(d.rows.map((r) => r[0]))];
      return { type: 'bar', labels: months, values: months.map((m) => d.rows.filter((r) => r[0] === m).reduce((a, r) => a + r[2], 0)) };
    }
    default: return null;
  }
});

async function load() {
  loading.value = true;
  error.value = '';
  try { data.value = (await http.get(`/reports/${report.value}`, { params: { from: from.value, to: to.value } })).data; } catch (e) { error.value = e.message; } finally { loading.value = false; }
}
async function exportAs(format) {
  try { await download('/reports/export', { report: report.value, format, from: from.value, to: to.value }, `rcms-${report.value}.${format}`); ui.notify(`${format.toUpperCase()} downloaded`); } catch (e) { ui.notify(e.message, 'error'); }
}
onMounted(load);
</script>

<style scoped>
.layout { display: grid; grid-template-columns: 270px 1fr; gap: 18px; align-items: start; }
.menu { padding: 6px; display: flex; flex-direction: column; position: sticky; top: 80px; }
.item { display: flex; gap: 12px; align-items: flex-start; text-align: start; border: none; background: none; padding: 11px 12px; border-radius: 8px; cursor: pointer; font: inherit; }
.item:hover { background: #f6f9fc; }
.item.active { background: var(--primary-50); }
.item > span:last-child { display: flex; flex-direction: column; }
.d { margin-top: 1px; }
.main { min-width: 0; display: flex; flex-direction: column; gap: 16px; }
.main .filters-bar { margin: 0; }
.auto { width: auto !important; min-width: 0 !important; margin-inline-start: 6px; }
@media (max-width: 900px) { .layout { grid-template-columns: 1fr; } .menu { position: static; flex-direction: row; overflow-x: auto; } .item .d { display: none; } }
</style>
