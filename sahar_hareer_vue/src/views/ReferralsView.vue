<template>
  <div class="page">
    <div class="page-header">
      <div><h1>Referrals</h1><p>Track clients referred to outside service providers and the outcome of each referral.</p></div>
      <button v-if="auth.canEdit" class="btn btn-primary" @click="edit(null)">+ New referral</button>
    </div>
    <div class="card filters-bar">
      <input v-model="search" class="input grow" placeholder="🔍 Search by provider…" @input="debounced" />
      <select v-model="category" class="input" @change="reload"><option value="">All categories</option><option v-for="c in REFERRAL_CATEGORIES" :key="c">{{ c }}</option></select>
      <select v-model="status" class="input" @change="reload"><option value="">All statuses</option><option v-for="s in REFERRAL_STATUSES" :key="s">{{ s }}</option></select>
      <label class="check"><input v-model="followUp" type="checkbox" @change="reload" /> Follow-up due</label>
    </div>
    <ErrorState v-if="error" :message="error" @retry="load" />
    <div v-else class="card">
      <LoadingState v-if="loading" />
      <template v-else>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Provider</th><th>Client</th><th>Category</th><th>Status</th><th class="hide-sm">Referred</th><th class="hide-sm">Follow-up</th><th /></tr></thead>
            <tbody>
              <tr v-for="r in items" :key="r._id">
                <td><strong>{{ r.providerName }}</strong><div class="small muted">{{ r.providerContact }}</div><div v-if="r.outcome" class="small">✔ {{ r.outcome }}</div></td>
                <td><router-link :to="`/clients/${r.client?._id}`">{{ r.client?.firstName }} {{ r.client?.lastName }}</router-link></td>
                <td>{{ r.category }}</td>
                <td><StatusBadge :value="r.status" /></td>
                <td class="hide-sm">{{ fmtDate(r.referralDate) }}<div class="small muted">{{ r.referredBy?.name }}</div></td>
                <td class="hide-sm" :class="{ late: r.followUpDate && new Date(r.followUpDate) < new Date() && !['Completed', 'Declined', 'Closed'].includes(r.status) }">{{ fmtDate(r.followUpDate) }}</td>
                <td class="right"><button v-if="auth.canEdit" class="btn btn-sm" @click="edit(r)">Update</button></td>
              </tr>
            </tbody>
          </table>
        </div>
        <EmptyState v-if="!items.length" icon="🤝" title="No referrals found" />
        <PaginationBar :page="page" :pages="pages" :total="total" :limit="20" @change="(p) => { page = p; load(); }" />
      </template>
    </div>
    <ReferralForm v-if="showForm" :referral="editing" @close="showForm = false" @saved="showForm = false; load()" />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import http from '../api/http';
import { useAuthStore } from '../stores/auth';
import StatusBadge from '../components/StatusBadge.vue';
import LoadingState from '../components/LoadingState.vue';
import ErrorState from '../components/ErrorState.vue';
import EmptyState from '../components/EmptyState.vue';
import PaginationBar from '../components/PaginationBar.vue';
import ReferralForm from '../components/ReferralForm.vue';
import { REFERRAL_CATEGORIES, REFERRAL_STATUSES } from '../utils/constants';
import { fmtDate } from '../utils/format';

const auth = useAuthStore();
const items = ref([]);
const total = ref(0);
const pages = ref(1);
const page = ref(1);
const search = ref('');
const category = ref('');
const status = ref('');
const followUp = ref(false);
const loading = ref(true);
const error = ref('');
const showForm = ref(false);
const editing = ref(null);

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const { data } = await http.get('/referrals', { params: { page: page.value, search: search.value || undefined, category: category.value || undefined, status: status.value || undefined, followUpDue: followUp.value || undefined } });
    items.value = data.items; total.value = data.total; pages.value = data.pages;
  } catch (e) { error.value = e.message; } finally { loading.value = false; }
}
function reload() { page.value = 1; load(); }
let timer;
function debounced() { clearTimeout(timer); timer = setTimeout(reload, 300); }
function edit(r) { editing.value = r; showForm.value = true; }
onMounted(load);
</script>

<style scoped>
.right { text-align: end; }
.late { color: var(--danger); font-weight: 600; }
</style>
