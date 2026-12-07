<template>
  <div class="page">
    <div class="page-header">
      <div><h1>Appointments</h1><p>Schedule and track meetings. Double-booking a caseworker is blocked by the server.</p></div>
      <button v-if="auth.canEdit" class="btn btn-primary" @click="edit(null)">+ Schedule</button>
    </div>

    <div v-if="requests.length" class="card requests">
      <div class="card-header"><h3>⏳ Change requests from clients ({{ requests.length }})</h3></div>
      <ul class="req-list">
        <li v-for="a in requests" :key="a._id">
          <div class="grow">
            <strong>{{ a.client?.firstName }} {{ a.client?.lastName }}</strong> wants to <strong>{{ a.changeRequest.type.toLowerCase() }}</strong> “{{ a.title }}” ({{ fmtDateTime(a.startsAt) }})
            <div class="small muted"><span v-if="a.changeRequest.preferredTime">Preferred: {{ a.changeRequest.preferredTime }} · </span><span v-if="a.changeRequest.reason">“{{ a.changeRequest.reason }}” · </span>{{ timeAgo(a.changeRequest.requestedAt) }}</div>
          </div>
          <div v-if="auth.canEdit" class="row">
            <input v-if="a.changeRequest.type === 'Reschedule'" v-model="newTimes[a._id]" type="datetime-local" class="input auto" aria-label="New date and time" />
            <button class="btn btn-sm btn-primary" :disabled="a.changeRequest.type === 'Reschedule' && !newTimes[a._id]" @click="decide(a, 'Approved')">Approve</button>
            <button class="btn btn-sm" @click="decide(a, 'Declined')">Decline</button>
          </div>
        </li>
      </ul>
    </div>

    <div class="card filters-bar">
      <div class="seg" role="tablist">
        <button v-for="t in tabs" :key="t.key" role="tab" :aria-selected="tab === t.key" :class="{ active: tab === t.key }" @click="tab = t.key; load()">{{ t.label }}</button>
      </div>
      <select v-model="status" class="input" @change="load"><option value="">All statuses</option><option v-for="s in APPT_STATUSES" :key="s">{{ s }}</option></select>
      <label class="check"><input v-model="mine" type="checkbox" @change="load" /> Only mine</label>
    </div>

    <LoadingState v-if="loading" />
    <ErrorState v-else-if="error" :message="error" @retry="load" />
    <template v-else>
      <div v-for="group in grouped" :key="group.day" class="day">
        <h3 class="day-title">{{ group.day }}</h3>
        <div class="grid appt-grid">
          <div v-for="a in group.items" :key="a._id" class="card appt">
            <div class="time">
              <strong>{{ new Date(a.startsAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) }}</strong>
              <span class="small muted">{{ a.durationMin }} min</span>
            </div>
            <div class="info">
              <div class="row gap6"><strong>{{ a.title }}</strong><StatusBadge :value="a.status" /><span v-if="a.mode !== 'In person'" class="badge b-purple">{{ a.mode }}</span></div>
              <div class="small"><router-link :to="`/clients/${a.client?._id}`">{{ a.client?.firstName }} {{ a.client?.lastName }}</router-link> · {{ a.type }} · {{ a.mode === 'Virtual' ? '💻' : '📍' }} {{ a.location }}</div>
              <div class="small muted">👤 {{ a.caseworker?.name || '—' }}<span v-if="a.case"> · 🗂️ {{ a.case.title }}</span><span v-if="a.interpreterNeeded"> · 🗣 {{ a.client?.primaryLanguage }} interpreter</span></div>
              <a v-if="a.meetingLink" :href="a.meetingLink" target="_blank" rel="noopener noreferrer" class="small">Join link ↗</a>
              <div v-if="a.internalNotes" class="small note">🔒 {{ a.internalNotes }}</div>
              <div v-if="auth.canEdit" class="row actions">
                <template v-if="['Scheduled', 'Confirmed'].includes(a.status)">
                  <button class="btn btn-sm" @click="setStatus(a, 'Completed')">✓ Attended</button>
                  <button class="btn btn-sm" @click="setStatus(a, 'No-show')">No-show</button>
                  <button class="btn btn-sm btn-ghost" :title="a.lastReminderAt ? `Last reminder ${timeAgo(a.lastReminderAt)}` : ''" @click="remind(a)">🔔 Remind</button>
                </template>
                <button class="btn btn-sm btn-ghost" @click="edit(a)">Edit</button>
                <button class="btn btn-sm btn-ghost danger" @click="remove(a)">Delete</button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <EmptyState v-if="!items.length" icon="📅" title="No appointments found" />
    </template>
    <AppointmentForm v-if="showForm" :appointment="editing" @close="showForm = false" @saved="showForm = false; load()" />
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import http from '../api/http';
import { useAuthStore } from '../stores/auth';
import { useUiStore } from '../stores/ui';
import StatusBadge from '../components/StatusBadge.vue';
import LoadingState from '../components/LoadingState.vue';
import ErrorState from '../components/ErrorState.vue';
import EmptyState from '../components/EmptyState.vue';
import AppointmentForm from '../components/AppointmentForm.vue';
import { APPT_STATUSES } from '../utils/constants';
import { fmtDateTime, timeAgo } from '../utils/format';

