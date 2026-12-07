<template>
  <div class="page">
    <router-link to="/cases" class="small">← Back to case board</router-link>
    <LoadingState v-if="loading" />
    <ErrorState v-else-if="error" :message="error" @retry="load" />

    <template v-else-if="item">
      <div class="page-header top">
        <div>
          <div class="row gap6">
            <span class="type">{{ TYPE_ICONS[item.type] }} {{ item.type }}</span>
            <StatusBadge :value="item.priority" /><StatusBadge :value="item.stage" />
            <span v-if="item.escalation?.isEscalated" class="badge b-red">🚩 Escalated</span>
          </div>
          <h1>{{ item.title }}</h1>
          <p>
            Client: <router-link :to="`/clients/${item.client._id}`">{{ item.client.firstName }} {{ item.client.lastName }}</router-link>
            <code class="id">{{ item.client.caseNumber }}</code> · Caseworker: {{ item.assignedTo?.name || '—' }}
          </p>
        </div>
        <div v-if="auth.canEdit" class="row">
          <label class="sr-only" for="stage">Stage</label>
          <select id="stage" :value="item.stage" class="input auto" @change="changeStage($event.target.value)">
            <option v-for="s in STAGES" :key="s">{{ s }}</option>
          </select>
          <button class="btn" @click="showEdit = true">✏️ Edit / reassign</button>
          <button class="btn" @click="toggleEscalation">{{ item.escalation?.isEscalated ? 'Remove escalation' : '🚩 Escalate' }}</button>
          <button v-if="auth.isAdmin" class="btn btn-danger" @click="remove">Delete</button>
        </div>
      </div>
      <div v-if="item.escalation?.isEscalated" class="notice danger small esc">🚩 Escalated {{ fmtDate(item.escalation.at) }}: {{ item.escalation.reason || 'No reason given' }}</div>

      <div class="layout">
        <div class="col">
          <!-- AI assistant -->
          <div v-if="auth.canEdit" class="card ai">
            <div class="card-header">
              <h3>🤖 AI assistant</h3>
              <div class="row">
                <button class="btn btn-sm btn-accent" :disabled="ai.busy" @click="summarize">{{ ai.busy === 'summary' ? 'Summarizing…' : item.aiSummary?.text ? 'Refresh summary' : 'Summarize case' }}</button>
                <button class="btn btn-sm" :disabled="ai.busy" @click="draft">{{ ai.busy === 'draft' ? 'Drafting…' : 'Draft client message' }}</button>
              </div>
            </div>
            <div class="card-body">
              <LoadingState v-if="ai.busy" text="Reading checklist and notes…" />
              <template v-else>
                <div v-if="item.aiSummary?.text" class="summary">{{ item.aiSummary.text }}</div>
                <p v-else class="muted">Get a quick summary of progress and suggested follow-up actions, or draft a routine message to the client.</p>
                <p v-if="item.aiSummary?.text" class="small muted">Generated {{ timeAgo(item.aiSummary.generatedAt) }} · {{ item.aiSummary.source }}</p>
                <p class="small muted disclaimer">AI output is a draft for staff review. It never makes eligibility, legal or medical decisions. Names and contact details are not sent to the AI service, and the client must have given AI consent.</p>
              </template>
            </div>
          </div>

          <div class="tabs" role="tablist">
            <button v-for="t in tabs" :key="t.key" role="tab" :aria-selected="tab === t.key" :class="['tab', { active: tab === t.key }]" @click="tab = t.key">{{ t.label }}<span v-if="t.count !== undefined" class="count">{{ t.count }}</span></button>
          </div>

          <template v-if="tab === 'overview'">
            <div class="card">
              <div class="card-body">
                <p class="desc">{{ item.description || 'No description.' }}</p>
                <div class="grid grid-4 dates">
                  <div><span class="small muted">Opened</span><div>{{ fmtDate(item.openedAt) }}</div></div>
                  <div><span class="small muted">Due</span><div :class="{ late: item.isOverdue }">{{ fmtDate(item.dueDate) }}</div></div>
                  <div><span class="small muted">Follow-up</span><div>{{ fmtDate(item.followUpDate) }}</div></div>
                  <div><span class="small muted">Resolved</span><div>{{ fmtDate(item.resolvedAt) }}</div></div>
                </div>
              </div>
            </div>
            <div class="card">
              <div class="card-header"><h3>Staff checklist</h3><span class="small muted">{{ item.progress }}% complete</span></div>
              <div class="progress-track sq"><div class="progress-fill" :style="{ width: item.progress + '%' }" /></div>
              <ul class="tasks">
                <li v-for="t in item.tasks" :key="t._id" :class="{ done: t.done }">
                  <label class="check"><input type="checkbox" :checked="t.done" :disabled="!auth.canEdit" @change="toggleTask(t, $event.target.checked)" /><span>{{ t.title }}</span></label>
                  <span v-if="t.dueDate" :class="['small', { late: !t.done && daysUntil(t.dueDate) < 0 }]">{{ t.done ? fmtDate(t.dueDate) : dueLabel(t.dueDate) }}</span>
                </li>
                <li v-if="!item.tasks.length" class="muted">No checklist items. Use Edit to add some.</li>
              </ul>
            </div>
            <div class="card">
              <div class="card-header"><h3>Client tasks for this case</h3><button v-if="auth.canEdit" class="btn btn-sm" @click="showTask = true">+ Assign task</button></div>
              <ul class="tasks">
                <li v-for="t in clientTasks" :key="t._id"><span>{{ t.title }}</span><StatusBadge :value="t.status" /></li>
                <li v-if="!clientTasks.length" class="muted">No client tasks linked to this case.</li>
              </ul>
            </div>
          </template>

          <div v-if="tab === 'updates'" class="card">
            <div class="card-header"><h3>Updates shared with the client</h3></div>
            <form v-if="auth.canEdit" class="card-body share" @submit.prevent="shareUpdate">
              <textarea v-model.trim="update" class="input" rows="2" maxlength="1000" placeholder="Write a short, plain-language update. The client will see this in their portal." />
              <div class="row end"><button class="btn btn-primary btn-sm" :disabled="!update">Share with client</button></div>
            </form>
            <ul class="timeline">
              <li v-for="(u, i) in sortedUpdates" :key="i"><div class="dot teal" /><div><div>{{ u.message }}</div><div class="small muted">{{ u.byName }} · {{ fmtDateTime(u.at) }}</div></div></li>
              <li v-if="!sortedUpdates.length" class="muted">Nothing shared yet.</li>
            </ul>
          </div>

          <div v-if="tab === 'history'" class="card">
            <div class="card-header"><h3>Status history</h3></div>
            <ul class="timeline">
              <li v-for="(h, i) in [...item.statusHistory].reverse()" :key="i">
                <div class="dot" />
                <div><div>{{ h.from ? `${h.from} → ${h.to}` : `Opened in ${h.to}` }}</div><div class="small muted">{{ h.byName }} · {{ fmtDateTime(h.at) }}</div></div>
              </li>
            </ul>
          </div>
        </div>

        <div class="card notes">
          <div class="card-header"><h3>🔒 Internal notes ({{ notes.length }})</h3></div>
          <p class="small muted pad">Staff only. Never visible in the client portal.</p>
          <form v-if="auth.canEdit" class="card-body note-form" @submit.prevent="addNote">
            <textarea v-model.trim="newNote" class="input" rows="3" placeholder="Add an internal note…" maxlength="4000" />
            <div class="row">
              <select v-model="noteCategory" class="input auto"><option v-for="c in NOTE_CATEGORIES" :key="c">{{ c }}</option></select>
              <div class="spacer" />
              <button class="btn btn-primary btn-sm" :disabled="!newNote || savingNote">{{ savingNote ? 'Saving…' : 'Add note' }}</button>
            </div>
          </form>
          <ul class="timeline">
            <li v-for="n in notes" :key="n._id">
              <div class="dot" />
              <div class="note-body">
                <div class="row small"><strong>{{ n.author?.name }}</strong><span class="badge b-gray">{{ n.category }}</span><span class="muted">{{ fmtDateTime(n.createdAt) }}</span>
                  <div class="spacer" /><button v-if="canDeleteNote(n)" class="btn btn-ghost btn-sm" aria-label="Delete note" @click="deleteNote(n)">🗑</button></div>
                <p>{{ n.body }}</p>
              </div>
            </li>
            <li v-if="!notes.length" class="muted">No notes yet.</li>
          </ul>
        </div>
      </div>
    </template>

    <CaseForm v-if="showEdit" :case-item="item" @close="showEdit = false" @saved="showEdit = false; load()" />
    <TaskForm v-if="showTask" :fixed-client="item.client" :fixed-case="item._id" @close="showTask = false" @saved="showTask = false; load()" />
    <ModalDialog v-if="draftText !== null" title="Draft message to the client" width="600px" @close="draftText = null">
      <p class="small muted">{{ draftSource }} · Review and edit before sending. Nothing is sent automatically.</p>
      <textarea v-model="draftText" class="input" rows="9" />
      <template #footer>
        <button class="btn" @click="draftText = null">Close</button>
        <button class="btn btn-primary" :disabled="!draftText.trim()" @click="sendDraft">Send in Messages</button>
      </template>
    </ModalDialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import http from '../api/http';
