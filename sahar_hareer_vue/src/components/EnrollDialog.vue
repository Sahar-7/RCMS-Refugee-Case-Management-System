<template>
  <ModalDialog :title="client ? `Enroll ${client.firstName} in a program` : `Enroll a client in ${program?.name}`" width="520px" @close="$emit('close')">
    <div class="form-grid">
      <div v-if="!client" class="field full"><label>Client *</label><ClientSelect v-model="clientId" /></div>
      <div v-if="!program" class="field full">
        <label>Program *</label>
        <select v-model="programId" class="input">
          <option value="" disabled>Select a program…</option>
          <option v-for="p in programs" :key="p._id" :value="p._id" :disabled="p.status !== 'Active'">{{ p.name }} — {{ p.seatsLeft }} seats left{{ p.status !== 'Active' ? ` (${p.status})` : '' }}</option>
        </select>
      </div>
      <p class="small muted full">If the program is full the client is added to the waiting list. Programs that need approval start as "Pending".</p>
    </div>
    <template #footer>
      <button class="btn" @click="$emit('close')">Cancel</button>
      <button class="btn btn-primary" :disabled="!(client?._id || clientId) || !(program?._id || programId) || saving" @click="save">{{ saving ? 'Enrolling…' : 'Enroll' }}</button>
    </template>
  </ModalDialog>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import ModalDialog from './ModalDialog.vue';
import ClientSelect from './ClientSelect.vue';
import http from '../api/http';
import { useUiStore } from '../stores/ui';

const props = defineProps({ client: { type: Object, default: null }, program: { type: Object, default: null } });
const emit = defineEmits(['close', 'saved']);
const ui = useUiStore();
const programs = ref([]);
const programId = ref('');
const clientId = ref('');
const saving = ref(false);
onMounted(async () => { if (!props.program) programs.value = (await http.get('/programs')).data; });
async function save() {
  saving.value = true;
  try {
    const { data } = await http.post('/enrollments', { client: props.client?._id || clientId.value, program: props.program?._id || programId.value });
    ui.notify(`Enrollment created (${data.status})`);
    emit('saved', data);
  } catch (e) { ui.notify(e.message, 'error'); } finally { saving.value = false; }
}
</script>
