import { defineStore } from 'pinia';
import http from '../api/http';

// Toasts, confirm dialogs, shared lookups and live counters (notifications / unread messages)
export const useUiStore = defineStore('ui', {
  state: () => ({
    toasts: [],
    staff: [],
    confirmState: null,
    unreadNotifications: 0,
    unreadMessages: 0,
    pollTimer: null,
  }),
  actions: {
    notify(message, type = 'success') {
      const id = Date.now() + Math.random();
      this.toasts.push({ id, message, type });
      setTimeout(() => { this.toasts = this.toasts.filter((t) => t.id !== id); }, 4000);
    },
    // Promise-based confirmation dialog: await ui.confirm({ title, message, danger })
    confirm(opts) {
      return new Promise((resolve) => { this.confirmState = { confirmText: 'Confirm', ...opts, resolve }; });
    },
    answerConfirm(value) {
      this.confirmState?.resolve(value);
      this.confirmState = null;
    },
    async loadStaff(force = false) {
      if (this.staff.length && !force) return this.staff;
      const { data } = await http.get('/users');
      this.staff = data;
      return data;
    },
    async refreshCounters(isStaff) {
      try {
        const { data } = await http.get('/notifications', { params: { limit: 1 } });
        this.unreadNotifications = data.unread;
        if (isStaff) {
          const r = await http.get('/conversations/unread-count');
          this.unreadMessages = r.data.unread;
        }
      } catch (e) { /* ignore background errors */ }
    },
    // Netlify Functions cannot keep WebSocket connections open, so updates are fetched every 20 seconds
    startPolling(isStaff, canMessage) {
      this.stopPolling();
      this.refreshCounters(isStaff && canMessage);
      this.pollTimer = setInterval(() => {
        if (document.visibilityState === 'visible') this.refreshCounters(isStaff && canMessage);
      }, 20000);
    },
    stopPolling() {
      if (this.pollTimer) clearInterval(this.pollTimer);
      this.pollTimer = null;
      this.staff = [];
    },
  },
});
