<template>
  <div class="page">
    <div class="page-header">
      <div><h1>Team</h1><p>Staff accounts, roles, permissions and current workload.</p></div>
      <button v-if="auth.isAdmin" class="btn btn-primary" @click="openCreate">+ Add staff member</button>
    </div>
    <LoadingState v-if="loading" />
    <ErrorState v-else-if="error" :message="error" @retry="load" />
    <div v-else class="grid team-grid">
      <div v-for="u in staff" :key="u._id" :class="['card', 'member', { inactive: !u.isActive }]">
        <div class="row nowrap">
          <span class="avatar">{{ initials(u.name) }}</span>
          <div class="grow"><strong>{{ u.name }}</strong><div class="small muted">{{ u.title || '—' }}</div></div>
          <StatusBadge :value="u.role" />
        </div>
        <div class="small contact">✉️ {{ u.email }}<span v-if="u.phone"> · 📞 {{ u.phone }}</span></div>
        <div class="nums">
          <div><strong>{{ u.activeClients }}</strong><span>clients</span></div>
          <div><strong>{{ u.openCases }}</strong><span>open cases</span></div>
          <div><strong :class="{ late: u.overdueCases }">{{ u.overdueCases }}</strong><span>overdue</span></div>
        </div>
        <div class="load" :title="`Workload: ${u.openCases} open cases`"><div :class="['bar', loadClass(u.openCases)]" :style="{ width: Math.min(u.openCases * 12, 100) + '%' }" /></div>
        <div class="small muted">🗣 {{ (u.languages || []).join(', ') || '—' }}</div>
        <div v-if="auth.isAdmin" class="small muted">
          {{ u.mfa?.enabled ? '🔐 2-step on' : '🔓 2-step off' }} · Last sign-in {{ u.lastLogin ? timeAgo(u.lastLogin) : 'never' }}<span v-if="!u.isActive"> · <strong>Deactivated</strong></span>
        </div>
        <div v-if="auth.isAdmin && u._id !== auth.user._id" class="row actions">
          <button class="btn btn-sm" @click="openEdit(u)">Role & permissions</button>
          <button class="btn btn-sm" @click="resetPassword(u)">Reset password</button>
          <button class="btn btn-sm btn-ghost" @click="toggleActive(u)">{{ u.isActive ? 'Deactivate' : 'Activate' }}</button>
        </div>
      </div>
    </div>

    <ModalDialog v-if="editing" :title="editing._id ? `Edit ${editing.name}` : 'Add staff member'" width="560px" @close="editing = null">
      <form id="user-form" class="form-grid" @submit.prevent="save">
        <div class="field"><label>Full name *</label><input v-model.trim="editing.name" class="input" required /></div>
        <div class="field"><label>Email *</label><input v-model.trim="editing.email" type="email" class="input" :disabled="!!editing._id" required /></div>
        <div class="field"><label>Job title</label><input v-model.trim="editing.title" class="input" /></div>
        <div class="field"><label>Phone</label><input v-model.trim="editing.phone" class="input" /></div>
        <div class="field"><label>Role</label><select v-model="editing.role" class="input"><option value="caseworker">Caseworker</option><option value="admin">Admin</option><option value="viewer">Viewer (read-only)</option></select></div>
        <div class="field"><label>Languages (comma separated)</label><input v-model="editing.languagesText" class="input" placeholder="English, Dari" /></div>
        <fieldset class="full perms">
          <legend class="small">Extra permissions</legend>
          <label v-for="p in PERMISSIONS" :key="p.key" class="check"><input v-model="editing.permissions" type="checkbox" :value="p.key" /> {{ p.label }}</label>
        </fieldset>
        <p v-if="!editing._id" class="small muted full">A temporary password will be created. The person must change it at first sign-in.</p>
      </form>
      <template #footer>
        <button class="btn" @click="editing = null">Cancel</button>
        <button class="btn btn-primary" type="submit" form="user-form">{{ editing._id ? 'Save changes' : 'Create account' }}</button>
      </template>
    </ModalDialog>

    <ModalDialog v-if="tempPassword" title="Temporary password" width="440px" @close="tempPassword = null">
      <p>Share this with <strong>{{ tempPassword.name }}</strong> privately (not by email). It works once; they must choose a new password at sign-in.</p>
      <p class="pw"><code class="id">{{ tempPassword.password }}</code></p>
      <template #footer><button class="btn btn-primary" @click="tempPassword = null">Done</button></template>
    </ModalDialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import http from '../api/http';
