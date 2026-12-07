<template>
  <ModalDialog :title="program ? 'Edit program' : 'New program'" width="700px" @close="$emit('close')">
    <form id="program-form" class="form-grid" novalidate @submit.prevent="submit">
      <div class="field full">
        <label>Program name *</label>
        <input v-model.trim="form.name" :class="['input', { invalid: errors.name }]" />
        <span v-if="errors.name" class="err">{{ errors.name }}</span>
      </div>
      <div class="field full"><label>Description</label><textarea v-model="form.description" class="input" rows="3" maxlength="2000" /></div>
      <div class="field"><label>Category</label><select v-model="form.category" class="input"><option v-for="c in PROGRAM_CATEGORIES" :key="c">{{ c }}</option></select></div>
      <div class="field"><label>Status</label><select v-model="form.status" class="input"><option v-for="s in PROGRAM_STATUSES" :key="s">{{ s }}</option></select></div>
      <div class="field full"><label>Eligibility</label><input v-model.trim="form.eligibility" class="input" placeholder="Who can join?" /></div>
      <div class="field"><label>Start date</label><input v-model="form.startDate" type="date" class="input" /></div>
      <div class="field">
        <label>End date</label>
        <input v-model="form.endDate" type="date" :class="['input', { invalid: errors.endDate }]" />
        <span v-if="errors.endDate" class="err">{{ errors.endDate }}</span>
      </div>
      <div class="field">
        <label>Capacity *</label>
        <input v-model.number="form.capacity" type="number" min="1" :class="['input', { invalid: errors.capacity }]" />
        <span v-if="errors.capacity" class="err">{{ errors.capacity }}</span>
      </div>
      <div class="field">
        <label>Coordinator</label>
        <select v-model="form.coordinator" class="input"><option value="">None</option><option v-for="s in staff" :key="s._id" :value="s._id">{{ s.name }}</option></select>
      </div>
      <div class="field"><label>Delivery</label><select v-model="form.deliveryMethod" class="input"><option>In person</option><option>Virtual</option><option>Hybrid</option></select></div>
      <div class="field"><label>Location</label><input v-model.trim="form.location" class="input" /></div>
      <div class="field full"><label>Schedule</label><input v-model.trim="form.schedule" class="input" placeholder="e.g. Tue & Thu, 6–8 PM" /></div>
      <label class="check full"><input v-model="form.requiresApproval" type="checkbox" /> Enrollments need staff approval</label>
    </form>
    <template #footer>
      <button class="btn" type="button" @click="$emit('close')">Cancel</button>
      <button class="btn btn-primary" type="submit" form="program-form" :disabled="saving">{{ saving ? 'Saving…' : 'Save program' }}</button>
    </template>
  </ModalDialog>
</template>

<script setup>
import { reactive, ref, computed, onMounted } from 'vue';
import ModalDialog from './ModalDialog.vue';
import http from '../api/http';
import { useUiStore } from '../stores/ui';
import { PROGRAM_CATEGORIES, PROGRAM_STATUSES } from '../utils/constants';
import { toInputDate } from '../utils/format';

const props = defineProps({ program: { type: Object, default: null } });
const emit = defineEmits(['close', 'saved']);
const ui = useUiStore();
const p = props.program || {};
const form = reactive({
  name: p.name || '', description: p.description || '', category: p.category || 'Employment', status: p.status || 'Active', eligibility: p.eligibility || '',
  startDate: toInputDate(p.startDate), endDate: toInputDate(p.endDate), capacity: p.capacity || 20, coordinator: p.coordinator?._id || p.coordinator || '',
  deliveryMethod: p.deliveryMethod || 'In person', location: p.location || '', schedule: p.schedule || '', requiresApproval: p.requiresApproval || false,
});
const errors = reactive({});
const saving = ref(false);
const staff = computed(() => ui.staff.filter((s) => s.role !== 'viewer'));
onMounted(() => ui.loadStaff().catch(() => {}));

async function submit() {
  Object.keys(errors).forEach((k) => delete errors[k]);
  if (!form.name) errors.name = 'Required';
  if (!(form.capacity >= 1)) errors.capacity = 'Must be at least 1';
  if (form.startDate && form.endDate && form.endDate < form.startDate) errors.endDate = 'Must be after the start date';
  if (Object.keys(errors).length) return;
  saving.value = true;
  const payload = { ...form, coordinator: form.coordinator || undefined, startDate: form.startDate || null, endDate: form.endDate || null };
  try {
    const { data } = props.program ? await http.put(`/programs/${props.program._id}`, payload) : await http.post('/programs', payload);
    ui.notify(props.program ? 'Program updated' : 'Program created');
    emit('saved', data);
  } catch (e) { ui.notify(e.message, 'error'); } finally { saving.value = false; }
}
</script>
