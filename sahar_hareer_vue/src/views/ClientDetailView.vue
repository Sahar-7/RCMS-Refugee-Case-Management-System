<template>
  <div class="page">
    <router-link to="/clients" class="small">← Back to clients</router-link>
    <LoadingState v-if="loading" />
    <ErrorState v-else-if="error" :message="error" @retry="load" />

    <template v-else-if="d">
      <div class="page-header top">
        <div class="row nowrap">
          <span class="avatar big">{{ initials(client.fullName) }}</span>
          <div>
            <h1>{{ client.fullName }}</h1>
            <p class="row gap6"><code class="id">{{ client.caseNumber }}</code> · {{ client.immigrationCategory }} · <StatusBadge :value="client.status" />
              <span v-if="client.needsInterpreter" class="badge b-teal">🗣 {{ client.primaryLanguage }} interpreter</span></p>
          </div>
        </div>
        <div v-if="auth.canEdit" class="row">
          <button class="btn" @click="showEdit = true">✏️ Edit</button>
          <button class="btn" @click="portalAccess">🔑 {{ d.portalUser ? 'Reset portal access' : 'Give portal access' }}</button>
          <button v-if="client.status !== 'Archived'" class="btn" @click="archive">Archive</button>
          <button v-if="auth.isAdmin" class="btn btn-danger" @click="remove">Delete</button>
        </div>
      </div>

      <div class="tabs" role="tablist">
        <button v-for="t in tabs" :key="t.key" role="tab" :aria-selected="tab === t.key" :class="['tab', { active: tab === t.key }]" @click="tab = t.key">
          {{ t.label }}<span v-if="t.count !== undefined" class="count">{{ t.count }}</span>
        </button>
      </div>

      <!-- Overview -->
      <div v-if="tab === 'overview'" class="layout">
        <div class="card">
          <div class="card-header"><h3>Profile</h3></div>
          <div class="card-body">
            <dl class="kv">
              <dt>Date of birth</dt><dd>{{ fmtDate(client.dateOfBirth) }} (age {{ age(client.dateOfBirth) }})</dd>
              <dt>Gender</dt><dd>{{ client.gender }}</dd>
              <dt>Country of origin</dt><dd>{{ client.countryOfOrigin }}</dd>
              <dt>Language</dt><dd>{{ client.primaryLanguage }}</dd>
              <dt>Arrived</dt><dd>{{ fmtDate(client.arrivalDate) }} ({{ client.daysSinceArrival }} days)</dd>
              <dt>Registered</dt><dd>{{ fmtDate(client.registrationDate) }}</dd>
              <dt>Caseworker</dt><dd>{{ client.assignedTo?.name || '—' }}</dd>
              <dt>Phone</dt><dd>{{ client.contact?.phone || '—' }}</dd>
              <dt>Email</dt><dd>{{ client.contact?.email || '—' }}</dd>
              <dt>Address</dt><dd>{{ [client.contact?.address, client.contact?.city, client.contact?.state].filter(Boolean).join(', ') || '—' }}</dd>
              <dt>Emergency contact</dt><dd>{{ client.emergencyContact?.name ? `${client.emergencyContact.name} (${client.emergencyContact.relationship || '—'}) ${client.emergencyContact.phone || ''}` : '—' }}</dd>
              <template v-if="client.vulnerabilities?.length"><dt>Needs</dt><dd class="row gap6"><span v-for="v in client.vulnerabilities" :key="v" class="badge b-amber">{{ v }}</span></dd></template>
            </dl>
          </div>
        </div>
        <div class="col">
          <div class="card">
            <div class="card-header"><h3>🏠 Household</h3><router-link v-if="client.household" :to="`/households/${client.household._id}`" class="small">Open</router-link></div>
            <div class="card-body">
              <template v-if="client.household">
                <strong>{{ client.household.name }}</strong> · <span class="muted">{{ client.household.householdNumber }} · {{ client.household.size }} people</span>
                <div class="small muted">{{ client.relationshipToHead }} of household</div>
                <ul class="members">
                  <li v-for="m in d.householdMembers" :key="m._id">{{ m.firstName }} {{ m.lastName }} <span class="muted small">· {{ m.relationshipToHead }}</span></li>
                </ul>
              </template>
              <p v-else class="muted">Not linked to a household.</p>
            </div>
          </div>
          <div class="card">
            <div class="card-header"><h3>🔒 Consent & portal</h3></div>
            <div class="card-body small">
              <div>{{ client.consent?.privacyNoticeAccepted ? '✅' : '⬜' }} Privacy notice accepted</div>
              <div>{{ client.consent?.dataSharingConsent ? '✅' : '⬜' }} Information sharing for referrals</div>
              <div>{{ client.consent?.aiProcessingConsent ? '✅' : '⬜' }} AI-assisted summaries</div>
              <div class="muted">Recorded {{ fmtDate(client.consent?.consentDate) }}</div>
              <hr />
              <div v-if="d.portalUser">Portal account: <strong>{{ d.portalUser.email }}</strong> · last sign-in {{ d.portalUser.lastLogin ? timeAgo(d.portalUser.lastLogin) : 'never' }}</div>
              <div v-else class="muted">No portal account yet.</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Cases -->
      <div v-if="tab === 'cases'">
        <div class="row end"><button v-if="auth.canEdit" class="btn btn-primary btn-sm" @click="showCase = true">+ Open case</button></div>
        <div class="cases"><CaseCard v-for="c in d.cases" :key="c._id" :item="c" /></div>
        <EmptyState v-if="!d.cases.length" icon="🗂️" title="No cases yet" />
      </div>

      <!-- Programs -->
      <div v-if="tab === 'programs'" class="card">
        <div class="card-header"><h3>Program enrollments</h3><button v-if="auth.canEdit" class="btn btn-sm btn-primary" @click="showEnroll = true">+ Enroll</button></div>
        <table class="table"><thead><tr><th>Program</th><th>Status</th><th>Progress</th><th class="hide-sm">Enrolled</th><th class="hide-sm">Attendance</th></tr></thead>
          <tbody><tr v-for="e in d.enrollments" :key="e._id" class="clickable" @click="$router.push(`/programs/${e.program._id}`)">
            <td><strong>{{ e.program?.name }}</strong><div class="small muted">{{ e.program?.category }}</div></td>
            <td><StatusBadge :value="e.status" /></td>
            <td class="w160"><div class="progress-track"><div class="progress-fill" :style="{ width: e.progress + '%' }" /></div><span class="small">{{ e.progress }}%</span></td>
            <td class="hide-sm">{{ fmtDate(e.enrolledAt) }}</td><td class="hide-sm">{{ e.attendanceRate ?? '—' }}{{ e.attendanceRate !== null && e.attendanceRate !== undefined ? '%' : '' }}</td>
          </tr></tbody></table>
        <EmptyState v-if="!d.enrollments.length" icon="🎓" title="Not enrolled in any programs" />
      </div>

      <!-- Tasks -->
      <div v-if="tab === 'tasks'" class="card">
        <div class="card-header"><h3>Tasks</h3><button v-if="auth.canEdit" class="btn btn-sm btn-primary" @click="showTask = true">+ Assign task</button></div>
        <ul class="rows">
          <li v-for="t in d.tasks" :key="t._id">
            <span>{{ t.status === 'Completed' ? '✅' : t.status === 'Submitted' ? '⏳' : '⬜' }}</span>
            <div class="grow"><strong>{{ t.title }}</strong><div class="small muted">{{ t.audience === 'client' ? 'Client task' : 'Staff task' }} · {{ t.dueDate ? dueLabel(t.dueDate) : 'No due date' }}</div></div>
            <StatusBadge :value="t.status" />
          </li>
        </ul>
        <EmptyState v-if="!d.tasks.length" icon="✅" title="No tasks" />
      </div>

      <!-- Appointments -->
      <div v-if="tab === 'appointments'" class="card">
        <div class="card-header"><h3>Appointments</h3><button v-if="auth.canEdit" class="btn btn-sm btn-primary" @click="showAppt = true">+ Schedule</button></div>
        <ul class="rows">
          <li v-for="a in d.appointments" :key="a._id">
            <div class="grow"><strong>{{ a.title }}</strong><div class="small muted">{{ fmtDateTime(a.startsAt) }} · {{ a.mode }} · {{ a.location }} · {{ a.caseworker?.name }}</div></div>
            <StatusBadge :value="a.status" />
          </li>
        </ul>
        <EmptyState v-if="!d.appointments.length" icon="📅" title="No appointments" />
      </div>

      <!-- Documents -->
      <div v-if="tab === 'documents'" class="card">
        <div class="card-header"><h3>Documents</h3><button v-if="auth.canEdit" class="btn btn-sm btn-primary" @click="showDoc = true">+ Request document</button></div>
        <ul class="rows">
          <li v-for="doc in d.documents" :key="doc._id">
            <span>📄</span>
            <div class="grow"><strong>{{ doc.title }}</strong><div class="small muted">{{ doc.documentType }} · {{ doc.versions.length }} file(s) · updated {{ fmtDate(doc.updatedAt) }}<span v-if="doc.expirationDate"> · expires {{ fmtDate(doc.expirationDate) }}</span></div></div>
            <StatusBadge :value="doc.status" />
          </li>
        </ul>
        <EmptyState v-if="!d.documents.length" icon="📄" title="No documents" />
        <div class="card-body"><router-link to="/documents" class="small">Review documents →</router-link></div>
      </div>

      <!-- Referrals -->
      <div v-if="tab === 'referrals'" class="card">
        <div class="card-header"><h3>Referrals</h3><button v-if="auth.canEdit" class="btn btn-sm btn-primary" @click="showRef = true">+ New referral</button></div>
        <ul class="rows">
          <li v-for="r in d.referrals" :key="r._id">
            <div class="grow"><strong>{{ r.providerName }}</strong><div class="small muted">{{ r.category }} · {{ fmtDate(r.referralDate) }}<span v-if="r.outcome"> · {{ r.outcome }}</span></div></div>
            <StatusBadge :value="r.status" />
          </li>
        </ul>
        <EmptyState v-if="!d.referrals.length" icon="🤝" title="No referrals" />
      </div>

      <!-- Messages -->
      <div v-if="tab === 'messages'" class="card">
        <div class="card-header"><h3>Conversations</h3></div>
        <ul class="rows">
          <li v-for="c in d.conversations" :key="c._id" class="clickable" @click="$router.push(`/messages/${c._id}`)">
            <span>💬</span>
            <div class="grow"><strong>{{ c.subject }}</strong><div class="small muted">with {{ c.staff?.name }} · {{ c.lastMessagePreview }}</div></div>
            <span class="small muted">{{ c.lastMessageAt ? timeAgo(c.lastMessageAt) : '' }}</span>
          </li>
        </ul>
        <EmptyState v-if="!d.conversations.length" icon="💬" title="No conversations" text="Conversations are private between the client and one staff member." />
      </div>
    </template>

    <ClientForm v-if="showEdit" :client="client" @close="showEdit = false" @saved="showEdit = false; load()" />
    <CaseForm v-if="showCase" :fixed-client="client" @close="showCase = false" @saved="showCase = false; load()" />
    <AppointmentForm v-if="showAppt" :fixed-client="client" @close="showAppt = false" @saved="showAppt = false; load()" />
    <TaskForm v-if="showTask" :fixed-client="client" @close="showTask = false" @saved="showTask = false; load()" />
    <ReferralForm v-if="showRef" :fixed-client="client" @close="showRef = false" @saved="showRef = false; load()" />
    <DocumentRequestForm v-if="showDoc" :fixed-client="client" @close="showDoc = false" @saved="showDoc = false; load()" />
    <EnrollDialog v-if="showEnroll" :client="client" @close="showEnroll = false" @saved="showEnroll = false; load()" />
    <ModalDialog v-if="portalResult" title="Portal access ready" width="480px" @close="portalResult = null">
      <p>Give these details to the client <strong>in person</strong>. They must choose a new password the first time they sign in.</p>
      <dl class="kv"><dt>Email</dt><dd>{{ portalResult.email }}</dd><dt>Temporary password</dt><dd><code class="id big">{{ portalResult.temporaryPassword }}</code></dd></dl>
      <template #footer><button class="btn btn-primary" @click="portalResult = null">Done</button></template>
    </ModalDialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import http from '../api/http';
