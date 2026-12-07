<template>
  <ModalDialog :title="referral ? 'Update referral' : 'New referral'" width="640px" @close="$emit('close')">
    <form id="ref-form" class="form-grid" novalidate @submit.prevent="submit">
      <div class="field full">
        <label>Client *</label>
        <ClientSelect v-model="form.client" :invalid="!!errors.client" :disabled="!!referral || !!fixedClient" :initial="fixedClient || referral?.client" />
        <span v-if="errors.client" class="err">{{ errors.client }}</span>
      </div>
      <div class="field"><label>Category</label><select v-model="form.category" class="input"><option v-for="c in REFERRAL_CATEGORIES" :key="c">{{ c }}</option></select></div>
      <div class="field"><label>Status</label><select v-model="form.status" class="input"><option v-for="s in REFERRAL_STATUSES" :key="s">{{ s }}</option></select></div>
      <div class="field">
        <label>Service provider *</label>
        <input v-model.trim="form.providerName" :class="['input', { invalid: errors.providerName }]" />
        <span v-if="errors.providerName" class="err">{{ errors.providerName }}</span>
      </div>
      <div class="field"><label>Provider contact</label><input v-model.trim="form.providerContact" class="input" placeholder="Phone or email" /></div>
      <div class="field"><label>Referral date</label><input v-model="form.referralDate" type="date" class="input" /></div>
      <div class="field"><label>Follow-up date</label><input v-model="form.followUpDate" type="date" class="input" /></div>
      <div class="field full"><label>Reason</label><textarea v-model="form.reason" class="input" rows="2" maxlength="1000" /></div>
      <div class="field full"><label>Outcome</label><textarea v-model="form.outcome" class="input" rows="2" maxlength="1000" /></div>
      <label class="check full"><input v-model="form.sharedWithClient" type="checkbox" /> Show this referral in the client's portal</label>
      <p class="small muted full">Referrals connect clients with outside providers. RCMS does not provide legal or medical advice.</p>
    </form>
    <template #footer>
      <button class="btn" type="button" @click="$emit('close')">Cancel</button>
      <button class="btn btn-primary" type="submit" form="ref-form" :disabled="saving">{{ saving ? 'Saving…' : 'Save referral' }}</button>
    </template>
  </ModalDialog>
</template>

<script setup>
import { reactive, ref } from 'vue';
import ModalDialog from './ModalDialog.vue';
import ClientSelect from './ClientSelect.vue';
import http from '../api/http';
import { useUiStore } from '../stores/ui';
import { REFERRAL_CATEGORIES, REFERRAL_STATUSES } from '../utils/constants';
import { toInputDate } from '../utils/format';

const props = defineProps({ referral: { type: Object, default: null }, fixedClient: { type: Object, default: null } });
const emit = defineEmits(['close', 'saved']);
const ui = useUiStore();
const r = props.referral || {};
const form = reactive({
  client: r.client?._id || r.client || props.fixedClient?._id || '', category: r.category || 'Housing', status: r.status || 'Pending', providerName: r.providerName || '',
  providerContact: r.providerContact || '', referralDate: toInputDate(r.referralDate) || new Date().toISOString().slice(0, 10), followUpDate: toInputDate(r.followUpDate),
  reason: r.reason || '', outcome: r.outcome || '', sharedWithClient: r.sharedWithClient ?? true,
});
const errors = reactive({});
const saving = ref(false);

async function submit() {
  Object.keys(errors).forEach((k) => delete errors[k]);
  if (!form.client) errors.client = 'Select a client';
  if (!form.providerName) errors.providerName = 'Required';
  if (Object.keys(errors).length) return;
  saving.value = true;
  const payload = { ...form, followUpDate: form.followUpDate || null };
  try {
    const { data } = props.referral ? await http.put(`/referrals/${props.referral._id}`, payload) : await http.post('/referrals', payload);
    ui.notify(props.referral ? 'Referral updated' : 'Referral created');
    emit('saved', data);
  } catch (e) { ui.notify(e.message, 'error'); } finally { saving.value = false; }
}
</script>
