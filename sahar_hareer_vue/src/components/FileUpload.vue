<template>
  <div class="upload">
    <label :class="['drop', { has: file, disabled }]">
      <input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" :disabled="disabled" @change="pick" />
      <span class="ico" aria-hidden="true">📎</span>
      <span>{{ file ? file.name : label }}</span>
      <span class="small muted">{{ file ? `${Math.round(file.size / 1024)} KB` : hint }}</span>
    </label>
    <p v-if="err" class="err" role="alert">{{ err }}</p>
    <button class="btn btn-primary" :disabled="!file || busy || disabled" @click="go">{{ busy ? busyText : buttonText }}</button>
  </div>
</template>

<script setup>
import { ref } from 'vue';

// Validates type and size in the browser (the API checks again, including the real file content)
const props = defineProps({
  upload: { type: Function, required: true }, // async (file) => void
  label: { type: String, default: 'Choose a file' },
  hint: { type: String, default: 'PDF, JPG or PNG, up to 4 MB' },
  buttonText: { type: String, default: 'Upload' },
  busyText: { type: String, default: 'Uploading…' },
  disabled: { type: Boolean, default: false },
});
const file = ref(null);
const busy = ref(false);
const err = ref('');
const MAX = 4 * 1024 * 1024;
const TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

function pick(e) {
  err.value = '';
  const f = e.target.files[0];
  if (!f) return;
  if (!TYPES.includes(f.type)) { err.value = 'Only PDF, JPG or PNG files.'; file.value = null; return; }
  if (f.size > MAX) { err.value = 'This file is larger than 4 MB.'; file.value = null; return; }
  file.value = f;
}
async function go() {
  busy.value = true;
  err.value = '';
  try {
    await props.upload(file.value);
    file.value = null;
  } catch (e) {
    err.value = e.message;
  } finally {
    busy.value = false;
  }
}
</script>

<style scoped>
.upload { display: flex; gap: 10px; align-items: stretch; flex-wrap: wrap; }
.drop { flex: 1; min-width: 220px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; border: 2px dashed #b9c6d6; border-radius: 12px; padding: 14px; cursor: pointer; text-align: center; background: #fafcfe; }
.drop:hover { border-color: var(--primary); background: var(--primary-50); }
.drop.has { border-style: solid; border-color: #0e9f8c; background: #f0faf8; }
.drop.disabled { opacity: 0.55; cursor: not-allowed; }
.drop input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.drop:focus-within { outline: 3px solid #2d7dd2; outline-offset: 2px; }
.ico { font-size: 20px; }
.err { width: 100%; color: var(--danger); margin: 0; }
.btn { align-self: center; padding: 11px 18px; }
</style>