import { useAuthStore } from '../stores/auth';
import { useUiStore } from '../stores/ui';
import StatusBadge from '../components/StatusBadge.vue';
import CaseCard from '../components/CaseCard.vue';
import LoadingState from '../components/LoadingState.vue';
import ErrorState from '../components/ErrorState.vue';
import EmptyState from '../components/EmptyState.vue';
import ModalDialog from '../components/ModalDialog.vue';
import ClientForm from '../components/ClientForm.vue';
import CaseForm from '../components/CaseForm.vue';
import AppointmentForm from '../components/AppointmentForm.vue';
import TaskForm from '../components/TaskForm.vue';
import ReferralForm from '../components/ReferralForm.vue';
import DocumentRequestForm from '../components/DocumentRequestForm.vue';
import EnrollDialog from '../components/EnrollDialog.vue';
import {
  fmtDate, fmtDateTime, age, initials, timeAgo, dueLabel,
} from '../utils/format';

const props = defineProps({ id: { type: String, required: true } });
const auth = useAuthStore();
const ui = useUiStore();
const router = useRouter();
const d = ref(null);
const loading = ref(true);
const error = ref('');
const tab = ref('overview');
const showEdit = ref(false);
const showCase = ref(false);
const showAppt = ref(false);
const showTask = ref(false);
const showRef = ref(false);
const showDoc = ref(false);
const showEnroll = ref(false);
const portalResult = ref(null);
const client = computed(() => d.value?.client);

