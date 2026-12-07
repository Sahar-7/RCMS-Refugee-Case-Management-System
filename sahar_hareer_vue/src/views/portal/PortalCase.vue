<template>
  <div>
    <h1 class="title">{{ t('case.title') }}</h1>
    <p class="intro">ℹ️ {{ t('case.intro') }}</p>
    <LoadingState v-if="loading" :text="t('common.loading')" />
    <ErrorState v-else-if="error" :message="error" :title="t('common.error')" :retry-text="t('common.retry')" @retry="load" />
    <template v-else-if="data">
      <EmptyState v-if="!openCases.length" icon="🗂️" :title="t('case.noCases')" />
      <article v-for="c in openCases" :key="c._id" class="card case">
        <header class="case-head">
          <span class="type-icon" aria-hidden="true">{{ TYPE_ICONS[c.type] }}</span>
          <div class="grow">
            <h2>{{ t(`caseType.${c.type}`) }}</h2>
            <div class="small muted">{{ t('case.started', { date: i18n.date(c.openedAt) }) }}<span v-if="c.followUpDate"> · {{ t('case.followUp', { date: i18n.date(c.followUpDate) }) }}</span></div>
          </div>
          <span class="stage-pill">{{ t(`stage.${c.stage}`) }}</span>
        </header>

        <div class="tracker" :aria-label="t('case.progress')">
          <div v-for="(s, i) in STAGES" :key="s" :class="['step', { done: stageIndex(c.stage) > i, current: stageIndex(c.stage) === i }]">
            <span class="dot">{{ stageIndex(c.stage) > i ? '✓' : i + 1 }}</span>
            <span class="lbl">{{ t(`stage.${s}`) }}</span>
          </div>
        </div>

        <div class="cols">
          <div>
            <h3>{{ t('case.todo') }}</h3>
            <ul class="todo">
              <li v-for="r in c.requirements" :key="r._id" :class="{ ok: r.status !== 'Open' }">
                <span aria-hidden="true">{{ r.status === 'Open' ? '⬜' : '✅' }}</span>
                <span>{{ r.title }}<span v-if="r.dueDate && r.status === 'Open'" class="small muted"> · {{ t('common.due', { date: i18n.date(r.dueDate) }) }}</span></span>
              </li>
              <li v-if="!c.requirements.length" class="muted">{{ t('case.nothingNeeded') }}</li>
            </ul>
          </div>
          <div>
            <h3>{{ t('case.updates') }}</h3>
            <ul class="updates">
              <li v-for="(u, i) in c.updates" :key="i">
                <div>{{ u.message }}</div>
                <div class="small muted">{{ u.byName }} · {{ i18n.date(u.at) }}</div>
              </li>
              <li v-if="!c.updates.length" class="muted">{{ t('home.noUpdates') }}</li>
            </ul>
          </div>
        </div>
      </article>

      <section v-if="data.referrals.length" class="card ref">
        <h2>{{ t('case.referrals') }}</h2>
        <ul class="refs">
          <li v-for="r in data.referrals" :key="r._id">
            <strong>{{ r.providerName }}</strong>
            <span class="small muted">{{ r.category }}<span v-if="r.providerContact"> · {{ r.providerContact }}</span></span>
          </li>
        </ul>
      </section>

      <details v-if="closedCases.length" class="closed">
        <summary>{{ t('case.closed') }} ({{ closedCases.length }})</summary>
        <ul>
          <li v-for="c in closedCases" :key="c._id">✅ {{ t(`caseType.${c.type}`) }} – {{ i18n.date(c.resolvedAt) }}</li>
        </ul>
      </details>
    </template>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import http from '../../api/http';
import { useI18n } from '../../i18n';
import { useAsync } from '../../utils/useAsync';
import LoadingState from '../../components/LoadingState.vue';
import ErrorState from '../../components/ErrorState.vue';
import EmptyState from '../../components/EmptyState.vue';
import { STAGES, TYPE_ICONS } from '../../utils/constants';

const i18n = useI18n();
const t = (...a) => i18n.t(...a);
const { data, loading, error, load } = useAsync(async () => (await http.get('/portal/my-case')).data);
const openCases = computed(() => (data.value?.cases || []).filter((c) => c.stage !== 'Resolved'));
const closedCases = computed(() => (data.value?.cases || []).filter((c) => c.stage === 'Resolved'));
const stageIndex = (s) => STAGES.indexOf(s);
</script>

<style scoped>
.title { font-size: 26px; margin-bottom: 6px; }
.intro { background: #eef6ff; border: 1px solid #cfe2f7; border-radius: 12px; padding: 12px 16px; color: #0d3f6b; margin: 0 0 18px; }
.case { padding: 22px; margin-bottom: 18px; }
.case-head { display: flex; align-items: center; gap: 14px; }
.type-icon { font-size: 30px; }
.grow { flex: 1; }
.case-head h2 { font-size: 20px; }
.stage-pill { background: #e6f6f3; color: #0b7a6b; padding: 6px 14px; border-radius: 99px; font-weight: 600; font-size: 14px; }
.tracker { display: grid; grid-template-columns: repeat(4, 1fr); margin: 22px 0; position: relative; }
.step { display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; position: relative; }
.step:not(:last-child)::after { content: ''; position: absolute; top: 15px; inset-inline-start: calc(50% + 18px); width: calc(100% - 36px); height: 3px; background: #dfe6ee; }
.step.done:not(:last-child)::after { background: #0e9f8c; }
.dot { width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: #eef2f7; color: #64748b; font-weight: 700; z-index: 1; }
.step.done .dot { background: #0e9f8c; color: #fff; }
.step.current .dot { background: #2d7dd2; color: #fff; box-shadow: 0 0 0 5px #dbeafe; }
.lbl { font-size: 13px; color: var(--muted); }
.step.current .lbl { color: var(--text); font-weight: 600; }
.cols { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
h3 { font-size: 15px; margin-bottom: 10px; }
.todo, .updates, .refs { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.todo li { display: flex; gap: 8px; }
.todo li.ok span:last-child { color: var(--muted); text-decoration: line-through; }
.updates li { border-inline-start: 3px solid #2d7dd2; padding-inline-start: 12px; }
.ref { padding: 20px; margin-bottom: 18px; }
.ref h2 { font-size: 18px; margin-bottom: 12px; }
.refs li { display: flex; flex-direction: column; }
.closed { background: #fff; border: 1px solid var(--border); border-radius: 12px; padding: 14px 18px; }
.closed summary { cursor: pointer; font-weight: 600; }
@media (max-width: 760px) {
  .cols { grid-template-columns: 1fr; }
  .lbl { font-size: 11.5px; }
}
</style>
