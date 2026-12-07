<template>
  <div class="page">
    <div class="page-header">
      <div>
        <h1>Clients</h1>
        <p>{{ total }} {{ auth.isAdmin || auth.role === 'viewer' ? 'client records in your organization' : 'clients in your caseload' }}</p>
      </div>
      <div class="row">
        <button v-if="auth.canEdit" class="btn" :disabled="exporting" @click="exportCsv">⬇ Export CSV</button>
        <button v-if="auth.canEdit" class="btn btn-primary" @click="openForm()">+ Add client</button>
      </div>
    </div>

    <div class="card filters">
      <input v-model="filters.search" class="input search" placeholder="🔍 Search by name, case number or country…" @input="debouncedLoad" />
      <select v-model="filters.status" class="input" @change="reload">
        <option value="">Current clients</option>
        <option v-for="s in CLIENT_STATUSES" :key="s">{{ s }}</option>
        <option value="all">All, including archived</option>
      </select>
      <select v-model="filters.category" class="input" @change="reload">
        <option value="">All categories</option>
        <option v-for="c in CATEGORIES" :key="c">{{ c }}</option>
      </select>
      <select v-model="filters.language" class="input" @change="reload">
        <option value="">All languages</option>
        <option v-for="l in LANGUAGES" :key="l">{{ l }}</option>
      </select>
      <label class="check"><input v-model="mine" type="checkbox" @change="reload" /> My clients</label>
    </div>

    <ErrorState v-if="error" :message="error" @retry="load" />
    <div v-else class="card">
      <LoadingState v-if="loading" />
      <template v-else>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th class="sortable" @click="sortBy('lastName')">Client {{ arrow('lastName') }}</th>
                <th class="sortable" @click="sortBy('caseNumber')">Case # {{ arrow('caseNumber') }}</th>
                <th class="hide-sm">Origin / Language</th>
                <th class="sortable hide-sm" @click="sortBy('householdSize')">Household {{ arrow('householdSize') }}</th>
                <th class="sortable" @click="sortBy('arrivalDate')">Arrived {{ arrow('arrivalDate') }}</th>
                <th>Status</th>
                <th class="hide-sm">Caseworker</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="c in clients" :key="c._id" class="clickable" @click="$router.push(`/clients/${c._id}`)">
                <td>
                  <div class="row nowrap">
                    <span class="avatar" :style="{ background: color(c.lastName) }">{{ initials(c.fullName) }}</span>
                    <div>
                      <strong>{{ c.fullName }}</strong>
                      <div class="small muted">{{ c.immigrationCategory }} · age {{ age(c.dateOfBirth) }}</div>
                    </div>
                  </div>
                </td>
                <td><code>{{ c.caseNumber }}</code></td>
                <td class="hide-sm">{{ c.countryOfOrigin }}<div class="small muted">{{ c.primaryLanguage }}<span v-if="c.needsInterpreter"> · 🗣 interpreter</span></div></td>
                <td class="hide-sm">{{ c.household?.name || '—' }}<div class="small muted">{{ c.householdSize }} {{ c.householdSize === 1 ? 'person' : 'people' }}</div></td>
                <td>{{ fmtDate(c.arrivalDate) }}<div class="small muted">{{ c.daysSinceArrival }} days ago</div></td>
                <td><StatusBadge :value="c.status" /></td>
                <td class="hide-sm">{{ c.assignedTo?.name || '—' }}</td>
              </tr>
            </tbody>
          </table>
          <p v-if="!clients.length" class="empty">No clients match your filters.</p>
        </div>
        <PaginationBar :page="page" :pages="pages" :total="total" :limit="limit" @change="(p) => { page = p; load(); }" />
      </template>
    </div>

    <ClientForm v-if="showForm" @close="showForm = false" @saved="onSaved" />
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import http, { download } from '../api/http';
import { useAuthStore } from '../stores/auth';
import { useUiStore } from '../stores/ui';
import StatusBadge from '../components/StatusBadge.vue';
import LoadingState from '../components/LoadingState.vue';
import ErrorState from '../components/ErrorState.vue';
import PaginationBar from '../components/PaginationBar.vue';
import ClientForm from '../components/ClientForm.vue';
import { CLIENT_STATUSES, CATEGORIES, LANGUAGES } from '../utils/constants';
import { fmtDate, age, initials } from '../utils/format';

const auth = useAuthStore();
const ui = useUiStore();
const router = useRouter();
const clients = ref([]);
const total = ref(0);
const pages = ref(1);
const page = ref(1);
const limit = 10;
const sort = ref('-arrivalDate');
const loading = ref(true);
const error = ref('');
const exporting = ref(false);
const showForm = ref(false);
const mine = ref(false);
const filters = reactive({ search: '', status: '', category: '', language: '' });

const params = () => ({ ...filters, assignedTo: mine.value ? 'me' : undefined });

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const { data } = await http.get('/clients', { params: { ...params(), page: page.value, limit, sort: sort.value } });
    clients.value = data.items;
    total.value = data.total;
    pages.value = data.pages;
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}
function reload() { page.value = 1; load(); }

let timer;
function debouncedLoad() { clearTimeout(timer); timer = setTimeout(reload, 350); }

function sortBy(field) {
  sort.value = sort.value === field ? `-${field}` : field;
  load();
}
const arrow = (f) => (sort.value === f ? '▲' : sort.value === `-${f}` ? '▼' : '');

const COLORS = ['#2d7dd2', '#0e9f8c', '#7c4ddc', '#e08a00', '#c2459b', '#12935b'];
const color = (s = '') => COLORS[s.charCodeAt(0) % COLORS.length];

async function exportCsv() {
  exporting.value = true;
  try {
    await download('/clients/export', params(), `rcms-clients-${new Date().toISOString().slice(0, 10)}.csv`);
    ui.notify('CSV exported');
  } catch (e) {
    ui.notify(e.message, 'error');
  } finally {
    exporting.value = false;
  }
}

function openForm() { showForm.value = true; }
function onSaved(c) { showForm.value = false; router.push(`/clients/${c._id}`); }

onMounted(load);
</script>

<style scoped>
.filters { display: grid; grid-template-columns: 2fr repeat(3, 1fr) auto; gap: 10px; padding: 14px; margin-bottom: 16px; align-items: center; }
.nowrap { flex-wrap: nowrap; }
code { font-size: 12.5px; background: #f1f5f9; padding: 2px 6px; border-radius: 5px; }
@media (max-width: 900px) { .filters { grid-template-columns: 1fr 1fr; } .search { grid-column: 1 / -1; } }
</style>
