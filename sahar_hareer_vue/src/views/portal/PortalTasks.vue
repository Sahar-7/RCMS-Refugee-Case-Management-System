<template>
  <div>
    <h1 class="title">{{ t('tasks.title') }}</h1>
    <p class="muted intro">{{ t('tasks.intro') }}</p>
    <LoadingState v-if="loading" :text="t('common.loading')" />
    <ErrorState v-else-if="error" :message="error" :title="t('common.error')" :retry-text="t('common.retry')" @retry="load" />
    <template v-else-if="data">
      <EmptyState v-if="!data.length" icon="🎉" :title="t('tasks.empty')" />
      <section v-for="group in groups" v-show="group.items.length" :key="group.key" class="group">
        <h2 class="section-title">{{ t(group.label) }} ({{ group.items.length }})</h2>
        <article v-for="task in group.items" :key="task._id" :class="['card', 'task', group.key]">
          <div class="check" aria-hidden="true">{{ group.key === 'done' ? '✅' : group.key === 'submitted' ? '⏳' : '⬜' }}</div>
          <div class="body">
            <h3>{{ task.title }}</h3>
            <p v-if="task.description">{{ task.description }}</p>
            <div class="meta small">
              <span v-if="task.dueDate" :class="{ late: task.status === 'Open' && new Date(task.dueDate) < new Date() }">
                📅 {{ task.status === 'Open' && new Date(task.dueDate) < new Date() ? t('common.overdue') + ' · ' : '' }}{{ t('common.due', { date: i18n.date(task.dueDate) }) }}
              </span>
              <span v-if="task.program">🎓 {{ task.program.name }}</span>
            </div>
            <p v-if="task.clientNote" class="note small">“{{ task.clientNote }}”</p>
          </div>
          <button v-if="task.status === 'Open'" class="btn btn-teal" @click="openDone(task)">✓ {{ t('tasks.markDone') }}</button>
        </article>
      </section>
      <p class="hint">📄 <router-link to="/portal/documents">{{ t('tasks.uploadHint') }}</router-link></p>
    </template>

    <ModalDialog v-if="active" :title="t('tasks.confirmTitle')" width="480px" @close="active = null">
      <p><strong>{{ active.title }}</strong></p>
      <label class="field">
        <span class="lbl">{{ t('tasks.note') }} ({{ t('common.optional') }})</span>
        <textarea v-model="note" class="input" rows="3" maxlength="1000" />
      </label>
      <template #footer>
        <button class="btn" @click="active = null">{{ t('common.cancel') }}</button>
        <button class="btn btn-teal" :disabled="saving" @click="complete">{{ saving ? t('common.saving') : t('tasks.markDone') }}</button>
      </template>
    </ModalDialog>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import http from '../../api/http';
import { useI18n } from '../../i18n';
import { useUiStore } from '../../stores/ui';
import { useAsync } from '../../utils/useAsync';
import LoadingState from '../../components/LoadingState.vue';
import ErrorState from '../../components/ErrorState.vue';
import EmptyState from '../../components/EmptyState.vue';
import ModalDialog from '../../components/ModalDialog.vue';

const i18n = useI18n();
const ui = useUiStore();
const t = (...a) => i18n.t(...a);
const { data, loading, error, load } = useAsync(async () => (await http.get('/portal/my-tasks')).data);
const groups = computed(() => [
  { key: 'todo', label: 'tasks.todo', items: (data.value || []).filter((x) => x.status === 'Open') },
  { key: 'submitted', label: 'tasks.submitted', items: (data.value || []).filter((x) => x.status === 'Submitted') },
  { key: 'done', label: 'tasks.done', items: (data.value || []).filter((x) => x.status === 'Completed') },
]);
const active = ref(null);
const note = ref('');
const saving = ref(false);
function openDone(task) { active.value = task; note.value = ''; }
async function complete() {
  saving.value = true;
  try {
    await http.patch(`/portal/my-tasks/${active.value._id}/complete`, { note: note.value });
    ui.notify(t('tasks.markedDone'));
    active.value = null;
    await load();
  } catch (e) { ui.notify(e.message, 'error'); } finally { saving.value = false; }
}
</script>

<style scoped>
.title { font-size: 26px; }
.intro { margin: 4px 0 18px; }
.task { display: flex; gap: 14px; align-items: center; padding: 18px; margin-bottom: 10px; }
.task.done { opacity: 0.75; }
.check { font-size: 24px; }
.body { flex: 1; min-width: 0; }
.body h3 { font-size: 17px; }
.body p { margin: 4px 0; color: #334155; }
.meta { display: flex; gap: 14px; flex-wrap: wrap; color: var(--muted); margin-top: 4px; }
.note { color: var(--muted); font-style: italic; }
.btn-teal { background: #0e9f8c; color: #fff; border-color: #0e9f8c; padding: 11px 16px; font-size: 15px; }
.btn-teal:hover { background: #0b8676; }
.hint { margin-top: 18px; }
.field { display: flex; flex-direction: column; gap: 6px; }
.lbl { font-weight: 600; font-size: 14px; }
@media (max-width: 600px) { .task { flex-wrap: wrap; } .task .btn { width: 100%; } }
</style>
