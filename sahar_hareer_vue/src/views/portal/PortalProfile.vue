<template>
  <div>
    <h1 class="title">{{ t('profile.title') }}</h1>
    <LoadingState v-if="loading" :text="t('common.loading')" />
    <ErrorState v-else-if="error" :message="error" :title="t('common.error')" :retry-text="t('common.retry')" @retry="load" />
    <template v-else-if="data">
      <div class="card head">
        <span class="avatar big">{{ initials(`${data.profile.firstName} ${data.profile.lastName}`) }}</span>
        <div>
          <h2>{{ data.profile.firstName }} {{ data.profile.lastName }}</h2>
          <div class="muted">{{ t('profile.clientId') }}: <code class="id">{{ data.profile.caseNumber }}</code> · {{ data.account.email }}</div>
        </div>
      </div>

      <section class="card sec">
        <h2>🌐 {{ t('profile.language') }}</h2>
        <p class="muted small">{{ t('profile.languageHint') }}</p>
        <LanguageSwitcher />
      </section>

      <form class="card sec" @submit.prevent="save">
        <h2>📞 {{ t('profile.contact') }}</h2>
        <div class="grid">
          <label class="field"><span>{{ t('profile.phone') }}</span><input v-model="form.contact.phone" class="input" type="tel" maxlength="40" /></label>
          <label class="field"><span>{{ t('profile.email') }}</span><input v-model="form.contact.email" class="input" type="email" maxlength="120" /></label>
          <label class="field"><span>{{ t('profile.address') }}</span><input v-model="form.contact.address" class="input" maxlength="200" /></label>
          <label class="field"><span>{{ t('profile.city') }}</span><input v-model="form.contact.city" class="input" maxlength="80" /></label>
        </div>
        <h2 class="mt">🆘 {{ t('profile.emergency') }}</h2>
        <div class="grid">
          <label class="field"><span>{{ t('profile.name') }}</span><input v-model="form.emergencyContact.name" class="input" maxlength="120" /></label>
          <label class="field"><span>{{ t('profile.relationship') }}</span><input v-model="form.emergencyContact.relationship" class="input" maxlength="60" /></label>
          <label class="field"><span>{{ t('profile.phone') }}</span><input v-model="form.emergencyContact.phone" class="input" type="tel" maxlength="40" /></label>
        </div>
        <h2 class="mt">🔒 {{ t('profile.privacy') }}</h2>
        <details v-if="data.organization?.privacyNotice" class="notice-box">
          <summary>{{ t('profile.privacyNotice') }}</summary>
          <p>{{ data.organization.privacyNotice }}</p>
        </details>
        <label class="check"><input v-model="form.consent.privacyNoticeAccepted" type="checkbox" /> {{ t('profile.consentPrivacy') }}</label>
        <label class="check"><input v-model="form.consent.dataSharingConsent" type="checkbox" /> {{ t('profile.consentSharing') }}</label>
        <label class="check"><input v-model="form.consent.aiProcessingConsent" type="checkbox" /> {{ t('profile.consentAi') }}</label>
        <div class="actions"><button class="btn btn-teal" :disabled="saving">{{ saving ? t('common.saving') : t('common.save') }}</button></div>
      </form>

      <form class="card sec" @submit.prevent="changePassword">
        <h2>🔑 {{ t('profile.password') }}</h2>
        <div class="grid">
          <label class="field"><span>{{ t('profile.currentPassword') }}</span><input v-model="pw.current" class="input" type="password" autocomplete="current-password" required /></label>
          <label class="field"><span>{{ t('profile.newPassword') }}</span><input v-model="pw.next" class="input" type="password" autocomplete="new-password" minlength="8" required /></label>
        </div>
        <p class="small muted">{{ t('profile.passwordHint') }}</p>
        <div class="actions"><button class="btn" :disabled="pwSaving">{{ t('profile.password') }}</button></div>
      </form>
    </template>
  </div>
</template>

<script setup>
import { reactive, ref, watch } from 'vue';
import http from '../../api/http';
import { useI18n } from '../../i18n';
import { useUiStore } from '../../stores/ui';
import { useAuthStore } from '../../stores/auth';
import { useAsync } from '../../utils/useAsync';
import LoadingState from '../../components/LoadingState.vue';
import ErrorState from '../../components/ErrorState.vue';
import LanguageSwitcher from '../../components/LanguageSwitcher.vue';
import { initials } from '../../utils/format';

const i18n = useI18n();
const ui = useUiStore();
const auth = useAuthStore();
const t = (...a) => i18n.t(...a);
const { data, loading, error, load } = useAsync(async () => (await http.get('/portal/my-profile')).data);
const form = reactive({ contact: {}, emergencyContact: {}, consent: {} });
watch(data, (d) => {
  if (!d) return;
  form.contact = { ...(d.profile.contact || {}) };
  form.emergencyContact = { ...(d.profile.emergencyContact || {}) };
  form.consent = { ...(d.profile.consent || {}) };
}, { immediate: true });
const saving = ref(false);
async function save() {
  saving.value = true;
  try {
    await http.put('/portal/my-profile', form);
    ui.notify(t('profile.saved'));
  } catch (e) { ui.notify(e.message, 'error'); } finally { saving.value = false; }
}
const pw = reactive({ current: '', next: '' });
const pwSaving = ref(false);
async function changePassword() {
  pwSaving.value = true;
  try {
    const { data: d } = await http.post('/auth/change-password', { currentPassword: pw.current, newPassword: pw.next });
    auth.passwordChanged(d.token);
    pw.current = ''; pw.next = '';
    ui.notify(t('profile.passwordChanged'));
  } catch (e) { ui.notify(e.message, 'error'); } finally { pwSaving.value = false; }
}
</script>

<style scoped>
.title { font-size: 26px; margin-bottom: 16px; }
.head { display: flex; gap: 16px; align-items: center; padding: 20px; margin-bottom: 16px; }
.avatar.big { width: 60px; height: 60px; font-size: 20px; background: #0e9f8c; }
.head h2 { font-size: 20px; }
.sec { padding: 22px; margin-bottom: 16px; display: flex; flex-direction: column; gap: 12px; }
.sec h2 { font-size: 17px; }
.mt { margin-top: 10px; }
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.field { display: flex; flex-direction: column; gap: 6px; font-weight: 600; font-size: 14px; }
.check { font-weight: 400; line-height: 1.5; align-items: flex-start; }
.check input { margin-top: 4px; width: 18px; height: 18px; flex-shrink: 0; }
.notice-box { background: #f6f8fb; border-radius: 10px; padding: 10px 14px; }
.notice-box summary { cursor: pointer; font-weight: 600; }
.actions { display: flex; justify-content: flex-end; }
.btn-teal { background: #0e9f8c; color: #fff; border-color: #0e9f8c; padding: 11px 22px; }
.btn-teal:hover { background: #0b8676; }
@media (max-width: 760px) { .grid { grid-template-columns: 1fr; } }
</style>
