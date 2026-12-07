<template>
  <div class="page">
    <router-link to="/households" class="small">← Back to households</router-link>
    <LoadingState v-if="loading" />
    <ErrorState v-else-if="error" :message="error" @retry="load" />
    <template v-else-if="d">
      <div class="page-header top">
        <div>
          <h1>🏠 {{ d.household.name }}</h1>
          <p>{{ d.household.householdNumber }} · {{ d.household.size }} people · {{ d.household.housingType }}<span v-if="d.household.monthlyRent"> · ${{ d.household.monthlyRent }}/month</span></p>
        </div>
        <button v-if="auth.canEdit" class="btn" @click="showAdd = true">+ Link a client</button>
      </div>
      <div class="notice info small">🔒 Being in the same household does <strong>not</strong> give one adult access to another person's account or private records.</div>

      <div class="layout">
        <div class="card">
          <div class="card-header"><h3>Members ({{ d.members.length }})</h3></div>
          <ul class="rows">
            <li v-for="m in d.members" :key="m._id">
              <span class="avatar">{{ initials(`${m.firstName} ${m.lastName}`) }}</span>
              <div class="grow">
                <router-link v-if="!m.restricted" :to="`/clients/${m._id}`"><strong>{{ m.firstName }} {{ m.lastName }}</strong></router-link>
                <strong v-else>{{ m.firstName }} {{ m.lastName }}</strong>
                <div class="small muted">{{ m.relationshipToHead }}<span v-if="String(d.household.primaryContact?._id) === String(m._id)"> · ⭐ Primary contact</span>
                  <span v-if="!m.restricted"> · {{ m.caseNumber }} · age {{ age(m.dateOfBirth) }} · {{ m.assignedTo?.name }}</span>
                  <span v-else> · assigned to another caseworker</span></div>
              </div>
              <div v-if="auth.canEdit && !m.restricted" class="row">
                <button v-if="String(d.household.primaryContact?._id) !== String(m._id)" class="btn btn-sm btn-ghost" @click="makePrimary(m)">Make primary</button>
                <button class="btn btn-sm btn-ghost" @click="unlink(m)">Remove</button>
              </div>
            </li>
          </ul>
          <EmptyState v-if="!d.members.length" icon="👥" title="No members linked yet" />
        </div>
        <div class="col">
          <div class="card">
            <div class="card-header"><h3>Address</h3></div>
            <div class="card-body">{{ [d.household.address?.street, d.household.address?.city, d.household.address?.state].filter(Boolean).join(', ') || '—' }}
              <div class="small muted">Arrived {{ fmtDate(d.household.arrivalDate) }} · Caseworker: {{ d.household.assignedTo?.name || '—' }}</div></div>
          </div>
          <div class="card">
            <div class="card-header"><h3>Programs (household)</h3></div>
            <ul class="rows small"><li v-for="e in d.enrollments" :key="e._id"><div class="grow">{{ e.client?.firstName }} · {{ e.program?.name }}</div><StatusBadge :value="e.status" /></li></ul>
            <EmptyState v-if="!d.enrollments.length" icon="🎓" title="No program enrollments" />
          </div>
          <div class="card">
            <div class="card-header"><h3>Referrals & appointments</h3></div>
            <ul class="rows small">
              <li v-for="r in d.referrals" :key="r._id"><div class="grow">🤝 {{ r.client?.firstName }} → {{ r.providerName }}</div><StatusBadge :value="r.status" /></li>
              <li v-for="a in d.appointments.slice(0, 5)" :key="a._id"><div class="grow">📅 {{ a.client?.firstName }} · {{ a.title }} <span class="muted">{{ fmtDate(a.startsAt) }}</span></div><StatusBadge :value="a.status" /></li>
            </ul>
          </div>
        </div>
      </div>
    </template>

    <ModalDialog v-if="showAdd" title="Link a client to this household" width="480px" @close="showAdd = false">
      <div class="form-grid">
        <div class="field full"><label>Client</label><ClientSelect v-model="addForm.client" /></div>
        <div class="field full"><label>Relationship to head of household</label><select v-model="addForm.relationshipToHead" class="input"><option v-for="r in RELATIONSHIPS" :key="r">{{ r }}</option></select></div>
      </div>
      <template #footer><button class="btn" @click="showAdd = false">Cancel</button><button class="btn btn-primary" :disabled="!addForm.client" @click="link">Link client</button></template>
    </ModalDialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue';
import http from '../api/http';
import { useAuthStore } from '../stores/auth';
import { useUiStore } from '../stores/ui';
import StatusBadge from '../components/StatusBadge.vue';
import LoadingState from '../components/LoadingState.vue';
import ErrorState from '../components/ErrorState.vue';
import EmptyState from '../components/EmptyState.vue';
import ModalDialog from '../components/ModalDialog.vue';
import ClientSelect from '../components/ClientSelect.vue';
import { RELATIONSHIPS } from '../utils/constants';
import { fmtDate, initials, age } from '../utils/format';

const props = defineProps({ id: { type: String, required: true } });
const auth = useAuthStore();
const ui = useUiStore();
const d = ref(null);
const loading = ref(true);
const error = ref('');
const showAdd = ref(false);
const addForm = reactive({ client: '', relationshipToHead: 'Child' });

async function load() {
  loading.value = !d.value;
  error.value = '';
  try { d.value = (await http.get(`/households/${props.id}`)).data; } catch (e) { error.value = e.message; } finally { loading.value = false; }
}
async function link() {
  try { await http.post(`/households/${props.id}/members`, addForm); ui.notify('Client linked'); showAdd.value = false; load(); } catch (e) { ui.notify(e.message, 'error'); }
}
async function unlink(m) {
  if (!(await ui.confirm({ title: 'Remove from household?', message: `${m.firstName} ${m.lastName} will no longer be linked to this household. Their client record is not changed.`, confirmText: 'Remove' }))) return;
  try { await http.post(`/households/${props.id}/members`, { client: m._id, remove: true }); ui.notify('Removed from household'); load(); } catch (e) { ui.notify(e.message, 'error'); }
}
async function makePrimary(m) {
  try { await http.put(`/households/${props.id}`, { primaryContact: m._id }); ui.notify('Primary contact updated'); load(); } catch (e) { ui.notify(e.message, 'error'); }
}
onMounted(load);
</script>

<style scoped>
.top { margin-top: 12px; }
.notice { margin-bottom: 18px; }
.layout { display: grid; grid-template-columns: 1.3fr 1fr; gap: 18px; align-items: start; }
.col { display: flex; flex-direction: column; gap: 18px; }
.rows { list-style: none; margin: 0; padding: 0; }
.rows li { display: flex; gap: 12px; align-items: center; padding: 12px 20px; border-bottom: 1px solid #eef2f6; }
.grow { flex: 1; min-width: 0; }
@media (max-width: 1000px) { .layout { grid-template-columns: 1fr; } }
</style>
