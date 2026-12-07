<template>
  <div class="wrap">
    <form class="card box" @submit.prevent="submit">
      <h1>Choose a new password</h1>
      <p class="muted">For your security, please replace the temporary password before continuing.</p>
      <div class="field"><label for="cur">Temporary / current password</label><input id="cur" v-model="current" type="password" class="input" autocomplete="current-password" required /></div>
      <div class="field"><label for="new">New password</label><input id="new" v-model="next" type="password" class="input" autocomplete="new-password" minlength="8" required /></div>
      <div class="field"><label for="rep">Repeat new password</label><input id="rep" v-model="repeat" type="password" class="input" autocomplete="new-password" required /></div>
      <ul class="rules small">
        <li :class="{ ok: next.length >= 8 }">At least 8 characters</li>
        <li :class="{ ok: /[A-Za-z]/.test(next) && /\d/.test(next) }">Letters and numbers</li>
        <li :class="{ ok: next && next === repeat }">Both passwords match</li>
      </ul>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="btn btn-primary" :disabled="loading || next !== repeat">{{ loading ? 'Saving…' : 'Save and continue' }}</button>
      <button type="button" class="link-btn small" @click="signOut">Sign out</button>
    </form>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import http from '../api/http';
import { useAuthStore } from '../stores/auth';

const auth = useAuthStore();
const router = useRouter();
const current = ref('');
const next = ref('');
const repeat = ref('');
const error = ref('');
const loading = ref(false);

async function submit() {
  error.value = '';
  loading.value = true;
  try {
    const { data } = await http.post('/auth/change-password', { currentPassword: current.value, newPassword: next.value });
    auth.passwordChanged(data.token);
    router.push(auth.home);
  } catch (e) { error.value = e.message; } finally { loading.value = false; }
}
async function signOut() { await auth.logout(); router.push('/login'); }
</script>

<style scoped>
.wrap { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 20px; }
.box { width: 100%; max-width: 420px; padding: 32px; display: flex; flex-direction: column; gap: 14px; }
.box p { margin: 0; }
.rules { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 4px; color: var(--muted); }
.rules li::before { content: '○ '; }
.rules li.ok { color: var(--success); }
.rules li.ok::before { content: '✓ '; }
.error { color: var(--danger); background: #fdf1f1; padding: 9px 12px; border-radius: 8px; }
</style>
