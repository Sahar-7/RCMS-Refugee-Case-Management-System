<template>
  <div class="page">
    <div class="page-header">
      <div><h1>Households</h1><p>Families and the people who live together. Each person keeps their own private client record.</p></div>
      <button v-if="auth.canEdit" class="btn btn-primary" @click="showForm = true">+ New household</button>
    </div>
    <div class="card filters-bar">
      <input v-model="search" class="input grow" placeholder="🔍 Search households…" @input="debounced" />
    </div>
    <LoadingState v-if="loading" />
    <ErrorState v-else-if="error" :message="error" @retry="load" />
    <template v-else>
      <div class="grid hh-grid">
        <router-link v-for="h in items" :key="h._id" :to="`/households/${h._id}`" class="card hh">
          <div class="hh-top">
            <span class="ico" aria-hidden="true">🏠</span>
            <div class="grow"><h3>{{ h.name }}</h3><span class="small muted">{{ h.householdNumber }} · {{ h.address?.city || '—' }}</span></div>
            <StatusBadge :value="h.status" />
          </div>
          <div class="facts">
            <div><strong>{{ h.size }}</strong><span>people</span></div>
            <div><strong>{{ h.memberCount }}</strong><span>client records</span></div>
            <div><strong>{{ h.housingType }}</strong><span>housing</span></div>
          </div>
          <div class="small muted names">{{ h.memberNames.join(' · ') || 'No members linked yet' }}</div>
          <div class="small">👤 {{ h.assignedTo?.name || 'Unassigned' }}</div>
        </router-link>
      </div>
      <EmptyState v-if="!items.length" icon="🏠" title="No households found" />
      <PaginationBar v-if="total > limit" :page="page" :pages="pages" :total="total" :limit="limit" @change="(p) => { page = p; load(); }" />
    </template>

    <ModalDialog v-if="showForm" title="New household" width="560px" @close="showForm = false">
      <form id="hh-form" class="form-grid" @submit.prevent="create">
        <div class="field full"><label>Household name *</label><input v-model.trim="form.name" class="input" placeholder="e.g. Rahimi Household" required /></div>
        <div class="field"><label>Number of people *</label><input v-model.number="form.size" type="number" min="1" max="30" class="input" required /></div>
        <div class="field"><label>Housing</label><select v-model="form.housingType" class="input"><option>Temporary</option><option>Apartment</option><option>House</option><option>Shared</option><option>Other</option></select></div>
        <div class="field"><label>Street</label><input v-model.trim="form.address.street" class="input" /></div>
        <div class="field"><label>City</label><input v-model.trim="form.address.city" class="input" /></div>
        <div class="field"><label>Monthly rent ($)</label><input v-model.number="form.monthlyRent" type="number" min="0" class="input" /></div>
        <div class="field"><label>Arrival date</label><input v-model="form.arrivalDate" type="date" class="input" /></div>
      </form>
      <template #footer>
        <button class="btn" @click="showForm = false">Cancel</button>
        <button class="btn btn-primary" type="submit" form="hh-form">Create household</button>
      </template>
    </ModalDialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import http from '../api/http';
import { useAuthStore } from '../stores/auth';
import { useUiStore } from '../stores/ui';
import StatusBadge from '../components/StatusBadge.vue';
import LoadingState from '../components/LoadingState.vue';
import ErrorState from '../components/ErrorState.vue';
import EmptyState from '../components/EmptyState.vue';
import PaginationBar from '../components/PaginationBar.vue';
import ModalDialog from '../components/ModalDialog.vue';

const auth = useAuthStore();
const ui = useUiStore();
const router = useRouter();
const items = ref([]);
const total = ref(0);
const pages = ref(1);
const page = ref(1);
const limit = 12;
const search = ref('');
const loading = ref(true);
const error = ref('');
const showForm = ref(false);
const form = reactive({ name: '', size: 1, housingType: 'Apartment', address: { street: '', city: 'New Haven', state: 'CT' }, monthlyRent: null, arrivalDate: '' });

async function load() {
  loading.value = !items.value.length;
  error.value = '';
  try {
    const { data } = await http.get('/households', { params: { search: search.value || undefined, page: page.value, limit } });
    items.value = data.items; total.value = data.total; pages.value = data.pages;
  } catch (e) { error.value = e.message; } finally { loading.value = false; }
}
let timer;
function debounced() { clearTimeout(timer); timer = setTimeout(() => { page.value = 1; load(); }, 300); }
async function create() {
  try {
    const { data } = await http.post('/households', { ...form, arrivalDate: form.arrivalDate || undefined, monthlyRent: form.monthlyRent ?? undefined });
    ui.notify('Household created');
    router.push(`/households/${data._id}`);
  } catch (e) { ui.notify(e.message, 'error'); }
}
onMounted(load);
</script>

<style scoped>
.hh-grid { grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); }
.hh { padding: 18px; display: flex; flex-direction: column; gap: 12px; color: var(--text); transition: box-shadow 0.15s, transform 0.15s; }
.hh:hover { text-decoration: none; box-shadow: var(--shadow-lg); transform: translateY(-1px); }
.hh-top { display: flex; gap: 12px; align-items: center; }
.ico { font-size: 26px; }
.grow { flex: 1; min-width: 0; }
.facts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.facts div { background: #f6f8fb; border-radius: 8px; padding: 8px 10px; display: flex; flex-direction: column; }
.facts span { font-size: 11.5px; color: var(--muted); }
.names { min-height: 18px; }
</style>