const auth = useAuthStore();
const ui = useUiStore();
const tabs = [{ key: 'upcoming', label: 'Upcoming' }, { key: 'past', label: 'Past' }, { key: 'all', label: 'All' }];
const tab = ref('upcoming');
const status = ref('');
const mine = ref(false);
const items = ref([]);
const requests = ref([]);
const newTimes = reactive({});
const loading = ref(true);
const error = ref('');
const showForm = ref(false);
const editing = ref(null);

async function load() {
  loading.value = true;
  error.value = '';
  const now = new Date().toISOString();
  const params = { status: status.value || undefined, mine: mine.value || undefined };
  if (tab.value === 'upcoming') params.from = now;
  if (tab.value === 'past') params.to = now;
  try {
    const [list, req] = await Promise.all([http.get('/appointments', { params }), http.get('/appointments', { params: { changeRequests: true } })]);
    items.value = tab.value === 'past' ? list.data.reverse() : list.data;
    requests.value = req.data;
  } catch (e) { error.value = e.message; } finally { loading.value = false; }
}
const grouped = computed(() => {
  const groups = [];
  items.value.forEach((a) => {
    const day = new Date(a.startsAt).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    let g = groups.find((x) => x.day === day);
    if (!g) groups.push((g = { day, items: [] }));
    g.items.push(a);
  });
  return groups;
});
function edit(a) { editing.value = a; showForm.value = true; }
async function setStatus(a, s) {
  try { await http.put(`/appointments/${a._id}`, { status: s }); a.status = s; ui.notify(`Marked as ${s}`); } catch (e) { ui.notify(e.message, 'error'); }
}
async function remind(a) {
  try { const { data } = await http.post(`/appointments/${a._id}/remind`); a.lastReminderAt = data.lastReminderAt; ui.notify('Reminder sent to the client'); } catch (e) { ui.notify(e.message, 'error'); }
}
async function decide(a, decision) {
  try {
    await http.patch(`/appointments/${a._id}/change-request`, { decision, startsAt: newTimes[a._id] ? new Date(newTimes[a._id]).toISOString() : undefined });
    ui.notify(`Request ${decision.toLowerCase()} – the client was notified`);
    load();
  } catch (e) { ui.notify(e.message, 'error'); }
}
async function remove(a) {
  if (!(await ui.confirm({ title: 'Delete appointment?', message: `"${a.title}" will be permanently deleted. To keep a record, mark it Cancelled instead.`, confirmText: 'Delete', danger: true }))) return;
  try { await http.delete(`/appointments/${a._id}`); items.value = items.value.filter((x) => x._id !== a._id); ui.notify('Appointment deleted'); } catch (e) { ui.notify(e.message, 'error'); }
}
onMounted(load);
</script>

<style scoped>
.requests { margin-bottom: 18px; border-color: #f6dfa5; }
.req-list { list-style: none; margin: 0; padding: 0; }
.req-list li { display: flex; gap: 14px; align-items: center; padding: 12px 20px; border-bottom: 1px solid #f3ecd8; flex-wrap: wrap; }
.grow { flex: 1; min-width: 260px; }
.auto { width: auto; }
.day { margin-bottom: 22px; }
.day-title { color: var(--muted); font-size: 12.5px; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 10px; }
.appt-grid { grid-template-columns: repeat(auto-fill, minmax(380px, 1fr)); gap: 12px; }
.appt { display: flex; gap: 14px; padding: 14px 16px; }
.time { display: flex; flex-direction: column; min-width: 72px; border-inline-end: 1px solid var(--border); padding-inline-end: 12px; }
.info { display: flex; flex-direction: column; gap: 4px; min-width: 0; flex: 1; }
.gap6 { gap: 6px; }
.note { color: #6b4a00; background: #fff8e6; padding: 4px 8px; border-radius: 6px; }
.actions { margin-top: 6px; gap: 6px; }
.danger { color: var(--danger); }
@media (max-width: 500px) { .appt-grid { grid-template-columns: 1fr; } }
</style>
