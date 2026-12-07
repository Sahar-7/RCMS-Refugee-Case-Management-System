<template>
  <div class="page">
    <div class="page-header">
      <div>
        <h1>Good {{ greeting }}, {{ firstName }} 👋</h1>
        <p>{{ data?.scope === 'my caseload' ? 'Your caseload at a glance.' : 'Your organization at a glance.' }}</p>
      </div>
      <div class="row">
        <label class="sr-only" for="range">Date range</label>
        <select id="range" v-model="preset" class="input range" @change="load">
          <option value="30">Last 30 days</option>
          <option value="90">Last 90 days</option>
          <option value="365">Last 12 months</option>
          <option value="730">Last 2 years</option>
        </select>
      </div>
    </div>

    <LoadingState v-if="loading" text="Loading dashboard…" />
    <ErrorState v-else-if="error" :message="error" @retry="load" />

    <template v-else-if="data">
      <div class="grid grid-4">
        <StatCard label="Active clients" :value="data.totals.activeClients" icon="👥" :hint="`${data.totals.households} households`" tone="blue" @click="$router.push('/clients')" />
        <StatCard label="Open cases" :value="data.totals.openCases" icon="🗂️" :hint="`${data.totals.resolvedCases} resolved in total`" tone="teal" @click="$router.push('/cases')" />
        <StatCard label="Needs attention" :value="data.totals.overdueCases + data.totals.overdueTasks" icon="⏰" :hint="`${data.totals.overdueCases} overdue cases · ${data.totals.overdueTasks} overdue tasks`" tone="red" @click="$router.push('/cases?overdue=true')" />
        <StatCard label="Appointments (7 days)" :value="data.totals.upcomingAppointments" icon="📅" hint="Scheduled this week" tone="amber" @click="$router.push('/appointments')" />
      </div>

      <div class="metrics card">
        <router-link v-for="m in metrics" :key="m.label" :to="m.to" class="metric">
          <span class="m-val">{{ m.value }}</span><span class="m-lbl">{{ m.label }}</span>
        </router-link>
      </div>

      <div class="grid grid-2 section">
        <div class="card">
          <div class="card-header"><h3>⚠️ Needs attention</h3><router-link to="/cases?overdue=true" class="small">View all</router-link></div>
          <ul class="list">
            <li v-for="c in attention" :key="c._id" tabindex="0" @click="$router.push(`/cases/${c._id}`)" @keydown.enter="$router.push(`/cases/${c._id}`)">
              <div>
                <strong>{{ c.title }}</strong>
                <div class="small muted">{{ c.client?.firstName }} {{ c.client?.lastName }} · {{ c.assignedTo?.name }}</div>
              </div>
              <div class="right"><StatusBadge :value="c.priority" /><span class="small late">{{ dueLabel(c.dueDate) }}</span></div>
            </li>
            <li v-if="!attention.length" class="empty">Nothing overdue. Great work! 🎉</li>
          </ul>
        </div>
        <div class="card">
          <div class="card-header"><h3>📅 Upcoming appointments</h3><router-link to="/appointments" class="small">View all</router-link></div>
          <ul class="list">
            <li v-for="a in upcoming" :key="a._id" tabindex="0" @click="$router.push(`/clients/${a.client?._id}`)">
              <div class="date-chip"><span>{{ new Date(a.startsAt).toLocaleDateString('en-US', { month: 'short' }) }}</span><strong>{{ new Date(a.startsAt).getDate() }}</strong></div>
              <div class="grow">
                <strong>{{ a.title }}</strong>
                <div class="small muted">{{ a.client?.firstName }} {{ a.client?.lastName }} · {{ fmtDateTime(a.startsAt) }}</div>
              </div>
              <span v-if="a.mode === 'Virtual'" class="badge b-purple">Virtual</span>
            </li>
            <li v-if="!upcoming.length" class="empty">No upcoming appointments.</li>
          </ul>
        </div>
      </div>

      <h2 class="section-title">Cases</h2>
      <div class="grid grid-3">
        <ChartCard title="Cases by stage" type="doughnut" clickable :labels="STAGES" :values="STAGES.map((s) => data.casesByStage[s] || 0)" @select="(e) => $router.push(`/cases?stage=${encodeURIComponent(e.label)}`)" />
        <div class="span-2">
          <ChartCard title="Cases opened vs. resolved" subtitle="by month" type="line" :labels="data.monthly.map((m) => monthLabel(m.month))"
            :datasets="[{ label: 'Opened', values: data.monthly.map((m) => m.opened), color: '#2d7dd2' }, { label: 'Resolved', values: data.monthly.map((m) => m.resolved), color: '#0e9f8c' }]" />
        </div>
      </div>
      <div class="grid grid-3 section">
        <ChartCard title="Cases by type" subtitle="opened in period" clickable :labels="data.casesByType.map((x) => x.type)" :values="data.casesByType.map((x) => x.count)" @select="(e) => $router.push(`/cases?type=${e.label}`)" />
        <ChartCard title="Open caseload per caseworker" type="hbar" clickable :labels="data.caseloadByWorker.map((x) => x.name)" :values="data.caseloadByWorker.map((x) => x.open)" series-label="Open cases"
          @select="(e) => $router.push(`/cases?assignedTo=${data.caseloadByWorker[e.index].userId}`)" />
        <ChartCard title="Avg. days to resolve" subtitle="by case type" :labels="data.avgResolutionDays.map((x) => x.type)" :values="data.avgResolutionDays.map((x) => x.avgDays)" series-label="Days" />
      </div>

      <h2 class="section-title">Programs, tasks & clients</h2>
      <div class="grid grid-3">
        <div class="span-2">
          <ChartCard title="Program enrollment" subtitle="active vs. completed" type="stacked" clickable :labels="data.programs.map((p) => p.name)"
            :datasets="[{ label: 'Active / pending', values: data.programs.map((p) => p.active), color: '#2d7dd2' }, { label: 'Completed', values: data.programs.map((p) => p.completed), color: '#0e9f8c' }, { label: 'Waitlisted', values: data.programs.map((p) => p.waitlisted), color: '#e08a00' }]"
            @select="(e) => $router.push(`/programs/${data.programs[e.index].programId}`)" />
        </div>
        <ChartCard title="Task completion" :subtitle="`${data.taskCompletion.rate}% completed`" type="doughnut" :labels="['Completed', 'Open', 'Waiting for review', 'Overdue']"
          :values="[data.taskCompletion.completed, data.taskCompletion.open - data.taskCompletion.overdue, data.taskCompletion.submitted, data.taskCompletion.overdue]" />
      </div>
      <div class="grid grid-2 section">
        <ChartCard title="Clients by language" type="doughnut" :labels="data.languages.map((x) => x.language)" :values="data.languages.map((x) => x.count)" />
        <ChartCard title="Program completion rate" subtitle="% of finished enrollments that completed" :labels="completionPrograms.map((p) => p.name)" :values="completionPrograms.map((p) => p.completionRate)" series-label="Completion %" />
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import http from '../api/http';
import { useAuthStore } from '../stores/auth';
import StatCard from '../components/StatCard.vue';
import ChartCard from '../components/ChartCard.vue';
import StatusBadge from '../components/StatusBadge.vue';
import LoadingState from '../components/LoadingState.vue';
import ErrorState from '../components/ErrorState.vue';
import { STAGES } from '../utils/constants';
import { dueLabel, fmtDateTime } from '../utils/format';

