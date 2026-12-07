<template>
  <ModalDialog :title="caseItem ? 'Edit case' : 'Open new case'" width="720px" @close="$emit('close')">
    <form id="case-form" class="form-grid" @submit.prevent="submit" novalidate>
      <div class="field full">
        <label>Case title *</label>
        <input v-model.trim="form.title" :class="['input', { invalid: errors.title }]" placeholder="e.g. Secure long-term housing" />
        <span v-if="errors.title" class="err">{{ errors.title }}</span>
      </div>
      <div class="field full">
        <label>Client *</label>
        <select v-model="form.client" :class="['input', { invalid: errors.client }]" :disabled="!!fixedClient">
          <option value="" disabled>Select a client…</option>
          <option v-for="cl in clients" :key="cl._id" :value="cl._id">{{ cl.firstName }} {{ cl.lastName }} ({{ cl.caseNumber }})</option>
        </select>
        <span v-if="errors.client" class="err">{{ errors.client }}</span>
      </div>
      <div class="field">
        <label>Type *</label>
        <select v-model="form.type" class="input"><option v-for="t in CASE_TYPES" :key="t">{{ t }}</option></select>
      </div>
      <div class="field">
        <label>Priority</label>
        <select v-model="form.priority" class="input"><option v-for="p in PRIORITIES" :key="p">{{ p }}</option></select>
      </div>
      <div class="field">
        <label>Stage</label>
        <select v-model="form.stage" class="input"><option v-for="s in STAGES" :key="s">{{ s }}</option></select>
      </div>
      <div class="field">
        <label>Due date</label>
        <input v-model="form.dueDate" type="date" class="input" />
      </div>
      <div class="field full">
        <label>Assigned caseworker</label>
        <select v-model="form.assignedTo" class="input">
          <option value="">Me</option>
          <option v-for="s in staff" :key="s._id" :value="s._id">{{ s.name }}</option>
        </select>
      </div>
      <div class="field full">
        <label>Description</label>
        <textarea v-model="form.description" class="input" rows="3" />
      </div>
      <div class="field full">
        <label>Tasks</label>
        <div v-for="(t, i) in form.tasks" :key="i" class="task-row">
          <input v-model="t.done" type="checkbox" />
          <input v-model.trim="t.title" class="input" placeholder="Task title" />
          <input v-model="t.dueDate" type="date" class="input date" />
          <button type="button" class="btn btn-sm btn-ghost" @click="form.tasks.splice(i, 1)" aria-label="Remove task">✕</button>
        </div>
        <button type="button" class="btn btn-sm" @click="form.tasks.push({ title: '', dueDate: '', done: false })">+ Add task</button>
      </div>
    </form>
    <template #footer>
      <button class="btn" type="button" @click="$emit('close')">Cancel</button>
      <button class="btn btn-primary" type="submit" form="case-form" :disabled="saving">{{ saving ? 'Saving…' : 'Save case' }}</button>
    </template>
  </ModalDialog>
</template>

<script setup>
import { reactive, ref, computed, onMounted } from 'vue';
import ModalDialog from './ModalDialog.vue';
import http from '../api/http';
import { useUiStore } from '../stores/ui';
import { CASE_TYPES, PRIORITIES, STAGES } from '../utils/constants';
import { toInputDate } from '../utils/format';

const props = defineProps({
  caseItem: { type: Object, default: null },
  fixedClient: { type: Object, default: null }, // when opened from a client's page
});
const emit = defineEmits(['close', 'saved']);
const ui = useUiStore();
const c = props.caseItem || {};

const form = reactive({
  title: c.title || '',
  client: c.client?._id || c.client || props.fixedClient?._id || '',
  type: c.type || 'Housing',
  priority: c.priority || 'Medium',
  stage: c.stage || 'Intake',
  dueDate: toInputDate(c.dueDate),
  assignedTo: c.assignedTo?._id || c.assignedTo || '',
  description: c.description || '',
  tasks: (c.tasks || []).map((t) => ({ _id: t._id, title: t.title, done: t.done, dueDate: toInputDate(t.dueDate) })),
});
const clients = ref(props.fixedClient ? [props.fixedClient] : []);
const errors = reactive({});
const saving = ref(false);
const staff = computed(() => ui.staff.filter((s) => s.role !== 'viewer'));

onMounted(async () => {
  ui.loadStaff().catch(() => {});
  if (!props.fixedClient) {
    const { data } = await http.get('/clients', { params: { limit: 100, sort: 'lastName' } });
    clients.value = data.items;
    if (form.client && !clients.value.some((x) => x._id === form.client) && c.client?._id) clients.value.unshift(c.client);
  }
});

async function submit() {
  Object.keys(errors).forEach((k) => delete errors[k]);
  if (!form.title) errors.title = 'Required';
  if (!form.client) errors.client = 'Select a client';
  if (Object.keys(errors).length) return;
  saving.value = true;
  const payload = {
    ...form,
    dueDate: form.dueDate || null,
    assignedTo: form.assignedTo || undefined,
    tasks: form.tasks.filter((t) => t.title).map((t) => ({ ...t, dueDate: t.dueDate || null })),
  };
  try {
    const { data } = props.caseItem
      ? await http.put(`/cases/${props.caseItem._id}`, payload)
      : await http.post('/cases', payload);
    ui.notify(props.caseItem ? 'Case updated' : 'Case opened');
    emit('saved', data);
  } catch (e) {
    ui.notify(e.message, 'error');
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.task-row { display: flex; gap: 8px; align-items: center; margin-bottom: 8px; }
.task-row .date { max-width: 160px; }
</style>
