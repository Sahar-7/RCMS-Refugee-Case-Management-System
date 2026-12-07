<template>
  <ModalDialog title="Request a document" width="580px" @close="$emit('close')">
    <form id="doc-form" class="form-grid" novalidate @submit.prevent="submit">
      <div class="field full">
        <label>Client *</label>
        <ClientSelect v-model="form.client" :invalid="!!errors.client" :disabled="!!fixedClient" :initial="fixedClient" />
        <span v-if="errors.client" class="err">{{ errors.client }}</span>
      </div>
      <div class="field full">
        <label>Document name *</label>
        <input v-model.trim="form.title" :class="['input', { invalid: errors.title }]" placeholder="e.g. Proof of address" />
        <span v-if="errors.title" class="err">{{ errors.title }}</span>
      </div>
      <div class="field"><label>Type</label><select v-model="form.documentType" class="input"><option v-for="d in DOC_TYPES" :key="d">{{ d }}</option></select></div>
      <div class="field"><label>Needed by</label><input v-model="form.dueDate" type="date" class="input" /></div>
      <div class="field full"><label>Instructions for the client</label><textarea v-model="form.instructions" class="input" rows="3" maxlength="1000" placeholder="Simple, clear language. The client will see this." /></div>
    </form>
    <template #footer>
      <button class="btn" type="button" @click="$emit('close')">Cancel</button>
      <button class="btn btn-primary" type="submit" form="doc-form" :disabled="saving">{{ saving ? 'Sending…' : 'Send request' }}</button>
    </template>
  </ModalDialog>
</template>

<script setup>
import { reactive, ref } from 'vue';
import ModalDialog from './ModalDialog.vue';
import ClientSelect from './ClientSelect.vue';
import http from '../api/http';
import { useUiStore } from '../stores/ui';
import { DOC_TYPES } from '../utils/constants';

const props = defineProps({ fixedClient: { type: Object, default: null } });
const emit = defineEmits(['close', 'saved']);
const ui = useUiStore();
const form = reactive({ client: props.fixedClient?._id || '', title: '', documentType: 'Other', dueDate: '', instructions: '' });
const errors = reactive({});
const saving = ref(false);

async function submit() {
  Object.keys(errors).forEach((k) => delete errors[k]);
  if (!form.client) errors.client = 'Select a client';
  if (!form.title) errors.title = 'Required';
  if (Object.keys(errors).length) return;
  saving.value = true;
  try {
    const { data } = await http.post('/documents', { ...form, dueDate: form.dueDate || undefined });
    ui.notify('Document requested. The client was notified.');
    emit('saved', data);
  } catch (e) { ui.notify(e.message, 'error'); } finally { saving.value = false; }
}
</script>
