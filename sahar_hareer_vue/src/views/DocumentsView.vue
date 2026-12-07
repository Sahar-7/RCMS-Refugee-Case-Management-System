<template>
  <div class="page">
    <div class="page-header">
      <div><h1>Documents</h1><p>Request, review and track client documents. Files are stored privately and only open for authorized staff.</p></div>
      <button class="btn btn-primary" @click="showRequest = true">+ Request document</button>
    </div>
    <div class="tabs" role="tablist">
      <button v-for="t in tabs" :key="t.key" role="tab" :aria-selected="tab === t.key" :class="['tab', { active: tab === t.key }]" @click="tab = t.key; reload()">{{ t.label }}</button>
    </div>
    <div class="card filters-bar">
      <input v-model="search" class="input grow" placeholder="🔍 Search by document name…" @input="debounced" />
    </div>
    <ErrorState v-if="error" :message="error" @retry="load" />
    <div v-else class="card">
      <LoadingState v-if="loading" />
      <template v-else>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Document</th><th>Client</th><th>Status</th><th class="hide-sm">Files</th><th class="hide-sm">Updated</th><th /></tr></thead>
            <tbody>
              <tr v-for="d in items" :key="d._id">
                <td><strong>{{ d.title }}</strong><div class="small muted">{{ d.documentType }}<span v-if="d.dueDate && d.status === 'Requested'"> · {{ dueLabel(d.dueDate) }}</span><span v-if="d.expirationDate" :class="{ late: new Date(d.expirationDate) < new Date() }"> · expires {{ fmtDate(d.expirationDate) }}</span></div></td>
                <td><router-link :to="`/clients/${d.client?._id}`">{{ d.client?.firstName }} {{ d.client?.lastName }}</router-link><div class="small muted">{{ d.client?.caseNumber }}</div></td>
                <td><StatusBadge :value="d.status" /></td>
                <td class="hide-sm">{{ d.versions.length }}</td>
                <td class="hide-sm">{{ fmtDate(d.updatedAt) }}</td>
                <td class="right"><button class="btn btn-sm" @click="open(d)">{{ ['Submitted', 'Under Review'].includes(d.status) ? 'Review' : 'Open' }}</button></td>
              </tr>
            </tbody>
          </table>
        </div>
        <EmptyState v-if="!items.length" icon="📄" title="No documents here" />
        <PaginationBar :page="page" :pages="pages" :total="total" :limit="20" @change="(p) => { page = p; load(); }" />
      </template>
    </div>

    <ModalDialog v-if="active" :title="active.title" width="620px" @close="active = null">
      <dl class="kv">
        <dt>Client</dt><dd>{{ active.client?.firstName }} {{ active.client?.lastName }} ({{ active.client?.caseNumber }})</dd>
        <dt>Type</dt><dd>{{ active.documentType }}</dd>
        <dt>Status</dt><dd><StatusBadge :value="active.status" /></dd>
        <dt v-if="active.instructions">Instructions</dt><dd v-if="active.instructions">{{ active.instructions }}</dd>
      </dl>
      <h4 class="section-title">Files</h4>
      <ul class="versions">
        <li v-for="(v, i) in active.versions" :key="i">
          📎 <span class="grow">Version {{ i + 1 }} · {{ v.filename }} · {{ Math.round(v.size / 1024) }} KB · {{ fmtDateTime(v.uploadedAt) }}</span>
          <button class="btn btn-sm" @click="get(active, i + 1)">Download</button>
        </li>
        <li v-if="!active.versions.length" class="muted">Nothing uploaded yet.</li>
      </ul>
      <template v-if="active.versions.length">
        <h4 class="section-title">Review</h4>
        <div class="form-grid">
          <div class="field"><label>Decision</label>
            <select v-model="review.status" class="input"><option>Under Review</option><option>Approved</option><option>Resubmission Required</option><option>Rejected</option><option>Expired</option></select></div>
          <div class="field"><label>Expiration date</label><input v-model="review.expirationDate" type="date" class="input" /></div>
          <div class="field full"><label>Note to the client {{ ['Rejected', 'Resubmission Required'].includes(review.status) ? '*' : '(optional)' }}</label>
            <textarea v-model="review.reviewNote" class="input" rows="3" maxlength="1000" placeholder="Explain clearly what needs to change." /></div>
        </div>
      </template>
      <template #footer>
        <button v-if="auth.isAdmin" class="btn btn-danger" @click="remove(active)">Delete</button>
        <div class="spacer" />
        <button class="btn" @click="active = null">Close</button>
        <button v-if="active.versions.length" class="btn btn-primary" :disabled="saving" @click="saveReview">{{ saving ? 'Saving…' : 'Save review' }}</button>
      </template>
    </ModalDialog>
    <DocumentRequestForm v-if="showRequest" @close="showRequest = false" @saved="showRequest = false; load()" />
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue';
import http, { download } from '../api/http';
import { useAuthStore } from '../stores/auth';
import { useUiStore } from '../stores/ui';
import StatusBadge from '../components/StatusBadge.vue';
import LoadingState from '../components/LoadingState.vue';
import ErrorState from '../components/ErrorState.vue';
import EmptyState from '../components/EmptyState.vue';
import PaginationBar from '../components/PaginationBar.vue';
import ModalDialog from '../components/ModalDialog.vue';
import DocumentRequestForm from '../components/DocumentRequestForm.vue';
import {
  fmtDate, fmtDateTime, dueLabel, toInputDate,
} from '../utils/format';