import { useAuthStore } from '../stores/auth';
import { useUiStore } from '../stores/ui';
import StatusBadge from '../components/StatusBadge.vue';
import LoadingState from '../components/LoadingState.vue';
import ErrorState from '../components/ErrorState.vue';
import ModalDialog from '../components/ModalDialog.vue';
import { PERMISSIONS } from '../utils/constants';
import { initials, timeAgo } from '../utils/format';

const auth = useAuthStore();
const ui = useUiStore();
const staff = ref([]);
const loading = ref(true);
const error = ref('');
const editing = ref(null);
const tempPassword = ref(null);
const loadClass = (n) => (n >= 7 ? 'high' : n >= 4 ? 'mid' : 'low');

async function load() {
  loading.value = !staff.value.length;
  error.value = '';
  try { staff.value = await ui.loadStaff(true); } catch (e) { error.value = e.message; } finally { loading.value = false; }
}
function openCreate() { editing.value = { name: '', email: '', title: '', phone: '', role: 'caseworker', languagesText: '', permissions: [] }; }
function openEdit(u) { editing.value = { ...u, languagesText: (u.languages || []).join(', '), permissions: [...(u.permissions || [])] }; }
async function save() {
  const e = editing.value;
  const body = { name: e.name, title: e.title, phone: e.phone, role: e.role, permissions: e.permissions, languages: e.languagesText.split(',').map((s) => s.trim()).filter(Boolean) };
  try {
    if (e._id) {
      await http.put(`/users/${e._id}`, body);
      ui.notify('Staff member updated');
    } else {
      const { data } = await http.post('/users', { ...body, email: e.email });
      if (data.temporaryPassword) tempPassword.value = { name: data.user.name, password: data.temporaryPassword };
      ui.notify('Account created');
    }
    editing.value = null;
    load();
  } catch (err) { ui.notify(err.message, 'error'); }
}
async function resetPassword(u) {
  if (!(await ui.confirm({ title: `Reset password for ${u.name}?`, message: 'They will be signed out everywhere and must use the new temporary password.', confirmText: 'Reset password' }))) return;
  try { const { data } = await http.post(`/users/${u._id}/reset-password`); tempPassword.value = { name: u.name, password: data.temporaryPassword }; } catch (e) { ui.notify(e.message, 'error'); }
}
async function toggleActive(u) {
  if (u.isActive && !(await ui.confirm({ title: `Deactivate ${u.name}?`, message: 'They will be signed out immediately and will not be able to sign in. Their records are kept.', confirmText: 'Deactivate', danger: true }))) return;
  try { await http.put(`/users/${u._id}`, { isActive: !u.isActive }); ui.notify(u.isActive ? 'Account deactivated' : 'Account activated'); load(); } catch (e) { ui.notify(e.message, 'error'); }
}
onMounted(load);
</script>

<style scoped>
.team-grid { grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); }
.member { padding: 18px; display: flex; flex-direction: column; gap: 11px; }
.member.inactive { opacity: 0.6; }
.nowrap { flex-wrap: nowrap; }
.grow { flex: 1; min-width: 0; }
.contact { color: #475569; overflow: hidden; text-overflow: ellipsis; }
.nums { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.nums div { background: #f6f8fb; border-radius: 8px; padding: 8px 10px; display: flex; flex-direction: column; }
.nums strong { font-size: 20px; }
.nums span { font-size: 11.5px; color: var(--muted); }
.late { color: var(--danger); }
.load { height: 6px; background: #edf1f6; border-radius: 99px; overflow: hidden; }
.bar { height: 100%; border-radius: 99px; }
.bar.low { background: var(--success); } .bar.mid { background: var(--warning); } .bar.high { background: var(--danger); }
.actions { gap: 6px; }
.perms { border: 1px solid var(--border); border-radius: 8px; padding: 10px 14px; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.pw { text-align: center; font-size: 20px; }
</style>
