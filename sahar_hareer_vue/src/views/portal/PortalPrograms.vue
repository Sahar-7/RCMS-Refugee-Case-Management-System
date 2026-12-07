<template>
  <div>
    <h1 class="title">{{ t('programs.title') }}</h1>
    <LoadingState v-if="loading" :text="t('common.loading')" />
    <ErrorState v-else-if="error" :message="error" :title="t('common.error')" :retry-text="t('common.retry')" @retry="load" />
    <template v-else-if="data">
      <EmptyState v-if="!data.length" icon="🎓" :title="t('programs.empty')" />
      <div class="list">
        <article v-for="e in data" :key="e._id" class="card prog">
          <header>
            <div class="grow">
              <h2>{{ e.program?.name }}</h2>
              <div class="small muted">{{ t('programs.enrolled', { date: i18n.date(e.enrolledAt) }) }}</div>
            </div>
            <span :class="['pill', e.status]">{{ t(`enrollment.${e.status}`) }}</span>
          </header>
          <p class="desc">{{ e.program?.description }}</p>
          <dl class="facts">
            <div><dt>{{ t('programs.schedule') }}</dt><dd>{{ e.program?.schedule || '—' }}</dd></div>
            <div><dt>{{ t('programs.where') }}</dt><dd>{{ e.program?.location || '—' }}</dd></div>
            <div><dt>{{ t('programs.coordinator') }}</dt><dd>{{ e.program?.coordinator?.name || '—' }}</dd></div>
            <div v-if="e.attendanceRate !== null && e.attendanceRate !== undefined"><dt>{{ t('programs.attendance') }}</dt><dd>{{ e.attendanceRate }}%</dd></div>
          </dl>
          <div class="prog-bar">
            <span class="small">{{ t('programs.progress') }}: <strong>{{ e.progress }}%</strong></span>
            <div class="progress-track"><div class="progress-fill" :style="{ width: e.progress + '%' }" /></div>
          </div>
          <div v-if="e.upcomingSessions.length && ['Active', 'Pending'].includes(e.status)" class="sessions">
            <h3>{{ t('programs.sessions') }}</h3>
            <ul><li v-for="s in e.upcomingSessions" :key="s._id">📅 {{ i18n.dateTime(s.date) }} – {{ s.title }}</li></ul>
          </div>
          <div v-if="e.tasks.length" class="sessions">
            <h3>{{ t('programs.tasks') }}</h3>
            <ul><li v-for="tk in e.tasks" :key="tk._id">{{ tk.status === 'Open' ? '⬜' : '✅' }} {{ tk.title }}</li></ul>
          </div>
        </article>
      </div>
    </template>
  </div>
</template>

<script setup>
import http from '../../api/http';
import { useI18n } from '../../i18n';
import { useAsync } from '../../utils/useAsync';
import LoadingState from '../../components/LoadingState.vue';
import ErrorState from '../../components/ErrorState.vue';
import EmptyState from '../../components/EmptyState.vue';

const i18n = useI18n();
const t = (...a) => i18n.t(...a);
const { data, loading, error, load } = useAsync(async () => (await http.get('/portal/my-programs')).data);
</script>

<style scoped>
.title { font-size: 26px; margin-bottom: 18px; }
.list { display: grid; grid-template-columns: repeat(auto-fill, minmax(420px, 1fr)); gap: 18px; }
.prog { padding: 22px; display: flex; flex-direction: column; gap: 12px; }
.prog header { display: flex; gap: 12px; align-items: flex-start; }
.grow { flex: 1; }
.prog h2 { font-size: 19px; }
.desc { margin: 0; color: #334155; }
.facts { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 0; }
.facts dt { font-size: 12.5px; color: var(--muted); }
.facts dd { margin: 0; font-weight: 500; }
.prog-bar { display: flex; flex-direction: column; gap: 6px; }
.sessions h3 { font-size: 14px; margin-bottom: 6px; }
.sessions ul { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 4px; }
.pill { padding: 5px 12px; border-radius: 99px; font-size: 13px; font-weight: 600; background: #eef2f7; white-space: nowrap; }
.pill.Active { background: #e3f6ec; color: #0f7a4b; }
.pill.Completed { background: #e6efff; color: #2457b5; }
.pill.Pending, .pill.Waitlisted { background: #fff3dc; color: #9a5b00; }
@media (max-width: 760px) { .list { grid-template-columns: 1fr; } }
</style>
