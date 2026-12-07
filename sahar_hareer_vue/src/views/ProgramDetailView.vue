<template>
  <div class="page">
    <router-link to="/programs" class="small">← Back to programs</router-link>
    <LoadingState v-if="loading" />
    <ErrorState v-else-if="error" :message="error" @retry="load" />
    <template v-else-if="d">
      <div class="page-header top">
        <div>
          <div class="row gap6"><span class="muted">{{ PROGRAM_ICONS[p.category] }} {{ p.programCode }} · {{ p.category }}</span><StatusBadge :value="p.status" /></div>
          <h1>{{ p.name }}</h1>
          <p>{{ p.description }}</p>
        </div>
        <div class="row">
          <button v-if="auth.canEdit && p.status === 'Active'" class="btn btn-primary" @click="showEnroll = true">+ Enroll client</button>
          <button v-if="auth.can('programs.manage')" class="btn" @click="showEdit = true">✏️ Edit</button>
          <button v-if="auth.isAdmin" class="btn btn-danger" @click="remove">Delete</button>
        </div>
      </div>

      <div class="grid grid-4">
        <StatCard label="Enrolled" :value="`${counts.active} / ${p.capacity}`" icon="👥" :hint="`${Math.max(p.capacity - counts.active, 0)} seats left`" tone="blue" />
        <StatCard label="Completed" :value="counts.Completed || 0" icon="🎓" :hint="completionRate !== null ? `${completionRate}% completion rate` : 'No finished enrollments yet'" tone="green" />
        <StatCard label="Waiting" :value="(counts.Pending || 0) + (counts.Waitlisted || 0)" icon="⏳" :hint="`${counts.Pending || 0} pending · ${counts.Waitlisted || 0} waitlisted`" tone="amber" />
        <StatCard label="Avg. attendance" :value="avgAttendance !== null ? `${avgAttendance}%` : '—'" icon="📋" hint="across active enrollments" tone="teal" />
      </div>

      <div class="layout">
        <div class="card">
          <div class="card-header"><h3>Enrollments {{ auth.role === 'caseworker' ? '(your clients)' : '' }}</h3></div>
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Client</th><th>Status</th><th>Progress</th><th class="hide-sm">Attendance</th><th v-if="auth.canEdit" /></tr></thead>
              <tbody>
                <tr v-for="e in d.enrollments" :key="e._id">
                  <td><router-link :to="`/clients/${e.client._id}`"><strong>{{ e.client.firstName }} {{ e.client.lastName }}</strong></router-link><div class="small muted">{{ e.client.caseNumber }} · since {{ fmtDate(e.enrolledAt) }}</div></td>
                  <td>
                    <select v-if="auth.canEdit" :value="e.status" class="input sm" :aria-label="`Status for ${e.client.firstName}`" @change="setStatus(e, $event.target.value)">
                      <option v-for="s in ENROLLMENT_STATUSES" :key="s">{{ s }}</option>
                    </select>
                    <StatusBadge v-else :value="e.status" />
                  </td>
                  <td class="w140"><div class="progress-track"><div class="progress-fill" :style="{ width: e.progress + '%' }" /></div><span class="small">{{ e.progress }}%</span></td>
                  <td class="hide-sm">{{ e.attendanceRate ?? '—' }}{{ e.attendanceRate !== null && e.attendanceRate !== undefined ? '%' : '' }} <span class="small muted">({{ e.attendance.length }} sessions)</span></td>
                  <td v-if="auth.canEdit" class="actions">
                    <button v-if="e.status === 'Active'" class="btn btn-sm" title="Mark present" @click="attend(e, true)">✓ Present</button>
                    <button v-if="e.status === 'Active'" class="btn btn-sm btn-ghost" title="Mark absent" @click="attend(e, false)">Absent</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <EmptyState v-if="!d.enrollments.length" icon="👥" title="No enrollments yet" />
        </div>
        <div class="col">
          <div class="card">
            <div class="card-header"><h3>Details</h3></div>
            <div class="card-body">
              <dl class="kv">
                <dt>Eligibility</dt><dd>{{ p.eligibility || '—' }}</dd>
                <dt>Schedule</dt><dd>{{ p.schedule || '—' }}</dd>
                <dt>Location</dt><dd>{{ p.location || '—' }} ({{ p.deliveryMethod }})</dd>
                <dt>Dates</dt><dd>{{ fmtDate(p.startDate) }} – {{ fmtDate(p.endDate) }}</dd>
                <dt>Coordinator</dt><dd>{{ p.coordinator?.name || '—' }}</dd>
                <dt>Approval</dt><dd>{{ p.requiresApproval ? 'Staff approval required' : 'Automatic' }}</dd>
              </dl>
            </div>
          </div>
          <div class="card">
            <div class="card-header"><h3>Upcoming sessions</h3></div>
            <ul class="rows">
              <li v-for="s in upcomingSessions" :key="s._id">📅 <div class="grow">{{ s.title }}<div class="small muted">{{ fmtDateTime(s.date) }} · {{ s.location }}</div></div></li>
              <li v-if="!upcomingSessions.length" class="muted">No upcoming sessions.</li>
            </ul>
          </div>
        </div>
      </div>
    </template>
    <ProgramForm v-if="showEdit" :program="d.program" @close="showEdit = false" @saved="showEdit = false; load()" />
    <EnrollDialog v-if="showEnroll" :program="d.program" @close="showEnroll = false" @saved="showEnroll = false; load()" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import http from '../api/http';
