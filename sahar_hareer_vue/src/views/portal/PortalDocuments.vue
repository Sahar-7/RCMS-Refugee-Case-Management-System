<template>
  <div>
    <h1 class="title">{{ t('documents.title') }}</h1>
    <p class="intro">🔒 {{ t('documents.intro') }}</p>
    <LoadingState v-if="loading" :text="t('common.loading')" />
    <ErrorState v-else-if="error" :message="error" :title="t('common.error')" :retry-text="t('common.retry')" @retry="load" />
    <template v-else-if="data">
      <h2 class="section-title">{{ t('documents.needed') }} ({{ needed.length }})</h2>
      <p v-if="!needed.length" class="card ok">✅ {{ t('documents.noneNeeded') }}</p>
      <article v-for="d in needed" :key="d._id" class="card doc need">
        <div class="doc-head">
          <span class="ico" aria-hidden="true">📄</span>
          <div class="grow">
            <h3>{{ d.title }}</h3>
            <div class="small muted"><span v-if="d.dueDate">{{ t('common.due', { date: i18n.date(d.dueDate) }) }}</span></div>
          </div>
          <span :class="['pill', pillClass(d.status)]">{{ t(`docStatus.${d.status}`) }}</span>
        </div>
        <p v-if="d.instructions" class="instr">{{ d.instructions }}</p>
        <div v-if="d.reviewNote && ['Rejected', 'Resubmission Required'].includes(d.status)" class="review">
          <strong>{{ t('documents.note') }}:</strong> {{ d.reviewNote }}
        </div>
        <FileUpload
          :label="t('documents.choose')"
          :hint="t('documents.hint')"
          :button-text="t('common.upload')"
          :busy-text="t('common.uploading')"
          :upload="(file) => upload(d, file)"
        />
      </article>

      <h2 class="section-title">{{ t('documents.all') }}</h2>
      <div class="card">
        <ul class="all">
          <li v-for="d in others" :key="d._id">
            <span class="ico" aria-hidden="true">📄</span>
            <div class="grow">
              <strong>{{ d.title }}</strong>
              <div class="small muted">{{ t('documents.versions', { n: d.versions.length }) }}<span v-if="d.reviewedAt"> · {{ i18n.date(d.reviewedAt) }}</span></div>
              <div v-if="d.reviewNote" class="small">💬 {{ d.reviewNote }}</div>
            </div>
            <span :class="['pill', pillClass(d.status)]">{{ t(`docStatus.${d.status}`) }}</span>
            <button v-if="d.versions.length" class="btn btn-sm" @click="get(d)">{{ t('common.download') }}</button>
          </li>
          <li v-if="!others.length" class="muted">{{ t('documents.empty') }}</li>
        </ul>
      </div>

      <h2 class="section-title">{{ t('documents.shareNew') }}</h2>
      <div class="card share">
        <label class="field"><span>{{ t('documents.docTitle') }}</span><input v-model="newTitle" class="input" maxlength="160" /></label>
        <FileUpload
          :label="t('documents.choose')"
          :hint="t('documents.hint')"
          :button-text="t('common.upload')"
          :busy-text="t('common.uploading')"
          :disabled="!newTitle.trim()"
          :upload="shareNew"
        />
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import http, { download } from '../../api/http';
import { useI18n } from '../../i18n';
import { useUiStore } from '../../stores/ui';
import { useAsync } from '../../utils/useAsync';
import LoadingState from '../../components/LoadingState.vue';
import ErrorState from '../../components/ErrorState.vue';
import FileUpload from '../../components/FileUpload.vue';

const i18n = useI18n();
const ui = useUiStore();
const t = (...a) => i18n.t(...a);
const { data, loading, error, load } = useAsync(async () => (await http.get('/portal/my-documents')).data);
const NEED = ['Requested', 'Rejected', 'Resubmission Required'];
const needed = computed(() => (data.value || []).filter((d) => NEED.includes(d.status)));
const others = computed(() => (data.value || []).filter((d) => !NEED.includes(d.status)));
const newTitle = ref('');
const pillClass = (s) => ({ Approved: 'ok', Submitted: 'info', 'Under Review': 'info', Requested: 'warn', 'Resubmission Required': 'bad', Rejected: 'bad', Expired: 'bad' }[s]);

async function upload(d, file) {
  const fd = new FormData();
  fd.append('file', file);
  await http.post(`/portal/my-documents/${d._id}/upload`, fd);
  ui.notify(t('documents.uploaded'));
  await load();
}
async function shareNew(file) {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('title', newTitle.value.trim());
  await http.post('/portal/my-documents', fd);
  ui.notify(t('documents.uploaded'));
  newTitle.value = '';
  await load();
}
async function get(d) {
  try { await download(`/portal/my-documents/${d._id}/download`, {}, d.title); } catch (e) { ui.notify(e.message, 'error'); }
}
</script>

<style scoped>
.title { font-size: 26px; }
.intro { background: #eefaf3; border: 1px solid #c6ead6; border-radius: 12px; padding: 12px 16px; margin: 8px 0 4px; }
.ok { padding: 16px; }
.doc { padding: 18px; margin-bottom: 12px; display: flex; flex-direction: column; gap: 10px; }
.need { border-inline-start: 4px solid #e08a00; }
.doc-head { display: flex; gap: 12px; align-items: center; }
.ico { font-size: 24px; }
.grow { flex: 1; min-width: 0; }
h3 { font-size: 17px; }
.instr { margin: 0; color: #334155; }
.review { background: #fff4f4; border: 1px solid #f5c9c9; border-radius: 10px; padding: 10px 14px; color: #7f1d1d; }
.all { list-style: none; margin: 0; padding: 0; }
.all li { display: flex; gap: 12px; align-items: center; padding: 14px 18px; border-bottom: 1px solid #eef2f6; flex-wrap: wrap; }
.all li:last-child { border-bottom: none; }
.pill { padding: 4px 11px; border-radius: 99px; font-size: 12.5px; font-weight: 600; background: #eef2f7; white-space: nowrap; }
.pill.ok { background: #e3f6ec; color: #0f7a4b; }
.pill.info { background: #e6efff; color: #2457b5; }
.pill.warn { background: #fff3dc; color: #9a5b00; }
.pill.bad { background: #fde8e8; color: #b42323; }
.share { padding: 18px; display: flex; flex-direction: column; gap: 12px; }
.field { display: flex; flex-direction: column; gap: 6px; font-weight: 600; font-size: 14px; }
</style>
