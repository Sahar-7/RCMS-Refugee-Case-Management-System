<template>
  <div>
    <LoadingState v-if="loading" :text="t('common.loading')" />
    <ErrorState v-else-if="error" :message="error" :title="t('common.error')" :retry-text="t('common.retry')" @retry="load" />
    <template v-else-if="data">
      <section class="hero">
        <div>
          <h1>{{ t('home.welcome', { name: data.client.firstName }) }} 👋</h1>
          <p>{{ t('home.subtitle') }}</p>
        </div>
      </section>

      <div class="stats">
        <router-link to="/portal/tasks" class="stat"><span class="n">{{ data.counts.tasks }}</span><span>{{ t('home.tasks') }}</span></router-link>
        <router-link to="/portal/documents" class="stat"><span class="n">{{ data.counts.documents }}</span><span>{{ t('home.documents') }}</span></router-link>
        <router-link to="/portal/messages" class="stat"><span class="n">{{ data.counts.unreadMessages }}</span><span>{{ t('home.unread') }}</span></router-link>
        <router-link to="/portal/appointments" class="stat"><span class="n">{{ data.counts.appointments }}</span><span>{{ t('home.appointments') }}</span></router-link>
      </div>

      <div class="grid2">
        <section class="card next">
          <h2>{{ t('home.nextTitle') }}</h2>
          <ol v-if="data.nextSteps.length" class="steps">
            <li v-for="s in data.nextSteps" :key="s.kind + s.id">
              <router-link :to="stepLink(s)" class="step">
                <span class="step-icon" aria-hidden="true">{{ { document: '📄', task: '✅', appointment: '📅' }[s.kind] }}</span>
                <span class="grow">
                  <strong>{{ t(`home.step${s.kind[0].toUpperCase()}${s.kind.slice(1)}`, { title: s.title }) }}</strong>
                  <span v-if="s.dueDate" :class="['small', { late: s.overdue }]">
                    {{ s.overdue ? t('common.overdue') : s.kind === 'appointment' ? i18n.dateTime(s.dueDate) : t('common.due', { date: i18n.date(s.dueDate) }) }}
                  </span>
                  <span v-if="s.status" class="small muted">{{ t(`docStatus.${s.status}`) }}</span>
                </span>
                <span aria-hidden="true" class="chev">›</span>
              </router-link>
            </li>
          </ol>
          <p v-else class="done">✅ {{ t('home.nextEmpty') }}</p>
        </section>

        <section class="card cw">
          <h2>{{ t('home.caseworker') }}</h2>
          <template v-if="data.caseworker">
            <div class="cw-row">
              <span class="avatar big">{{ initials(data.caseworker.name) }}</span>
              <div>
                <strong>{{ data.caseworker.name }}</strong>
                <div class="small muted">{{ data.caseworker.title }}</div>
                <div class="small muted">🗣 {{ (data.caseworker.languages || []).join(', ') }}</div>
              </div>
            </div>
            <div class="cw-contact small">
              <div v-if="data.caseworker.phone">📞 <a :href="`tel:${data.caseworker.phone}`">{{ data.caseworker.phone }}</a></div>
              <div v-if="data.organization?.officeHours">🕘 {{ data.organization.officeHours }}</div>
            </div>
            <router-link to="/portal/messages" class="btn btn-teal full">💬 {{ t('home.message') }}</router-link>
          </template>
          <p v-else class="muted">{{ t('home.noCaseworker') }}</p>
        </section>
      </div>

      <div class="grid2">
        <section class="card">
          <h2>{{ t('home.upcoming') }}</h2>
          <ul class="simple">
            <li v-for="a in data.upcomingAppointments" :key="a._id">
              <div class="date-chip"><span>{{ i18n.date(a.startsAt, { month: 'short' }) }}</span><strong>{{ new Date(a.startsAt).getDate() }}</strong></div>
              <div>
                <strong>{{ a.title }}</strong>
                <div class="small muted">{{ i18n.dateTime(a.startsAt) }} · {{ a.mode === 'Virtual' ? '💻' : '📍' }} {{ a.location }}</div>
              </div>
            </li>
            <li v-if="!data.upcomingAppointments.length" class="muted">{{ t('home.noAppointments') }}</li>
          </ul>
        </section>
        <section class="card">
          <h2>{{ t('home.updates') }}</h2>
          <ul class="simple updates">
            <li v-for="(u, i) in data.recentUpdates" :key="i">
              <div>
                <div>{{ u.message }}</div>
                <div class="small muted">{{ u.byName }} · {{ t(`caseType.${u.caseType}`) }} · {{ i18n.date(u.at) }}</div>
              </div>
            </li>
            <li v-if="!data.recentUpdates.length" class="muted">{{ t('home.noUpdates') }}</li>
          </ul>
        </section>
      </div>

      <section v-if="data.organization?.emergencyInstructions" class="emergency" role="note">
        🚨 {{ data.organization.emergencyInstructions }}
      </section>
    </template>
  </div>