import { useAuthStore } from '../stores/auth';
import { useUiStore } from '../stores/ui';
import StatCard from '../components/StatCard.vue';
import StatusBadge from '../components/StatusBadge.vue';
import LoadingState from '../components/LoadingState.vue';
import ErrorState from '../components/ErrorState.vue';
import EmptyState from '../components/EmptyState.vue';
import ProgramForm from '../components/ProgramForm.vue';
import EnrollDialog from '../components/EnrollDialog.vue';
import { ENROLLMENT_STATUSES, PROGRAM_ICONS } from '../utils/constants';
import { fmtDate, fmtDateTime } from '../utils/format';

const props = defineProps({ id: { type: String, required: true } });
const auth = useAuthStore();
const ui = useUiStore();
const router = useRouter();
const d = ref(null);
const loading = ref(true);
const error = ref('');
const showEdit = ref(false);
const showEnroll = ref(false);
const p = computed(() => d.value.program);
const counts = computed(() => {
  const c = {};
  d.value.enrollments.forEach((e) => { c[e.status] = (c[e.status] || 0) + 1; });
  c.active = (c.Active || 0) + (c.Pending || 0);
  return c;
});
const completionRate = computed(() => { const f = (counts.value.Completed || 0) + (counts.value.Withdrawn || 0); return f ? Math.round(((counts.value.Completed || 0) / f) * 100) : null; });
const avgAttendance = computed(() => {
  const r = d.value.enrollments.filter((e) => e.status === 'Active' && e.attendanceRate !== null && e.attendanceRate !== undefined).map((e) => e.attendanceRate);
  return r.length ? Math.round(r.reduce((a, b) => a + b, 0) / r.length) : null;
});
const upcomingSessions = computed(() => (p.value.sessions || []).filter((s) => new Date(s.date) >= new Date()).sort((a, b) => new Date(a.date) - new Date(b.date)));

async function load() {
  loading.value = !d.value;
  error.value = '';
  try { d.value = (await http.get(`/programs/${props.id}`)).data; } catch (e) { error.value = e.message; } finally { loading.value = false; }
}
async function setStatus(e, status) {
  try { await http.patch(`/enrollments/${e._id}`, { status }); ui.notify(`Enrollment ${status.toLowerCase()}`); load(); } catch (err) { ui.notify(err.message, 'error'); load(); }
}
async function attend(e, present) {
  try { await http.post(`/enrollments/${e._id}/attendance`, { present, session: `Session ${e.attendance.length + 1}` }); ui.notify(present ? 'Marked present' : 'Marked absent'); load(); } catch (err) { ui.notify(err.message, 'error'); }
}
async function remove() {
  if (!(await ui.confirm({ title: 'Delete program?', message: 'Programs with active enrollments cannot be deleted. This cannot be undone.', confirmText: 'Delete', danger: true }))) return;
  try { await http.delete(`/programs/${props.id}`); ui.notify('Program deleted'); router.push('/programs'); } catch (e) { ui.notify(e.message, 'error'); }
}
onMounted(load);
</script>

<style scoped>
.top { margin-top: 12px; }
.gap6 { gap: 6px; }
.page-header h1 { margin-top: 6px; }
.page-header p { max-width: 720px; }
.layout { display: grid; grid-template-columns: 1.5fr 1fr; gap: 18px; margin-top: 18px; align-items: start; }
.col { display: flex; flex-direction: column; gap: 18px; }
.input.sm { padding: 5px 8px; width: auto; font-size: 13px; }
.w140 { width: 140px; }
.actions { white-space: nowrap; }
.rows { list-style: none; margin: 0; padding: 0; }
.rows li { display: flex; gap: 10px; padding: 12px 20px; border-bottom: 1px solid #eef2f6; }
.grow { flex: 1; }
@media (max-width: 1000px) { .layout { grid-template-columns: 1fr; } }
</style>
