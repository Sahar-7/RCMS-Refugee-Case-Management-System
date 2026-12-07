// Lightweight translation system for the refugee portal.
// Add a new language by creating a file like en.js and registering it below.
import { defineStore } from 'pinia';
import en from './en';
import fa from './fa';
import ps from './ps';

export const LANGUAGES = {
  en: { messages: en, name: 'English', dir: 'ltr', locale: 'en-US' },
  fa: { messages: fa, name: 'دری', dir: 'rtl', locale: 'fa-AF' },
  ps: { messages: ps, name: 'پښتو', dir: 'rtl', locale: 'ps-AF' },
};

const lookup = (obj, path) => path.split('.').reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), obj);

export const useI18n = defineStore('i18n', {
  state: () => ({ lang: localStorage.getItem('rcms_lang') || 'en' }),
  getters: {
    dir: (s) => LANGUAGES[s.lang]?.dir || 'ltr',
    locale: (s) => LANGUAGES[s.lang]?.locale || 'en-US',
  },
  actions: {
    // t('home.welcome', { name: 'Ahmad' }) -> falls back to English if a key is missing
    t(key, params = {}) {
      let text = lookup(LANGUAGES[this.lang]?.messages, key) ?? lookup(en, key) ?? key;
      Object.entries(params).forEach(([k, v]) => { text = text.replace(`{${k}}`, v); });
      return text;
    },
    setLanguage(lang) {
      if (!LANGUAGES[lang]) return;
      this.lang = lang;
      try { localStorage.setItem('rcms_lang', lang); } catch (e) { /* ignore */ }
      this.apply();
    },
    apply() {
      document.documentElement.setAttribute('dir', this.dir);
      document.documentElement.setAttribute('lang', this.lang === 'fa' ? 'fa-AF' : this.lang);
    },
    date(d, opts = { dateStyle: 'medium' }) {
      if (!d) return '—';
      try { return new Intl.DateTimeFormat(this.locale, opts).format(new Date(d)); } catch (e) { return new Date(d).toLocaleDateString(); }
    },
    dateTime(d) {
      return this.date(d, { dateStyle: 'medium', timeStyle: 'short' });
    },
  },
});
