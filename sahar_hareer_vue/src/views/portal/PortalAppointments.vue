<template>
  <div>
    <h1 class="title">{{ t('appointments.title') }}</h1>
    <div class="seg" role="tablist">
      <button :class="{ active: tab === 'upcoming' }" role="tab" :aria-selected="tab === 'upcoming'" @click="tab = 'upcoming'">{{ t('appointments.upcoming') }}</button>
      <button :class="{ active: tab === 'past' }" role="tab" :aria-selected="tab === 'past'" @click="tab = 'past'">{{ t('appointments.past') }}</button>
    </div>
    <LoadingState v-if="loading" :text="t('common.loading')" />
    <ErrorState v-else-if="error" :message="error" :title="t('common.error')" :retry-text="t('common.retry')" @retry="load" />
    <template v-else-if="data">
      <EmptyState v-if="!shown.length" icon="📅" :title="t('appointments.empty')" />
      <article v-for="a in shown" :key="a._id" class="card appt">
        <div class="date-box">
          <span>{{ i18n.date(a.startsAt, { weekday: 'short' }) }}</span>
          <strong>{{ new Date(a.startsAt).getDate() }}</strong>
          <span>{{ i18n.date(a.startsAt, { month: 'short' }) }}</span>
        </div>
        <div class="body">
          <h2>{{ a.title }}</h2>
          <div class="line">🕘 {{ i18n.date(a.startsAt, { timeStyle: 'short' }) }} · {{ a.durationMin }} min</div>
          <div class="line">{{ a.mode === 'Virtual' ? '💻' : a.mode === 'Phone' ? '📞' : '📍' }} {{ a.mode === 'Phone' ? t('appointments.phone') : a.location }}</div>
          <div v-if="a.caseworker" class="line">👤 {{ t('appointments.with', { name: a.caseworker.name }) }}</div>
          <div v-if="a.interpreterNeeded" class="line">🗣 {{ t('appointments.interpreter') }}</div>
          <div class="pills">
            <span :class="['pill', a.status]">{{ t(`apptStatus.${a.status}`) }}</span>
            <span v-if="a.changeRequest?.status === 'Pending'" class="pill wait">⏳ {{ t('appointments.pending') }}</span>
          </div>
          <div v-if="tab === 'upcoming' && ['Scheduled', 'Confirmed'].includes(a.status)" class="actions">
            <a v-if="a.mode === 'Virtual' && a.meetingLink" :href="a.meetingLink" target="_blank" rel="noopener noreferrer" class="btn btn-teal">💻 {{ t('appointments.join') }}</a>
            <button v-if="a.status === 'Scheduled'" class="btn btn-teal" @click="confirm(a)">✓ {{ t('appointments.confirm') }}</button>
            <button v-if="a.changeRequest?.status !== 'Pending'" class="btn" @click="openRequest(a)">{{ t('appointments.change') }}</button>
          </div>
        </div>
      </article>
    </template>

    <ModalDialog v-if="req" :title="t('appointments.requestTitle')" width="500px" @close="req = null">
      <div class="form">
        <fieldset class="choices">
          <label :class="{ on: form.type === 'Reschedule' }"><input v-model="form.type" type="radio" value="Reschedule" /> {{ t('appointments.reschedule') }}</label>
          <label :class="{ on: form.type === 'Cancel' }"><input v-model="form.type" type="radio" value="Cancel" /> {{ t('appointments.cancel') }}</label>
        </fieldset>
        <label v-if="form.type === 'Reschedule'" class="field"><span>{{ t('appointments.preferred') }}</span><input v-model="form.preferredTime" class="input" maxlength="120" /></label>
        <label class="field"><span>{{ t('appointments.reason') }} ({{ t('common.optional') }})</span><textarea v-model="form.reason" class="input" rows="3" maxlength="500" /></label>
      </div>
      <template #footer>
        <button class="btn" @click="req = null">{{ t('common.cancel') }}</button>
        <button class="btn btn-teal" :disabled="saving" @click="sendRequest">{{ saving ? t('common.sending') : t('appointments.sendRequest') }}</button>
      </template>
    </ModalDialog>
  </div>