import { useAuthStore } from '../stores/auth';
import { useUiStore } from '../stores/ui';
import StatusBadge from '../components/StatusBadge.vue';
import LoadingState from '../components/LoadingState.vue';
import ErrorState from '../components/ErrorState.vue';
import ModalDialog from '../components/ModalDialog.vue';
import CaseForm from '../components/CaseForm.vue';
import TaskForm from '../components/TaskForm.vue';
import { STAGES, TYPE_ICONS, NOTE_CATEGORIES } from '../utils/constants';
import {
  fmtDate, fmtDateTime, dueLabel, daysUntil, timeAgo,
} from '../utils/format';

const props = defineProps({ id: { type: String, required: true } });
const auth = useAuthStore();
const ui = useUiStore();
const router = useRouter();
const item = ref(null);
const notes = ref([]);
const clientTasks = ref([]);
const loading = ref(true);
const error = ref('');
const tab = ref('overview');
const showEdit = ref(false);
const showTask = ref(false);
const ai = reactive({ busy: '' });
const draftText = ref(null);
const draftSource = ref('');
const newNote = ref('');
const noteCategory = ref('General');
const savingNote = ref(false);
const update = ref('');

const sortedUpdates = computed(() => [...(item.value?.clientUpdates || [])].sort((a, b) => new Date(b.at) - new Date(a.at)));
const tabs = computed(() => [
  { key: 'overview', label: 'Overview' },
  { key: 'updates', label: 'Client updates', count: item.value.clientUpdates.length },
  { key: 'history', label: 'History', count: item.value.statusHistory.length },
]);