const auth = useAuthStore();
const ui = useUiStore();
const tabs = [
  { key: 'review', label: 'To review', params: { status: 'Submitted' } },
  { key: 'inreview', label: 'Under review', params: { status: 'Under Review' } },
  { key: 'requested', label: 'Requested', params: { status: 'Requested' } },
  { key: 'resub', label: 'Needs resubmission', params: { status: 'Resubmission Required' } },
  { key: 'expiring', label: 'Expiring soon', params: { expiring: true } },
  { key: 'all', label: 'All', params: {} },
];
const tab = ref('review');
const items = ref([]);
const total = ref(0);
const pages = ref(1);
const page = ref(1);
const search = ref('');
const loading = ref(true);
const error = ref('');
const active = ref(null);
const saving = ref(false);
const showRequest = ref(false);
const review = reactive({ status: 'Approved', reviewNote: '', expirationDate: '' });

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const { data } = await http.get('/documents', { params: { ...tabs.find((t) => t.key === tab.value).params, page: page.value, search: search.value || undefined } });
    items.value = data.items; total.value = data.total; pages.value = data.pages;
  } catch (e) { error.value = e.message; } finally { loading.value = false; }
}
function reload() { page.value = 1; load(); }
let timer;
function debounced() { clearTimeout(timer); timer = setTimeout(reload, 300); }
async function open(d) {
  active.value = (await http.get(`/documents/${d._id}`)).data;
  Object.assign(review, { status: active.value.status === 'Submitted' ? 'Under Review' : active.value.status, reviewNote: active.value.reviewNote || '', expirationDate: toInputDate(active.value.expirationDate) });
  if (!['Under Review', 'Approved', 'Resubmission Required', 'Rejected', 'Expired'].includes(review.status)) review.status = 'Approved';
}
async function get(d, version) {
  try { await download(`/documents/${d._id}/download`, { version }, d.title); } catch (e) { ui.notify(e.message, 'error'); }
}
async function saveReview() {
  saving.value = true;
  try {
    await http.patch(`/documents/${active.value._id}/review`, { ...review, expirationDate: review.expirationDate || undefined });
    ui.notify('Review saved – the client was notified');
    active.value = null;
    load();
  } catch (e) { ui.notify(e.message, 'error'); } finally { saving.value = false; }
}
async function remove(d) {
  if (!(await ui.confirm({ title: 'Delete document?', message: `"${d.title}" and all uploaded files will be permanently deleted.`, confirmText: 'Delete', danger: true }))) return;
  try { await http.delete(`/documents/${d._id}`); active.value = null; ui.notify('Document deleted'); load(); } catch (e) { ui.notify(e.message, 'error'); }
}
onMounted(load);
</script>

<style scoped>
.right { text-align: end; }
.late { color: var(--danger); font-weight: 600; }
.versions { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.versions li { display: flex; gap: 10px; align-items: center; background: #f6f8fb; border-radius: 8px; padding: 8px 12px; }
.grow { flex: 1; min-width: 0; font-size: 13px; }
</style>