</template>

<script setup>
import { computed, ref, reactive } from 'vue';
import http from '../../api/http';
import { useI18n } from '../../i18n';
import { useUiStore } from '../../stores/ui';
import { useAsync } from '../../utils/useAsync';
import LoadingState from '../../components/LoadingState.vue';
import ErrorState from '../../components/ErrorState.vue';
import EmptyState from '../../components/EmptyState.vue';
import ModalDialog from '../../components/ModalDialog.vue';

const i18n = useI18n();
const ui = useUiStore();
const t = (...a) => i18n.t(...a);
const tab = ref('upcoming');
const { data, loading, error, load } = useAsync(async () => (await http.get('/portal/my-appointments')).data);
const shown = computed(() => {
  const now = Date.now();
  const list = data.value || [];
  return tab.value === 'upcoming'
    ? list.filter((a) => new Date(a.startsAt) >= now && !['Cancelled', 'Completed', 'No-show'].includes(a.status)).sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt))
    : list.filter((a) => new Date(a.startsAt) < now || ['Cancelled', 'Completed', 'No-show'].includes(a.status));
});
const req = ref(null);
const saving = ref(false);
const form = reactive({ type: 'Reschedule', reason: '', preferredTime: '' });
function openRequest(a) { req.value = a; Object.assign(form, { type: 'Reschedule', reason: '', preferredTime: '' }); }
async function sendRequest() {
  saving.value = true;
  try {
    await http.post(`/portal/my-appointments/${req.value._id}/request`, form);
    ui.notify(t('appointments.requestSent'));
    req.value = null;
    await load();
  } catch (e) { ui.notify(e.message, 'error'); } finally { saving.value = false; }
}
async function confirm(a) {
  try {
    await http.patch(`/portal/my-appointments/${a._id}/confirm`);
    a.status = 'Confirmed';
    ui.notify(t('appointments.confirmed'));
  } catch (e) { ui.notify(e.message, 'error'); }
}
</script>

<style scoped>
.title { font-size: 26px; margin-bottom: 14px; }
.seg { margin-bottom: 18px; }
.appt { display: flex; gap: 18px; padding: 18px; margin-bottom: 12px; }
.date-box { width: 70px; flex-shrink: 0; background: #e6f6f3; color: #0b7a6b; border-radius: 12px; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 8px 0; line-height: 1.25; }
.date-box strong { font-size: 26px; }
.date-box span { font-size: 12.5px; font-weight: 600; }
.body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.body h2 { font-size: 18px; margin-bottom: 4px; }
.line { color: #334155; }
.pills { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 6px; }
.pill { padding: 4px 11px; border-radius: 99px; font-size: 13px; font-weight: 600; background: #eef2f7; }
.pill.Confirmed, .pill.Completed { background: #e3f6ec; color: #0f7a4b; }
.pill.Scheduled { background: #e6efff; color: #2457b5; }
.pill.Cancelled, .pill.No-show { background: #fde8e8; color: #b42323; }
.pill.wait { background: #fff3dc; color: #9a5b00; }
.actions { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 10px; }
.btn-teal { background: #0e9f8c; color: #fff; border-color: #0e9f8c; }
.btn-teal:hover { background: #0b8676; text-decoration: none; }
.form { display: flex; flex-direction: column; gap: 14px; }
.choices { border: none; padding: 0; margin: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.choices label { border: 2px solid var(--border); border-radius: 12px; padding: 14px; cursor: pointer; font-weight: 500; }
.choices label.on { border-color: #0e9f8c; background: #f0faf8; }
.field { display: flex; flex-direction: column; gap: 6px; font-weight: 600; font-size: 14px; }
@media (max-width: 600px) { .appt { gap: 12px; } .date-box { width: 58px; } .actions .btn { flex: 1; } }
</style>