async function load() {
  loading.value = !item.value;
  error.value = '';
  try {
    const [{ data }, tasks] = await Promise.all([
      http.get(`/cases/${props.id}`),
      http.get('/tasks', { params: { case: props.id, audience: 'client', limit: 50 } }).catch(() => ({ data: { items: [] } })),
    ]);
    item.value = data.case;
    notes.value = data.notes;
    clientTasks.value = tasks.data.items;
  } catch (e) { error.value = e.message; } finally { loading.value = false; }
}

async function changeStage(stage) {
  try { await http.patch(`/cases/${props.id}/stage`, { stage }); ui.notify(`Stage changed to ${stage}`); load(); } catch (e) { ui.notify(e.message, 'error'); }
}
async function toggleTask(task, done) {
  try {
    const { data } = await http.patch(`/cases/${props.id}/tasks/${task._id}`, { done });
    item.value.tasks = data.tasks;
    item.value.progress = data.progress;
  } catch (e) { ui.notify(e.message, 'error'); }
}
async function toggleEscalation() {
  let reason = '';
  if (!item.value.escalation?.isEscalated) {
    reason = window.prompt('Why does this case need escalation? (Admins will be notified)') || '';
    if (!reason.trim()) return;
  }
  try {
    await http.patch(`/cases/${props.id}/escalate`, { escalate: !item.value.escalation?.isEscalated, reason });
    ui.notify(item.value.escalation?.isEscalated ? 'Escalation removed' : 'Case escalated – admins notified');
    load();
  } catch (e) { ui.notify(e.message, 'error'); }
}
async function summarize() {
  ai.busy = 'summary';
  try { item.value.aiSummary = (await http.post(`/cases/${props.id}/summary`)).data; } catch (e) { ui.notify(e.message, 'error'); } finally { ai.busy = ''; }
}
async function draft() {
  const purpose = window.prompt('What is the message about?', 'Update on next steps');
  if (purpose === null) return;
  ai.busy = 'draft';
  try {
    const { data } = await http.post(`/cases/${props.id}/draft-message`, { purpose });
    draftText.value = data.text;
    draftSource.value = data.source;
  } catch (e) { ui.notify(e.message, 'error'); } finally { ai.busy = ''; }
}
async function sendDraft() {
  try {
    const { data } = await http.post('/conversations', { client: item.value.client._id, subject: item.value.title, body: draftText.value });
    draftText.value = null;
    ui.notify('Message sent to the client');
    router.push(`/messages/${data._id}`);
  } catch (e) { ui.notify(e.message, 'error'); }
}
async function shareUpdate() {
  try {
    const { data } = await http.post(`/cases/${props.id}/updates`, { message: update.value });
    item.value.clientUpdates = data;
    update.value = '';
    ui.notify('Update shared with the client');
  } catch (e) { ui.notify(e.message, 'error'); }
}
async function addNote() {
  savingNote.value = true;
  try {
    const { data } = await http.post(`/cases/${props.id}/notes`, { body: newNote.value, category: noteCategory.value });
    notes.value.unshift(data);
    newNote.value = '';
    ui.notify('Note added');
  } catch (e) { ui.notify(e.message, 'error'); } finally { savingNote.value = false; }
}
const canDeleteNote = (n) => auth.isAdmin || (auth.canEdit && n.author?._id === auth.user?._id);
async function deleteNote(n) {
  if (!(await ui.confirm({ title: 'Delete note?', message: 'This internal note will be permanently deleted.', confirmText: 'Delete', danger: true }))) return;
  try { await http.delete(`/cases/${props.id}/notes/${n._id}`); notes.value = notes.value.filter((x) => x._id !== n._id); ui.notify('Note deleted'); } catch (e) { ui.notify(e.message, 'error'); }
}
async function remove() {
  if (!(await ui.confirm({ title: 'Delete case?', message: 'This case and all its internal notes will be permanently deleted.', confirmText: 'Delete case', danger: true }))) return;
  try { await http.delete(`/cases/${props.id}`); ui.notify('Case deleted'); router.push('/cases'); } catch (e) { ui.notify(e.message, 'error'); }
}
onMounted(load);
</script>

