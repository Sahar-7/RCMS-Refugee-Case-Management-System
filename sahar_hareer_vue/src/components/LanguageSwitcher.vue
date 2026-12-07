<template>
  <div class="lang" role="group" aria-label="Language">
    <button
      v-for="(l, code) in LANGUAGES"
      :key="code"
      :class="{ active: i18n.lang === code }"
      :aria-pressed="i18n.lang === code"
      :lang="code === 'fa' ? 'fa-AF' : code"
      @click="change(code)"
    >{{ l.name }}</button>
  </div>
</template>

<script setup>
import http from '../api/http';
import { useI18n, LANGUAGES } from '../i18n';

const props = defineProps({ persist: { type: Boolean, default: true } });
const i18n = useI18n();

async function change(code) {
  i18n.setLanguage(code);
  if (props.persist) await http.put('/auth/preferences', { preferredLanguage: code }).catch(() => {});
}
</script>

<style scoped>
.lang { display: inline-flex; background: #eef2f7; border-radius: 99px; padding: 3px; }
button { border: none; background: transparent; padding: 6px 12px; border-radius: 99px; font: inherit; font-size: 14px; cursor: pointer; color: #475569; }
button.active { background: #fff; color: var(--primary); font-weight: 600; box-shadow: var(--shadow); }
</style>