const tabs = computed(() => [
  { key: 'overview', label: 'Overview' },
  { key: 'cases', label: 'Cases', count: d.value.cases.length },
  { key: 'programs', label: 'Programs', count: d.value.enrollments.length },
  { key: 'tasks', label: 'Tasks', count: d.value.tasks.length },
  { key: 'appointments', label: 'Appointments', count: d.value.appointments.length },
  ...(auth.canEdit ? [{ key: 'documents', label: 'Documents', count: d.value.documents.length }] : []),
  { key: 'referrals', label: 'Referrals', count: d.value.referrals.length },
  ...(auth.canEdit ? [{ key: 'messages', label: 'Messages', count: d.value.conversations.length }] : []),
]);

async function load() {
  loading.value = !d.value;
  error.value = '';
  try { d.value = (await http.get(`/clients/${props.id}`)).data; } catch (e) { error.value = e.message; } finally { loading.value = false; }
}
async function archive() {
  if (!(await ui.confirm({ title: 'Archive client?', message: `${client.value.fullName} will be hidden from active lists and their portal access will be turned off. You can still find them under "All, including archived".`, confirmText: 'Archive' }))) return;
  try { await http.patch(`/clients/${props.id}/archive`); ui.notify('Client archived'); load(); } catch (e) { ui.notify(e.message, 'error'); }
}
async function remove() {
  if (!(await ui.confirm({ title: 'Permanently delete client?', message: `This deletes ${client.value.fullName} and ALL of their cases, notes, documents, messages and appointments. This cannot be undone. Consider archiving instead.`, confirmText: 'Delete permanently', danger: true }))) return;
  try { await http.delete(`/clients/${props.id}`); ui.notify('Client deleted'); router.push('/clients'); } catch (e) { ui.notify(e.message, 'error'); }
}
async function portalAccess() {
  const msg = d.value.portalUser ? 'This creates a new temporary password and signs the client out everywhere.' : `A portal account will be created for ${client.value.contact?.email || 'the client\'s email'}.`;
  if (!(await ui.confirm({ title: d.value.portalUser ? 'Reset portal access?' : 'Give portal access?', message: msg, confirmText: 'Continue' }))) return;
  try { portalResult.value = (await http.post(`/clients/${props.id}/portal-access`, {})).data; load(); } catch (e) { ui.notify(e.message, 'error'); }
}
onMounted(load);
</script>