</template>

<script setup>
import http from '../../api/http';
import { useI18n } from '../../i18n';
import { useAsync } from '../../utils/useAsync';
import LoadingState from '../../components/LoadingState.vue';
import ErrorState from '../../components/ErrorState.vue';
import { initials } from '../../utils/format';

const i18n = useI18n();
const t = (...a) => i18n.t(...a);
const { data, loading, error, load } = useAsync(async () => (await http.get('/portal/dashboard')).data);
const stepLink = (s) => ({ document: '/portal/documents', task: '/portal/tasks', appointment: '/portal/appointments' }[s.kind]);
</script>

<style scoped>
.hero { background: linear-gradient(135deg, #0e9f8c, #2d7dd2); color: #fff; border-radius: 18px; padding: 26px 28px; margin-bottom: 18px; }
.hero h1 { font-size: 26px; }
.hero p { margin: 6px 0 0; opacity: 0.92; }
.stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 18px; }
.stat { background: #fff; border: 1px solid var(--border); border-radius: 14px; padding: 16px; display: flex; flex-direction: column; gap: 2px; color: var(--text); box-shadow: var(--shadow); }
.stat:hover { text-decoration: none; border-color: #9fd5cd; }
.stat .n { font-size: 28px; font-weight: 700; color: #0b7a6b; }
.grid2 { display: grid; grid-template-columns: 1.4fr 1fr; gap: 18px; margin-bottom: 18px; }
.card { padding: 20px; }
.card h2 { font-size: 18px; margin-bottom: 14px; }
.steps { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 8px; }
.step { display: flex; align-items: center; gap: 12px; padding: 14px; border-radius: 12px; background: #f6faf9; border: 1px solid #d6efe9; color: var(--text); }
.step:hover { text-decoration: none; background: #eaf7f4; }
.step-icon { font-size: 22px; }
.step .grow { display: flex; flex-direction: column; gap: 2px; flex: 1; }
.chev { font-size: 22px; color: var(--muted); }
[dir='rtl'] .chev { transform: scaleX(-1); }
.done { font-size: 16px; background: #eefaf3; padding: 14px; border-radius: 12px; margin: 0; }
.cw-row { display: flex; gap: 12px; align-items: center; }
.avatar.big { width: 52px; height: 52px; font-size: 18px; background: #0e9f8c; }
.cw-contact { margin: 14px 0; display: flex; flex-direction: column; gap: 6px; }
.btn-teal { background: #0e9f8c; color: #fff; border-color: #0e9f8c; font-size: 15px; padding: 11px; }
.btn-teal:hover { background: #0b8676; }
.full { width: 100%; }
.simple { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.simple li { display: flex; gap: 12px; align-items: center; }
.updates li { border-inline-start: 3px solid #0e9f8c; padding-inline-start: 12px; }
.date-chip { width: 48px; text-align: center; background: #e6f6f3; border-radius: 10px; padding: 4px 0; color: #0b7a6b; display: flex; flex-direction: column; line-height: 1.2; flex-shrink: 0; }
.date-chip span { font-size: 11px; font-weight: 600; }
.date-chip strong { font-size: 18px; }
.emergency { background: #fff4f4; border: 1px solid #f5c9c9; color: #7f1d1d; border-radius: 12px; padding: 14px 18px; }
@media (max-width: 760px) {
  .stats { grid-template-columns: repeat(2, 1fr); }
  .grid2 { grid-template-columns: 1fr; }
  .hero { padding: 20px; }
  .hero h1 { font-size: 22px; }
}
</style>
