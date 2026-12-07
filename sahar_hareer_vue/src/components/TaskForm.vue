<template>
  <ModalDialog :title="task ? 'Edit task' : 'New task'" width="620px" @close="$emit('close')">
    <form id="task-form" class="form-grid" novalidate @submit.prevent="submit">
      <div class="field full">
        <label>Who is this task for?</label>
        <div class="seg">
          <button type="button" :class="{ active: form.audience === 'client' }" @click="form.audience = 'client'">A client (shows in their portal)</button>
          <button type="button" :class="{ active: form.audience === 'staff' }" @click="form.audience = 'staff'">A staff member</button>
        </div>
      </div>
      <div class="field full">
        <label>Title *</label>
        <input v-model.trim="form.title" :class="['input', { invalid: errors.title }]" placeholder="e.g. Upload proof of address" />
        <span v-if="errors.title" class="err">{{ errors.title }}</span>
      </div>
      <div class="field full">
        <label>Instructions</label>
        <textarea v-model="form.description" class="input" rows="3" maxlength="2000" :placeholder="form.audience === 'client' ? 'Use simple, clear language. The client will read this.' : ''" />
      </div>
      <div class="field">
        <label>Client {{ form.audience === 'client' ? '*' : '' }}</label>
        <ClientSelect v-model="form.client" :required="form.audience === 'client'" :invalid="!!errors.client" :disabled="!!fixedClient" :initial="fixedClient || task?.client" @update:model-value="loadRelated" />
        <span v-if="errors.client" class="err">{{ errors.client }}</span>
      </div>
      <div v-if="form.audience === 'staff'" class="field">
        <label>Assign to *</label>
        <select v-model="form.assignedTo" :class="['input', { invalid: errors.assignedTo }]">
          <option value="" disabled>Select…</option>
          <option v-for="s in staff" :key="s._id" :value="s._id">{{ s.name }}</option>
        </select>
        <span v-if="errors.assignedTo" class="err">{{ errors.assignedTo }}</span>
      </div>
      <div class="field">
        <label>Due date</label>
        <input v-model="form.dueDate" type="date" class="input" />
      </div>
      <div class="field">
        <label>Priority</label>
        <select v-model="form.priority" class="input"><option v-for="p in PRIORITIES" :key="p">{{ p }}</option></select>
      </div>
      <div class="field">
        <label>Related case</label>
        <select v-model="form.case" class="input" :disabled="!cases.length"><option value="">None</option><option v-for="c in cases" :key="c._id" :value="c._id">{{ c.title }}</option></select>
      </div>
      <div class="field">
        <label>Related program</label>
        <select v-model="form.program" class="input"><option value="">None</option><option v-for="p in programs" :key="p._id" :value="p._id">{{ p.name }}</option></select>
      </div>
      <label v-if="form.audience === 'client'" class="check full">
        <input v-model="form.requiresVerification" type="checkbox" /> Staff must verify before the task counts as complete
      </label>
      <p v-if="form.audience === 'client' && form.client && !hasPortal" class="notice small full">This client has no portal account yet, so they will not see the task until you give them portal access.</p>
    </form>
    <template #footer>
      <button class="btn" type="button" @click="$emit('close')">Cancel</button>
      <button class="btn btn-primary" type="submit" form="task-form" :disabled="saving">{{ saving ? 'Saving…' : 'Save task' }}</button>
    </template>
  </ModalDialog>
</template>

<script setup>
import { reactive, ref, computed, onMounted } from 'vue';
import ModalDialog from './ModalDialog.vue';
import ClientSelect from './ClientSelect.vue';
import http from '../api/http';
import { useUiStore } from '../stores/ui';
import { PRIORITIES } from '../utils/constants';
import { toInputDate } from '../utils/format';

const props = defineProps({
  task: { type: Object, default: null },
  fixedClient: { type: Object, default: null },
  fixedCase: { type: String, default: '' },
});
const emit = defineEmits(['close', 'saved']);
const ui = useUiStore();
const t = props.task || {};
const form = reactive({
  audience: t.audience || 'client',
  title: t.title || '',
  description: t.description || '',
  client: t.client?._id || t.client || props.fixedClient?._id || '',
  assignedTo: t.audience === 'staff' ? (t.assignedTo?._id || t.assignedTo || '') : '',
  dueDate: toInputDate(t.dueDate),
  priority: t.priority || 'Medium',
  case: t.case?._id || t.case || props.fixedCase || '',
  program: t.program?._id || t.program || '',
  requiresVerification: t.requiresVerification || false,
});
const errors = reactive({});
const saving = ref(false);
const cases = ref([]);
const programs = ref([]);
const hasPortal = ref(true);
const staff = computed(() => ui.staff.filter((s) => s.role !== 'viewer' && s.isActive !== false));

async function loadRelated() {
  if (!form.client) { cases.value = []; return; }
  const [c, detail] = await Promise.all([
    http.get('/cases', { params: { client: form.client } }).catch(() => ({ data: [] })),
    http.get(`/clients/${form.client}`).catch(() => ({ data: {} })),
  ]);
  cases.value = c.data;
  hasPortal.value = !!detail.data.portalUser?.isActive;
}

onMounted(async () => {
  ui.loadStaff().catch(() => {});
  programs.value = (await http.get('/programs').catch(() => ({ data: [] }))).data;
  loadRelated();
});

async function submit() {
  Object.keys(errors).forEach((k) => delete errors[k]);
  if (!form.title) errors.title = 'Required';
  if (form.audience === 'client' && !form.client) errors.client = 'Select a client';
  if (form.audience === 'staff' && !form.assignedTo) errors.assignedTo = 'Select a staff member';
  if (Object.keys(errors).length) return;
  saving.value = true;
  const payload = {
    ...form, client: form.client || undefined, case: form.case || undefined, program: form.program || undefined, dueDate: form.dueDate || null,
    assignedTo: form.audience === 'staff' ? form.assignedTo : undefined,
  };
  try {
    const { data } = props.task ? await http.put(`/tasks/${props.task._id}`, payload) : await http.post('/tasks', payload);
    ui.notify(props.task ? 'Task updated' : 'Task created');
    emit('saved', data);
  } catch (e) { ui.notify(e.message, 'error'); } finally { saving.value = false; }
}
</script>
