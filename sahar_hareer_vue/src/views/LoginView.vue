<template>
  <div class="login-page">
    <section class="hero">
      <div class="hero-inner">
        <div class="logo" aria-hidden="true">R</div>
        <h1>Refugee Case Management System</h1>
        <p>One secure platform for resettlement teams and the families they serve: cases, programs, documents, appointments and messages in one place.</p>
        <ul>
          <li>🗂️ Case board, programs, households and referrals</li>
          <li>🧑‍🤝‍🧑 Self-service portal for clients in English, Dari and Pashto</li>
          <li>📊 Live analytics and exportable reports</li>
          <li>🔐 Role-based access, two-step sign-in and a full audit trail</li>
        </ul>
      </div>
    </section>

    <section class="form-side">
      <div class="card login-card">
        <p v-if="route.query.expired" class="notice info small">Your session ended. Please sign in again.</p>

        <!-- Step 1: email + password -->
        <form v-if="step === 'password'" @submit.prevent="submit">
          <h2>Sign in</h2>
          <p class="muted">Staff and clients use the same sign-in page.</p>
          <div class="field">
            <label for="email">Email</label>
            <input id="email" v-model.trim="email" type="email" class="input" autocomplete="username" required />
          </div>
          <div class="field">
            <label for="pw">Password</label>
            <input id="pw" v-model="password" type="password" class="input" autocomplete="current-password" required />
          </div>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
          <button class="btn btn-primary full" :disabled="loading">{{ loading ? 'Signing in…' : 'Sign in' }}</button>
          <button type="button" class="link-btn small forgot" @click="step = 'forgot'; error = ''">Forgot your password?</button>

          <div class="demo">
            <div class="small muted">Demo accounts (password <code>Demo@2026</code>)</div>
            <div class="row">
              <button v-for="d in demos" :key="d.email" type="button" class="btn btn-sm" @click="fill(d.email)">{{ d.label }}</button>
            </div>
          </div>
        </form>

        <!-- Step 2: two-step verification -->
        <form v-else-if="step === 'mfa'" @submit.prevent="verify">
          <h2>Two-step verification</h2>
          <p class="muted">Enter the 6-digit code from your authenticator app, or one of your recovery codes.</p>
          <div class="field">
            <label for="code">Verification code</label>
            <input id="code" v-model.trim="code" class="input code" inputmode="numeric" autocomplete="one-time-code" maxlength="12" required />
          </div>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
          <button class="btn btn-primary full" :disabled="loading">{{ loading ? 'Verifying…' : 'Verify' }}</button>
          <button type="button" class="link-btn small forgot" @click="reset">← Back to sign in</button>
        </form>

        <!-- Forgot password -->
        <form v-else @submit.prevent="forgot">
          <h2>Reset your password</h2>
          <p class="muted">Enter your email. An administrator at your organization will be notified and will give you a temporary password.</p>
          <div class="field">
            <label for="femail">Email</label>
            <input id="femail" v-model.trim="email" type="email" class="input" required />
          </div>
          <p v-if="info" class="notice info small">{{ info }}</p>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
          <button class="btn btn-primary full" :disabled="loading">Request reset</button>
          <button type="button" class="link-btn small forgot" @click="reset">← Back to sign in</button>
        </form>

        <p class="small muted note">All records in this demonstration are fictional. Not for real client data without an independent privacy and security review.</p>
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import http from '../api/http';
import { useAuthStore } from '../stores/auth';
import { useI18n } from '../i18n';

const auth = useAuthStore();
const i18n = useI18n();
const router = useRouter();
const route = useRoute();
const step = ref('password');
const email = ref('');
const password = ref('');
const code = ref('');
const mfaToken = ref('');
const error = ref('');
const info = ref('');
const loading = ref(false);
const demos = [
  { label: 'Admin', email: 'admin@rcms.org' },
  { label: 'Caseworker', email: 'maryam@rcms.org' },
  { label: 'Viewer', email: 'viewer@rcms.org' },
  { label: 'Client portal', email: 'client@rcms.org' },
];

function fill(e) { email.value = e; password.value = 'Demo@2026'; }
function reset() { step.value = 'password'; error.value = ''; info.value = ''; code.value = ''; }

function goHome(data) {
  if (data.user.role === 'client' && data.user.preferredLanguage) i18n.setLanguage(data.user.preferredLanguage);
  if (data.mustChangePassword) return router.push('/change-password');
  const redirect = route.query.redirect;
  const isPortalPath = String(redirect || '').startsWith('/portal');
  if (redirect && isPortalPath === (data.user.role === 'client')) return router.push(redirect);
  return router.push(data.user.role === 'client' ? '/portal' : '/');
}

async function submit() {
  error.value = '';
  loading.value = true;
  try {
    const data = await auth.login(email.value, password.value);
    if (data.mfaRequired) { mfaToken.value = data.mfaToken; step.value = 'mfa'; return; }
    goHome(data);
  } catch (e) { error.value = e.message; } finally { loading.value = false; }
}
async function verify() {
  error.value = '';
  loading.value = true;
  try { goHome(await auth.verifyMfa(mfaToken.value, code.value)); } catch (e) { error.value = e.message; } finally { loading.value = false; }
}
async function forgot() {
  error.value = '';
  loading.value = true;
  try { info.value = (await http.post('/auth/forgot-password', { email: email.value })).data.message; } catch (e) { error.value = e.message; } finally { loading.value = false; }
}
</script>

<style scoped>
.login-page { display: grid; grid-template-columns: 1.1fr 1fr; min-height: 100vh; }
.hero { background: radial-gradient(circle at 20% 20%, #1f5fa0 0%, #0f2a47 60%); color: #fff; display: flex; align-items: center; padding: 60px; }
.hero-inner { max-width: 540px; }
.logo { width: 54px; height: 54px; border-radius: 14px; background: linear-gradient(135deg, #2d7dd2, #0e9f8c); display: flex; align-items: center; justify-content: center; font-size: 26px; font-weight: 800; margin-bottom: 26px; }
.hero h1 { font-size: 34px; letter-spacing: -0.02em; }
.hero p { color: #c4d3e6; font-size: 16px; margin: 16px 0 26px; }
.hero ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 12px; font-size: 15px; color: #e6eef8; }
.form-side { display: flex; align-items: center; justify-content: center; padding: 40px 20px; }
.login-card { width: 100%; max-width: 410px; padding: 32px; }
.login-card form { display: flex; flex-direction: column; gap: 16px; }
.login-card form > p { margin: -8px 0 0; }
.full { width: 100%; padding: 11px; }
.code { font-size: 22px; letter-spacing: 0.3em; text-align: center; }
.error { color: var(--danger); background: #fdf1f1; padding: 9px 12px; border-radius: 8px; margin: 0 !important; }
.forgot { align-self: center; }
.demo { border-top: 1px solid var(--border); padding-top: 14px; display: flex; flex-direction: column; gap: 8px; }
.note { margin: 16px 0 0; }
@media (max-width: 900px) {
  .login-page { grid-template-columns: 1fr; }
  .hero { padding: 32px 24px; }
  .hero h1 { font-size: 24px; }
  .hero ul { display: none; }
}
</style>
