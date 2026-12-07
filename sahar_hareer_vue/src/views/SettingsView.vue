<template>
  <div class="page narrow">
    <div class="page-header"><div><h1>Settings</h1><p>Your account security and preferences{{ auth.isAdmin ? ', and organization settings' : '' }}.</p></div></div>
    <div class="tabs" role="tablist">
      <button v-for="t in tabs" :key="t.key" role="tab" :aria-selected="tab === t.key" :class="['tab', { active: tab === t.key }]" @click="tab = t.key">{{ t.label }}</button>
    </div>

    <!-- Security -->
    <template v-if="tab === 'security'">
      <section class="card sec">
        <h2>🔐 Two-step verification</h2>
        <p class="muted">Protect your account with a code from an authenticator app (Google Authenticator, Microsoft Authenticator, Authy…).</p>
        <template v-if="auth.user?.mfa?.enabled">
          <p class="notice info small">✅ Two-step verification is <strong>on</strong>.</p>
          <form class="row" @submit.prevent="disableMfa">
            <input v-model="mfa.password" type="password" class="input auto" placeholder="Password" autocomplete="current-password" required />
            <input v-model="mfa.code" class="input auto" placeholder="6-digit code" inputmode="numeric" maxlength="6" required />
            <button class="btn btn-danger">Turn off</button>
          </form>
        </template>
        <template v-else-if="mfa.setup">
          <ol class="steps">
            <li>Scan this QR code with your authenticator app:<div class="qr"><img :src="mfa.setup.qrCode" alt="QR code for two-step verification" width="180" height="180" /></div>
              <div class="small muted">Can't scan? Enter this key: <code class="id">{{ mfa.setup.secret }}</code></div></li>
            <li>Enter the 6-digit code the app shows:
              <form class="row" @submit.prevent="enableMfa"><input v-model="mfa.code" class="input auto code" inputmode="numeric" maxlength="6" required /><button class="btn btn-primary">Turn on</button></form></li>
          </ol>
        </template>
        <button v-else class="btn btn-primary" @click="startMfa">Set up two-step verification</button>
        <div v-if="mfa.recovery" class="notice small recovery">
          <div><strong>Save these recovery codes now.</strong> Each works once if you lose your phone. They will not be shown again.
            <div class="codes"><code v-for="c in mfa.recovery" :key="c">{{ c }}</code></div></div>
        </div>
      </section>

      <form class="card sec" @submit.prevent="changePassword">
        <h2>🔑 Password</h2>
        <div class="form-grid">
          <div class="field"><label for="cp">Current password</label><input id="cp" v-model="pw.current" type="password" class="input" autocomplete="current-password" required /></div>
          <div class="field"><label for="np">New password</label><input id="np" v-model="pw.next" type="password" class="input" autocomplete="new-password" minlength="8" required /></div>
        </div>
        <p class="small muted">At least 8 characters with letters and numbers. Other devices will be signed out.</p>
        <div><button class="btn">Change password</button></div>
      </form>

      <section class="card sec">
        <h2>💻 Signed-in devices</h2>
        <ul class="rows">
          <li v-for="s in sessions" :key="s._id">
            <div class="grow"><strong>{{ device(s.userAgent) }}</strong> <span v-if="s.current" class="badge b-green">This device</span><div class="small muted">Signed in {{ timeAgo(s.createdAt) }}</div></div>
            <button v-if="!s.current" class="btn btn-sm" @click="endSession(s)">Sign out</button>
          </li>
        </ul>
      </section>
    </template>

    <!-- Notifications -->
    <section v-if="tab === 'notifications'" class="card sec">
      <h2>🔔 Notification preferences</h2>
      <p class="muted">Choose which in-app notifications you receive.</p>
      <label v-for="(label, key) in PREFS" :key="key" class="check pref"><input v-model="prefs[key]" type="checkbox" /> {{ label }}</label>
      <div><button class="btn btn-primary" @click="savePrefs">Save preferences</button></div>
    </section>

    <!-- Organization (admin) -->
    <form v-if="tab === 'org' && org" class="card sec" @submit.prevent="saveOrg">
      <h2>🏢 Organization</h2>
      <div class="form-grid">
        <div class="field full"><label>Name</label><input v-model="org.name" class="input" /></div>
        <div class="field"><label>Phone</label><input v-model="org.phone" class="input" /></div>
        <div class="field"><label>Email</label><input v-model="org.email" class="input" /></div>
        <div class="field full"><label>Office hours (shown to clients)</label><input v-model="org.officeHours" class="input" /></div>
        <div class="field full"><label>Emergency instructions (shown in the client portal)</label><textarea v-model="org.emergencyInstructions" class="input" rows="2" /></div>
        <div class="field full"><label>Privacy notice (shown to clients)</label><textarea v-model="org.privacyNotice" class="input" rows="5" /></div>
      </div>
      <h3 class="sub">Policies</h3>
      <label class="check"><input v-model="org.settings.aiEnabled" type="checkbox" /> Allow AI-assisted case summaries (only for clients who consented; names and contact details are never sent)</label>
      <label class="check"><input v-model="org.settings.requireStaffMfa" type="checkbox" /> Remind staff to turn on two-step verification</label>
      <div class="form-grid">
        <div class="field"><label>Document retention (years)</label><input v-model.number="org.settings.documentRetentionYears" type="number" min="1" max="50" class="input" /></div>
        <div class="field"><label>Default portal language</label><select v-model="org.settings.defaultLanguage" class="input"><option value="en">English</option><option value="fa">Dari</option><option value="ps">Pashto</option></select></div>
      </div>
      <div><button class="btn btn-primary">Save organization settings</button></div>
    </form>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import http from '../api/http';
