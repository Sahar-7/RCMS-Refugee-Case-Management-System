<template>
  <ModalDialog :title="client ? 'Edit client' : 'Add new client'" width="720px" @close="$emit('close')">
    <form id="client-form" class="form-grid" @submit.prevent="submit" novalidate>
      <div class="field">
        <label>First name *</label>
        <input v-model.trim="form.firstName" :class="['input', { invalid: errors.firstName }]" />
        <span v-if="errors.firstName" class="err">{{ errors.firstName }}</span>
      </div>
      <div class="field">
        <label>Last name *</label>
        <input v-model.trim="form.lastName" :class="['input', { invalid: errors.lastName }]" />
        <span v-if="errors.lastName" class="err">{{ errors.lastName }}</span>
      </div>
      <div class="field">
        <label>Date of birth *</label>
        <input v-model="form.dateOfBirth" type="date" :max="today" :class="['input', { invalid: errors.dateOfBirth }]" />
        <span v-if="errors.dateOfBirth" class="err">{{ errors.dateOfBirth }}</span>
      </div>
      <div class="field">
        <label>Gender *</label>
        <select v-model="form.gender" class="input"><option>Female</option><option>Male</option><option>Other</option></select>
      </div>
      <div class="field">
        <label>Country of origin *</label>
        <input v-model.trim="form.countryOfOrigin" :class="['input', { invalid: errors.countryOfOrigin }]" />
        <span v-if="errors.countryOfOrigin" class="err">{{ errors.countryOfOrigin }}</span>
      </div>
      <div class="field">
        <label>Primary language *</label>
        <input v-model.trim="form.primaryLanguage" list="langs" :class="['input', { invalid: errors.primaryLanguage }]" />
        <datalist id="langs"><option v-for="l in LANGUAGES" :key="l" :value="l" /></datalist>
        <span v-if="errors.primaryLanguage" class="err">{{ errors.primaryLanguage }}</span>
      </div>
      <div class="field">
        <label>Immigration category *</label>
        <select v-model="form.immigrationCategory" class="input"><option v-for="c in CATEGORIES" :key="c">{{ c }}</option></select>
      </div>
      <div class="field">
        <label>Arrival date in U.S. *</label>
        <input v-model="form.arrivalDate" type="date" :max="today" :class="['input', { invalid: errors.arrivalDate }]" />
        <span v-if="errors.arrivalDate" class="err">{{ errors.arrivalDate }}</span>
      </div>
      <div class="field">
        <label>Household size *</label>
        <input v-model.number="form.householdSize" type="number" min="1" max="20" :class="['input', { invalid: errors.householdSize }]" />
        <span v-if="errors.householdSize" class="err">{{ errors.householdSize }}</span>
      </div>
      <div class="field">
        <label>Status</label>
        <select v-model="form.status" class="input"><option v-for="s in CLIENT_STATUSES" :key="s">{{ s }}</option></select>
      </div>
      <div class="field">
        <label>Phone</label>
        <input v-model.trim="form.contact.phone" class="input" placeholder="(203) 555-0100" />
      </div>
      <div class="field">
        <label>Email</label>
        <input v-model.trim="form.contact.email" type="email" :class="['input', { invalid: errors.email }]" />
        <span v-if="errors.email" class="err">{{ errors.email }}</span>
      </div>
      <div class="field">
        <label>Street address</label>
        <input v-model.trim="form.contact.address" class="input" />
      </div>
      <div class="field">
        <label>City</label>
        <input v-model.trim="form.contact.city" class="input" />
      </div>
      <div v-if="auth.isAdmin" class="field">
        <label>Assigned caseworker</label>
        <select v-model="form.assignedTo" class="input">
          <option value="">Me</option>
          <option v-for="s in staff" :key="s._id" :value="s._id">{{ s.name }}</option>
        </select>
      </div>
      <div class="field">
        <label>Household</label>
        <select v-model="form.household" class="input">
          <option value="">No household</option>
          <option v-for="h in households" :key="h._id" :value="h._id">{{ h.name }} ({{ h.householdNumber }})</option>
        </select>
      </div>
      <div class="field">
        <label>Relationship to head of household</label>
        <select v-model="form.relationshipToHead" class="input"><option v-for="r in RELATIONSHIPS" :key="r">{{ r }}</option></select>
      </div>
      <h3 class="full sub">Emergency contact</h3>
      <div class="field"><label>Name</label><input v-model.trim="form.emergencyContact.name" class="input" /></div>
      <div class="field"><label>Relationship</label><input v-model.trim="form.emergencyContact.relationship" class="input" /></div>
      <div class="field"><label>Phone</label><input v-model.trim="form.emergencyContact.phone" class="input" /></div>
      <h3 class="full sub">Consent (recorded with today's date)</h3>
      <label class="check full"><input v-model="form.consent.privacyNoticeAccepted" type="checkbox" /> Client received and accepted the privacy notice</label>
      <label class="check full"><input v-model="form.consent.dataSharingConsent" type="checkbox" /> Client consents to sharing information with partner providers for referrals</label>
      <label class="check full"><input v-model="form.consent.aiProcessingConsent" type="checkbox" /> Client consents to AI-assisted summaries (no names or contact details are sent)</label>
      <div class="field">
        <label>Vulnerabilities (comma separated)</label>
        <input v-model="vulnText" class="input" placeholder="e.g. Single parent, Elderly household member" />
      </div>
      <label class="check full"><input v-model="form.needsInterpreter" type="checkbox" /> Needs an interpreter</label>
    </form>
    <template #footer>
      <button class="btn" type="button" @click="$emit('close')">Cancel</button>
      <button class="btn btn-primary" type="submit" form="client-form" :disabled="saving">{{ saving ? 'Saving…' : 'Save client' }}</button>
    </template>
  </ModalDialog>
</template>

<script setup>
import { reactive, ref, computed, onMounted } from 'vue';
import ModalDialog from './ModalDialog.vue';
import http from '../api/http';
import { useUiStore } from '../stores/ui';
import { useAuthStore } from '../stores/auth';
import { LANGUAGES, CATEGORIES, CLIENT_STATUSES, RELATIONSHIPS } from '../utils/constants';
import { toInputDate } from '../utils/format';

const props = defineProps({ client: { type: Object, default: null } });
const emit = defineEmits(['close', 'saved']);
const ui = useUiStore();
const auth = useAuthStore();
const today = new Date().toISOString().slice(0, 10);
const c = props.client || {};

const form = reactive({
  firstName: c.firstName || '',
  lastName: c.lastName || '',
  dateOfBirth: toInputDate(c.dateOfBirth),
  gender: c.gender || 'Female',
  countryOfOrigin: c.countryOfOrigin || '',
  primaryLanguage: c.primaryLanguage || '',
  immigrationCategory: c.immigrationCategory || 'Refugee',
  arrivalDate: toInputDate(c.arrivalDate) || today,
  householdSize: c.householdSize || 1,
  status: c.status || 'Active',
  needsInterpreter: c.needsInterpreter || false,
  assignedTo: c.assignedTo?._id || c.assignedTo || '',
  contact: { phone: '', email: '', address: '', city: '', state: 'CT', ...(c.contact || {}) },
  household: c.household?._id || c.household || '',
  relationshipToHead: c.relationshipToHead || 'Head',
  emergencyContact: { name: '', relationship: '', phone: '', ...(c.emergencyContact || {}) },
  consent: { privacyNoticeAccepted: false, dataSharingConsent: false, aiProcessingConsent: false, ...(c.consent || {}) },
});
const households = ref([]);
const vulnText = ref((c.vulnerabilities || []).join(', '));
const errors = reactive({});
const saving = ref(false);
const staff = computed(() => ui.staff.filter((s) => s.role !== 'viewer'));

onMounted(async () => {
  if (auth.isAdmin) ui.loadStaff().catch(() => {});
  const { data } = await http.get('/households', { params: { limit: 100 } }).catch(() => ({ data: { items: [] } }));
  households.value = data.items;
});

function validate() {
  Object.keys(errors).forEach((k) => delete errors[k]);
  ['firstName', 'lastName', 'countryOfOrigin', 'primaryLanguage'].forEach((k) => { if (!form[k]) errors[k] = 'Required'; });
  if (!form.dateOfBirth) errors.dateOfBirth = 'Required';
  else if (form.dateOfBirth > today) errors.dateOfBirth = 'Cannot be in the future';
  if (!form.arrivalDate) errors.arrivalDate = 'Required';
  else if (form.dateOfBirth && form.arrivalDate < form.dateOfBirth) errors.arrivalDate = 'Must be after date of birth';
  if (!(form.householdSize >= 1 && form.householdSize <= 20)) errors.householdSize = 'Between 1 and 20';
  if (form.contact.email && !/^\S+@\S+\.\S+$/.test(form.contact.email)) errors.email = 'Invalid email';
  return !Object.keys(errors).length;
}

async function submit() {
  if (!validate()) return;
  saving.value = true;
  const payload = {
    ...form,
    assignedTo: form.assignedTo || undefined,
    household: form.household || null,
    consent: { ...form.consent, consentDate: new Date().toISOString() },
    vulnerabilities: vulnText.value.split(',').map((s) => s.trim()).filter(Boolean),
  };
  try {
    const { data } = props.client
      ? await http.put(`/clients/${props.client._id}`, payload)
      : await http.post('/clients', payload);
    ui.notify(props.client ? 'Client updated' : `Client added (${data.caseNumber})`);
    emit('saved', data);
  } catch (e) {
    ui.notify(e.message, 'error');
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.sub { font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); margin-top: 8px; border-top: 1px solid var(--border); padding-top: 14px; }
</style>