<style scoped>
.top { margin-top: 12px; }
.nowrap { flex-wrap: nowrap; }
.gap6 { gap: 6px; }
.avatar.big { width: 56px; height: 56px; font-size: 19px; background: linear-gradient(135deg, #2d7dd2, #0e9f8c); }
.page-header p { display: flex; align-items: center; }
.layout { display: grid; grid-template-columns: 1.3fr 1fr; gap: 18px; align-items: start; }
.col { display: flex; flex-direction: column; gap: 18px; }
.members { margin: 10px 0 0; padding-inline-start: 18px; }
hr { border: none; border-top: 1px solid var(--border); margin: 10px 0; }
.card-body.small > div { margin-bottom: 4px; }
.end { justify-content: flex-end; margin-bottom: 12px; }
.cases { display: grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); gap: 12px; }
.rows { list-style: none; margin: 0; padding: 0; }
.rows li { display: flex; gap: 12px; align-items: center; padding: 12px 20px; border-bottom: 1px solid #eef2f6; }
.rows li.clickable { cursor: pointer; }
.rows li.clickable:hover { background: #f8fbff; }
.grow { flex: 1; min-width: 0; }
.w160 { width: 160px; }
code.big { font-size: 16px; }
@media (max-width: 1000px) { .layout { grid-template-columns: 1fr; } }
</style>