import { useAuthStore } from '../stores/auth';
import { useUiStore } from '../stores/ui';
import { timeAgo } from '../utils/format';

const auth = useAuthStore();
const ui = useUiStore();
const tab = ref('security');
const tabs = computed(() => [{ key: 'security', label: 'Security' }, { key: 'notifications', label: 'Notifications' }, ...(auth.isAdmin ? [{ key: 'org', label: 'Organization' }] : [])]);
const PREFS = { messages: 'New messages', documents: 'Document submissions', tasks: 'Tasks', appointments: 'Appointments and change requests', cases: 'Case updates and escalations', programs: 'Program enrollments' };
const mfa = reactive({ setup: null, code: '', password: '', recovery: null });
const pw = reactive({ current: '', next: '' });
const sessions = ref([]);
const prefs = reactive({ ...(auth.user?.notificationPrefs || {}) });
const org = ref(null);

const device = (ua = '') => {
  const browser = /Edg/.test(ua) ? 'Edge' : /Chrome/.test(ua) ? 'Chrome' : /Firefox/.test(ua) ? 'Firefox' : /Safari/.test(ua) ? 'Safari' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Linux/.test(ua) ? 'Linux' : '';
  return `${browser}${os ? ` on ${os}` : ''}`;
};

async function loadSessions() { sessions.value = (await http.get('/auth/sessions')).data; }
async function startMfa() { try { mfa.setup = (await http.post('/auth/mfa/setup')).data; } catch (e) { ui.notify(e.message, 'error'); } }
async function enableMfa() {
  try {
    const { data } = await http.post('/auth/mfa/enable', { code: mfa.code });
    mfa.recovery = data.recoveryCodes; mfa.setup = null; mfa.code = '';
    await auth.refreshMe();
    ui.notify('Two-step verification is on');
  } catch (e) { ui.notify(e.message, 'error'); }
}
async function disableMfa() {
  try { await http.post('/auth/mfa/disable', { password: mfa.password, code: mfa.code }); mfa.password = ''; mfa.code = ''; await auth.refreshMe(); ui.notify('Two-step verification is off'); } catch (e) { ui.notify(e.message, 'error'); }
}
async function changePassword() {
  try {
    const { data } = await http.post('/auth/change-password', { currentPassword: pw.current, newPassword: pw.next });
    auth.passwordChanged(data.token); pw.current = ''; pw.next = '';
    ui.notify('Password changed. Other devices were signed out.');
    loadSessions();
  } catch (e) { ui.notify(e.message, 'error'); }
}
async function endSession(s) { try { await http.delete(`/auth/sessions/${s._id}`); ui.notify('Device signed out'); loadSessions(); } catch (e) { ui.notify(e.message, 'error'); } }
async function savePrefs() { try { await http.put('/auth/preferences', { notificationPrefs: prefs }); await auth.refreshMe(); ui.notify('Preferences saved'); } catch (e) { ui.notify(e.message, 'error'); } }
async function saveOrg() { try { org.value = (await http.put('/organization', org.value)).data; await auth.refreshMe(); ui.notify('Organization settings saved'); } catch (e) { ui.notify(e.message, 'error'); } }

onMounted(async () => {
  loadSessions().catch(() => {});
  if (auth.isAdmin) org.value = (await http.get('/organization')).data;
});
</script>

<style scoped>
.narrow { max-width: 860px; }
.sec { padding: 22px; margin-bottom: 16px; display: flex; flex-direction: column; gap: 12px; }
.sec h2 { font-size: 17px; }
.sec p { margin: 0; }
.auto { width: auto; }
.code { width: 130px; letter-spacing: 0.25em; text-align: center; font-size: 18px; }
.steps { padding-inline-start: 20px; display: flex; flex-direction: column; gap: 16px; margin: 0; }
.qr { margin: 10px 0; }
.recovery { flex-direction: column; }
.codes { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 8px; }
.codes code { background: #fff; padding: 4px 6px; border-radius: 5px; text-align: center; }
.rows { list-style: none; margin: 0; padding: 0; }
.rows li { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid #eef2f6; }
.grow { flex: 1; }
.pref { padding: 4px 0; }
.sub { font-size: 14px; margin-top: 6px; }
@media (max-width: 600px) { .codes { grid-template-columns: repeat(2, 1fr); } }
</style>
