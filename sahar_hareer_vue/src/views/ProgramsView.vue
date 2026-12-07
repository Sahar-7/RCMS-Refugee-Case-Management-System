<template>
  <div class="page">
    <div class="page-header">
      <div><h1>Programs & services</h1><p>{{ programs.length }} programs · enrollment, capacity and completion at a glance.</p></div>
      <button v-if="auth.can('programs.manage')" class="btn btn-primary" @click="showForm = true">+ New program</button>
    </div>
    <div class="card filters-bar">
      <input v-model="search" class="input grow" placeholder="🔍 Search programs…" />
      <select v-model="category" class="input"><option value="">All categories</option><option v-for="c in PROGRAM_CATEGORIES" :key="c">{{ c }}</option></select>
      <select v-model="status" class="input"><option value="">All statuses</option><option v-for="s in PROGRAM_STATUSES" :key="s">{{ s }}</option></select>
    </div>
    <LoadingState v-if="loading" />
    <ErrorState v-else-if="error" :message="error" @retry="load" />
    <template v-else>
      <div class="grid prog-grid">
        <router-link v-for="p in shown" :key="p._id" :to="`/programs/${p._id}`" class="card prog">
          <div class="head">
            <span class="ico" aria-hidden="true">{{ PROGRAM_ICONS[p.category] }}</span>
            <div class="grow"><h3>{{ p.name }}</h3><span class="small muted">{{ p.programCode }} · {{ p.category }} · {{ p.deliveryMethod }}</span></div>
            <StatusBadge :value="p.status" />
          </div>
          <p class="desc small">{{ p.description }}</p>
          <div>
            <div class="cap small"><span><strong>{{ p.enrolled }}</strong> / {{ p.capacity }} enrolled</span><span class="muted">{{ p.seatsLeft }} seats left</span></div>
            <div class="progress-track"><div :class="['progress-fill', { full: p.seatsLeft === 0 }]" :style="{ width: Math.min(100, (p.enrolled / p.capacity) * 100) + '%' }" /></div>
          </div>
          <div class="foot small muted">
            <span>👤 {{ p.coordinator?.name || 'No coordinator' }}</span>
            <span>✅ {{ p.completed }} completed</span>
            <span v-if="p.enrollmentCounts?.Waitlisted" class="wait">⏳ {{ p.enrollmentCounts.Waitlisted }} waitlisted</span>
          </div>
        </router-link>
      </div>
      <EmptyState v-if="!shown.length" icon="🎓" title="No programs match your filters" />
    </template>
    <ProgramForm v-if="showForm" @close="showForm = false" @saved="showForm = false; load()" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import http from '../api/http';
import { useAuthStore } from '../stores/auth';
import StatusBadge from '../components/StatusBadge.vue';
import LoadingState from '../components/LoadingState.vue';
import ErrorState from '../components/ErrorState.vue';
import EmptyState from '../components/EmptyState.vue';
import ProgramForm from '../components/ProgramForm.vue';
import { PROGRAM_CATEGORIES, PROGRAM_STATUSES, PROGRAM_ICONS } from '../utils/constants';

const auth = useAuthStore();
const programs = ref([]);
const loading = ref(true);
const error = ref('');
const search = ref('');
const category = ref('');
const status = ref('');
const showForm = ref(false);
const shown = computed(() => programs.value
  .filter((p) => !search.value || p.name.toLowerCase().includes(search.value.toLowerCase()))
  .filter((p) => !category.value || p.category === category.value)
  .filter((p) => !status.value || p.status === status.value));

async function load() {
  loading.value = !programs.value.length;
  error.value = '';
  try { programs.value = (await http.get('/programs')).data; } catch (e) { error.value = e.message; } finally { loading.value = false; }
}
onMounted(load);
</script>

<style scoped>
.prog-grid { grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); }
.prog { padding: 18px; display: flex; flex-direction: column; gap: 12px; color: var(--text); transition: box-shadow 0.15s, transform 0.15s; }
.prog:hover { text-decoration: none; box-shadow: var(--shadow-lg); transform: translateY(-1px); }
.head { display: flex; gap: 12px; align-items: flex-start; }
.ico { font-size: 26px; }
.grow { flex: 1; min-width: 0; }
.desc { margin: 0; color: #475569; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.cap { display: flex; justify-content: space-between; margin-bottom: 6px; }
.progress-fill.full { background: var(--warning); }
.foot { display: flex; gap: 14px; flex-wrap: wrap; }
.wait { color: #9a5b00; }
</style>