<style scoped>
.top { margin-top: 12px; }
.gap6 { gap: 6px; }
.type { font-size: 13px; font-weight: 600; color: #475569; }
.page-header h1 { margin-top: 8px; }
.page-header p { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.auto { width: auto; }
.esc { margin-bottom: 16px; }
.layout { display: grid; grid-template-columns: 1.35fr 1fr; gap: 18px; align-items: start; }
.col { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.col .tabs { margin-bottom: 0; }
.ai { border: 1px solid #bcd7f2; background: linear-gradient(180deg, #f5faff, #fff); }
.summary { white-space: pre-line; line-height: 1.65; }
.disclaimer { margin-bottom: 0; }
.desc { margin-top: 0; }
.dates { gap: 10px; }
.late { color: var(--danger); font-weight: 600; }
.progress-track.sq { border-radius: 0; }
.tasks { list-style: none; margin: 0; padding: 6px 0; }
.tasks li { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 9px 20px; }
.tasks li.done span { text-decoration: line-through; color: var(--muted); }
.share { display: flex; flex-direction: column; gap: 10px; border-bottom: 1px solid var(--border); }
.end { justify-content: flex-end; }
.pad { padding: 10px 20px 0; margin: 0; }
.note-form { display: flex; flex-direction: column; gap: 10px; border-bottom: 1px solid var(--border); }
.timeline { list-style: none; margin: 0; padding: 16px 20px; display: flex; flex-direction: column; gap: 16px; }
.timeline li { display: flex; gap: 12px; }
.dot { width: 10px; height: 10px; border-radius: 50%; background: var(--primary); margin-top: 6px; flex-shrink: 0; box-shadow: 0 0 0 4px var(--primary-50); }
.dot.teal { background: var(--accent); box-shadow: 0 0 0 4px #dff5f2; }
.note-body { flex: 1; min-width: 0; }
.note-body p { margin: 6px 0 0; white-space: pre-line; }
@media (max-width: 1000px) { .layout { grid-template-columns: 1fr; } .dates { grid-template-columns: 1fr 1fr; } }
</style>