const auth = useAuthStore();
const loading = ref(true);
const error = ref('');
const data = ref(null);
const attention = ref([]);
const upcoming = ref([]);
const preset = ref('365');

const firstName = computed(() => auth.user?.name?.split(' ')[0] || '');
const greeting = computed(() => { const h = new Date().getHours(); return h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'; });
const monthLabel = (m) => new Date(`${m}-01T12:00:00`).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
const completionPrograms = computed(() => (data.value?.programs || []).filter((p) => p.completionRate !== null));
const metrics = computed(() => {
  const tt = data.value.totals;
  return [
    { label: 'Active programs', value: tt.activePrograms, to: '/programs' },
    { label: 'Active enrollments', value: tt.activeEnrollments, to: '/programs' },
    { label: 'Documents to review', value: tt.pendingDocuments, to: '/documents' },
    { label: 'Escalated cases', value: tt.escalatedCases, to: '/cases?escalated=true' },
    { label: 'Unread messages', value: tt.unreadMessages, to: '/messages' },
    { label: 'Total enrollments', value: tt.totalEnrollments, to: '/reports' },
  ].filter((m) => auth.canEdit || !['/documents', '/messages'].includes(m.to));
});

async function load() {
  loading.value = !data.value;
  error.value = '';
  const from = new Date(Date.now() - Number(preset.value) * 86400000).toISOString().slice(0, 10);
  try {
    const [s, overdue, appts] = await Promise.all([
      http.get('/reports/overview', { params: { from } }),
      http.get('/cases', { params: { overdue: true, sort: 'dueDate' } }),
      http.get('/appointments', { params: { from: new Date().toISOString(), status: 'Scheduled' } }),
    ]);
    data.value = s.data;
    attention.value = overdue.data.slice(0, 5);
    upcoming.value = appts.data.slice(0, 5);
  } catch (e) { error.value = e.message; } finally { loading.value = false; }
}
onMounted(load);
</script>

<style scoped>
.range { width: auto; }
.metrics { display: grid; grid-template-columns: repeat(6, 1fr); margin-top: 18px; padding: 6px; }
.metric { display: flex; flex-direction: column; padding: 10px 14px; border-radius: 8px; color: var(--text); }
.metric:hover { background: #f6f9fc; text-decoration: none; }
.metric + .metric { border-inline-start: 1px solid #eef2f6; }
.m-val { font-size: 20px; font-weight: 700; }
.m-lbl { font-size: 12px; color: var(--muted); }
.section { margin-top: 18px; }
.span-2 { grid-column: span 2; }
.list { list-style: none; margin: 0; padding: 6px 0; }
.list li { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 11px 20px; cursor: pointer; }
.list li:hover { background: #f8fbff; }
.list li.empty { cursor: default; justify-content: center; }
.right { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
.grow { flex: 1; min-width: 0; }
.date-chip { width: 46px; text-align: center; background: var(--primary-50); border-radius: 8px; padding: 4px 0; color: var(--primary); display: flex; flex-direction: column; line-height: 1.2; }
.date-chip span { font-size: 11px; text-transform: uppercase; font-weight: 600; }
.date-chip strong { font-size: 17px; }
@media (max-width: 1100px) { .metrics { grid-template-columns: repeat(3, 1fr); } .span-2 { grid-column: span 2; } }
@media (max-width: 760px) { .metrics { grid-template-columns: repeat(2, 1fr); } .span-2 { grid-column: auto; } .metric + .metric { border: none; } }
</style>
