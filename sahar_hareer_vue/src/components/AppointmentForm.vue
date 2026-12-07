<template>
  <ModalDialog :title="appointment ? 'Edit appointment' : 'Schedule appointment'" width="680px" @close="$emit('close')">
    <form id="appt-form" class="form-grid" novalidate @submit.prevent="submit">
      <div class="field full">
        <label>Title *</label>
        <input v-model.trim="form.title" :class="['input', { invalid: errors.title }]" />
        <span v-if="errors.title" class="err">{{ errors.title }}</span>
      </div>
      <div class="field">
        <label>Client *</label>
        <select v-model="form.client" :class="['input', { invalid: errors.client }]" :disabled="!!fixedClient" @change="loadCases">
          <option value="" disabled>Select a client…</option>
          <option v-for="cl in clients" :key="cl._id" :value="cl._id">{{ cl.firstName }} {{ cl.lastName }} ({{ cl.caseNumber }})</option>
        </select>
        <span v-if="errors.client" class="err">{{ errors.client }}</span>
      </div>
      <div class="field">
        <label>Related case</label>
        <select v-model="form.case" class="input" :disabled="!cases.length">
          <option value="">None</option>
          <option v-for="c in cases" :key="c._id" :value="c._id">{{ c.title }}</option>
        </select>
      </div>
      <div class="field">
        <label>Date & time *</label>
        <input v-model="form.startsAt" type="datetime-local" :class="['input', { invalid: errors.startsAt }]" />
        <span v-if="errors.startsAt" class="err">{{ errors.startsAt }}</span>
      </div>
      <div class="field">
        <label>Duration (minutes)</label>
        <input v-model.number="form.durationMin" type="number" min="15" max="480" step="15" class="input" />
      </div>
      <div class="field">
        <label>Type</label>
        <select v-model="form.type" class="input"><option v-for="t in APPT_TYPES" :key="t">{{ t }}</option></select>
      </div>
      <div class="field">
        <label>Caseworker</label>
        <select v-model="form.caseworker" class="input">
          <option value="">Me</option>
          <option v-for="s in staff" :key="s._id" :value="s._id">{{ s.name }}</option>
        </select>
      </div>
      <div class="field">
        <label>Format</label>
        <select v-model="form.mode" class="input"><option v-for="m in APPT_MODES" :key="m">{{ m }}</option></select>
      </div>
      <div class="field">
        <label>Status</label>
        <select v-model="form.status" class="input"><option v-for="s in APPT_STATUSES" :key="s">{{ s }}</option></select>
      </div>
      <div class="field full">
        <label>{{ form.mode === 'Virtual' ? 'Location / platform' : 'Location' }}</label>
        <input v-model.trim="form.location" class="input" />
      </div>
      <div v-if="form.mode === 'Virtual'" class="field full">
        <label>Meeting link (https://…)</label>
        <input v-model.trim="form.meetingLink" :class="['input', { invalid: errors.meetingLink }]" placeholder="https://" />
        <span v-if="errors.meetingLink" class="err">{{ errors.meetingLink }}</span>
      </div>
      <div class="field full">
        <label>Internal notes <span class="muted small">(staff only – never shown to the client)</span></label>
        <textarea v-model="form.internalNotes" class="input" rows="2" maxlength="2000" />
      </div>
      <label class="check full"><input v-model="form.interpreterNeeded" type="checkbox" /> Interpreter needed</label>
    </form>
    <template #footer>
      <button class="btn" type="button" @click="$emit('close')">Cancel</button>
      <button class="btn btn-primary" type="submit" form="appt-form" :disabled="saving">{{ saving ? 'Saving…' : 'Save' }}</button>
    </template>
  </ModalDialog>
</template>

<script setup>
import { reactive, ref, computed, onMounted } from 'vue';
import ModalDialog from './ModalDialog.vue';
import http from '../api/http';
import { useUiStore } from '../stores/ui';
import { APPT_TYPES, APPT_STATUSES, APPT_MODES } from '../utils/constants';
import { toInputDateTime } from '../utils/format';

const props = defineProps({
  appointment: { type: Object, default: null },
  fixedClient: { type: Object, default: null },
});
const emit = defineEmits(['close', 'saved']);
const ui = useUiStore();
const a = props.appointment || {};

const form = reactive({
  title: a.title || '',
  client: a.client?._id || a.client || props.fixedClient?._id || '',
  case: a.case?._id || a.case || '',
  startsAt: toInputDateTime(a.startsAt),
  durationMin: a.durationMin || 60,
  type: a.type || 'Follow-up',
  status: a.status || 'Scheduled',
  mode: a.mode || 'In person',
  location: a.location || 'Office',
  meetingLink: a.meetingLink || '',
  caseworker: a.caseworker?._id || a.caseworker || '',
  internalNotes: a.internalNotes || '',
  interpreterNeeded: a.interpreterNeeded ?? !!props.fixedClient?.needsInterpreter,
});
const clients = ref(props.fixedClient ? [props.fixedClient] : a.client?._id ? [a.client] : []);
const cases = ref([]);
const errors = reactive({});
const saving = ref(false);
const staff = computed(() => ui.staff.filter((s) => s.role !== 'viewer' && s.isActive !== false));

async function loadCases() {
  if (!form.client) { cases.value = []; return; }
  const { data } = await http.get('/cases', { params: { client: form.client } }).catch(() => ({ data: [] }));
  cases.value = data;
}

onMounted(async () => {
  ui.loadStaff().catch(() => {});
  loadCases();
  if (props.fixedClient) return;
  const { data } = await http.get('/clients', { params: { limit: 100, sort: 'lastName' } });
  const ids = new Set(data.items.map((x) => x._id));
  clients.value = [...clients.value.filter((x) => !ids.has(x._id)), ...data.items];
});

async function submit() {
  Object.keys(errors).forEach((k) => delete errors[k]);
  if (!form.title) errors.title = 'Required';
  if (!form.client) errors.client = 'Select a client';
  if (!form.startsAt) errors.startsAt = 'Required';
  if (form.mode === 'Virtual' && form.meetingLink && !/^https:\/\//.test(form.meetingLink)) errors.meetingLink = 'Must start with https://';
  if (Object.keys(errors).length) return;
  saving.value = true;
  const payload = {
    ...form, startsAt: new Date(form.startsAt).toISOString(), case: form.case || undefined, caseworker: form.caseworker || undefined,
  };
  try {
    const { data } = props.appointment
      ? await http.put(`/appointments/${props.appointment._id}`, payload)
      : await http.post('/appointments', payload);
    ui.notify(props.appointment ? 'Appointment updated' : 'Appointment scheduled');
    emit('saved', data);
  } catch (e) {
    ui.notify(e.message, 'error');
  } finally {
    saving.value = false;
  }
}
</script>
