import { defineStore } from 'pinia';
import http from '../api/http';

const save = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) { /* storage unavailable */ } };
const load = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: localStorage.getItem('rcms_token') || null,
    user: load('rcms_user'),
    organization: load('rcms_org'),
    mustChangePassword: load('rcms_mcp') || false,
  }),
  getters: {
    isLoggedIn: (s) => !!s.token,
    role: (s) => s.user?.role,
    isClient: (s) => s.user?.role === 'client',
    isStaff: (s) => ['admin', 'caseworker', 'viewer'].includes(s.user?.role),
    canEdit: (s) => ['admin', 'caseworker'].includes(s.user?.role),
    isAdmin: (s) => s.user?.role === 'admin',
    home: (s) => (s.user?.role === 'client' ? '/portal' : '/'),
    can: (s) => (perm) => s.user?.role === 'admin' || (s.user?.permissions || []).includes(perm),
  },
  actions: {
    applySession(data) {
      this.token = data.token;
      this.user = data.user;
      this.organization = data.organization;
      this.mustChangePassword = !!data.mustChangePassword;
      save('rcms_token', data.token);
      save('rcms_user', data.user);
      save('rcms_org', data.organization);
      save('rcms_mcp', this.mustChangePassword);
    },
    // Returns { mfaRequired, mfaToken } when a second step is needed
    async login(email, password) {
      const { data } = await http.post('/auth/login', { email, password });
      if (data.mfaRequired) return data;
      this.applySession(data);
      return data;
    },
    async verifyMfa(mfaToken, code) {
      const { data } = await http.post('/auth/mfa/verify', { mfaToken, code });
      this.applySession(data);
      return data;
    },
    async refreshMe() {
      const { data } = await http.get('/auth/me');
      this.user = data.user;
      this.organization = data.organization;
      save('rcms_user', data.user);
      save('rcms_org', data.organization);
    },
    passwordChanged(token) {
      this.token = token;
      this.mustChangePassword = false;
      save('rcms_token', token);
      save('rcms_mcp', false);
    },
    async logout() {
      try { if (this.token) await http.post('/auth/logout'); } catch (e) { /* session may already be gone */ }
      this.clear();
    },
    clear() {
      this.token = null;
      this.user = null;
      this.organization = null;
      ['rcms_token', 'rcms_user', 'rcms_org', 'rcms_mcp'].forEach((k) => save(k, null));
    },
  },
});
