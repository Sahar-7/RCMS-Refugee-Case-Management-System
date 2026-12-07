<template>
  <div class="page">
    <div class="page-header">
      <div><h1>Messages</h1><p>Private conversations with your clients. Only you and the client can read each conversation.</p></div>
      <button class="btn btn-primary" @click="composing = true; active = null">✏️ New conversation</button>
    </div>
    <ErrorState v-if="error" :message="error" @retry="loadList" />
    <div v-else class="card layout">
      <aside :class="['convs', { hideMobile: active || composing }]">
        <div class="conv-filters">
          <input v-model="search" class="input" placeholder="🔍 Search…" @input="debounced" />
          <div class="seg small-seg">
            <button :class="{ active: filter === 'all' }" @click="filter = 'all'; loadList()">All</button>
            <button :class="{ active: filter === 'unread' }" @click="filter = 'unread'; loadList()">Unread</button>
            <button :class="{ active: filter === 'Closed' }" @click="filter = 'Closed'; loadList()">Closed</button>
          </div>
        </div>
        <LoadingState v-if="loadingList" />
        <ul v-else>
          <li v-for="c in list" :key="c._id">
            <button :class="['conv', { on: active?._id === c._id }]" @click="$router.push(`/messages/${c._id}`)">
              <span class="avatar sm">{{ initials(`${c.client?.firstName} ${c.client?.lastName}`) }}</span>
              <span class="grow">
                <span class="row-between"><strong>{{ c.client?.firstName }} {{ c.client?.lastName }}</strong><span class="small muted">{{ c.lastMessageAt ? timeAgo(c.lastMessageAt) : '' }}</span></span>
                <span class="small subj">{{ c.subject }}</span>
                <span class="small muted preview">{{ c.lastMessagePreview }}</span>
              </span>
              <span v-if="c.unreadForStaff" class="unread">{{ c.unreadForStaff }}</span>
            </button>
          </li>
        </ul>
        <EmptyState v-if="!loadingList && !list.length" icon="💬" title="No conversations" />
      </aside>

      <section class="pane">
        <template v-if="composing">
          <div class="pane-head"><button class="link-btn mobile-back" @click="composing = false">‹ Back</button><strong>New conversation</strong></div>
          <form class="compose" @submit.prevent="create">
            <div class="field"><label>Client</label><ClientSelect v-model="newConv.client" /></div>
            <div class="field"><label>Subject</label><input v-model.trim="newConv.subject" class="input" maxlength="160" required /></div>
            <div class="field"><label>Message</label><textarea v-model.trim="newConv.body" class="input" rows="6" maxlength="4000" required /></div>
            <p class="small muted">The client must have a portal account. They'll get a notification.</p>
            <div><button class="btn btn-primary" :disabled="!newConv.client || !newConv.subject || !newConv.body">Send</button></div>
          </form>
        </template>
        <template v-else-if="active">
          <div class="pane-head">
            <button class="link-btn mobile-back" @click="$router.push('/messages')">‹ Back</button>
            <div class="grow">
              <strong>{{ active.client?.firstName }} {{ active.client?.lastName }}</strong> <span class="small muted">· {{ active.subject }}</span>
              <div class="small muted">{{ active.client?.caseNumber }} · prefers {{ active.client?.primaryLanguage }}</div>
            </div>
            <router-link :to="`/clients/${active.client?._id}`" class="btn btn-sm">Profile</router-link>
            <button class="btn btn-sm" @click="toggleClosed">{{ active.status === 'Closed' ? 'Reopen' : 'Close' }}</button>
          </div>
          <MessageThread :messages="messages" my-role="staff" :send-fn="reply" />
        </template>
        <EmptyState v-else icon="💬" title="Choose a conversation" text="New messages appear automatically (checked every 15 seconds)." />
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import http from '../api/http';
import { useUiStore } from '../stores/ui';
import LoadingState from '../components/LoadingState.vue';
import ErrorState from '../components/ErrorState.vue';
import EmptyState from '../components/EmptyState.vue';
import MessageThread from '../components/MessageThread.vue';
import ClientSelect from '../components/ClientSelect.vue';
import { initials, timeAgo } from '../utils/format';

const props = defineProps({ id: { type: String, default: '' } });
const ui = useUiStore();
const router = useRouter();
const list = ref([]);
const loadingList = ref(true);
const error = ref('');
const search = ref('');
const filter = ref('all');
const active = ref(null);
const messages = ref([]);
const composing = ref(false);
const newConv = reactive({ client: '', subject: '', body: '' });
let timer;

async function loadList() {
  error.value = '';
  try {
    const params = { search: search.value || undefined, unread: filter.value === 'unread' || undefined, status: filter.value === 'Closed' ? 'Closed' : undefined };
    list.value = (await http.get('/conversations', { params })).data;
  } catch (e) { error.value = e.message; } finally { loadingList.value = false; }
}
let st;
function debounced() { clearTimeout(st); st = setTimeout(loadList, 300); }

async function openThread(id) {
  if (!id) { active.value = null; return; }
  composing.value = false;
  try {
    const { data } = await http.get(`/conversations/${id}/messages`);
    active.value = data.conversation;
    messages.value = data.messages;
    const c = list.value.find((x) => x._id === id);
    if (c && c.unreadForStaff) { ui.unreadMessages = Math.max(0, ui.unreadMessages - c.unreadForStaff); c.unreadForStaff = 0; }
  } catch (e) { ui.notify(e.message, 'error'); router.push('/messages'); }
}
watch(() => props.id, openThread);

async function reply(text) {
  try {
    const { data } = await http.post(`/conversations/${active.value._id}/messages`, { body: text });
    messages.value.push(data);
    loadList();
  } catch (e) { ui.notify(e.message, 'error'); throw e; }
}
async function create() {
  try {
    const { data } = await http.post('/conversations', newConv);
    Object.assign(newConv, { client: '', subject: '', body: '' });
    composing.value = false;
    await loadList();
    router.push(`/messages/${data._id}`);
  } catch (e) { ui.notify(e.message, 'error'); }
}
async function toggleClosed() {
  try {
    const { data } = await http.patch(`/conversations/${active.value._id}`, { status: active.value.status === 'Closed' ? 'Open' : 'Closed' });
    active.value.status = data.status;
    loadList();
  } catch (e) { ui.notify(e.message, 'error'); }
}

onMounted(async () => {
  await loadList();
  if (props.id) openThread(props.id);
  // Netlify Functions cannot hold WebSocket connections, so new messages are fetched every 15 seconds
  timer = setInterval(async () => {
    if (document.visibilityState !== 'visible') return;
    loadList();
    if (active.value) {
      const { data } = await http.get(`/conversations/${active.value._id}/messages`).catch(() => ({ data: null }));
      if (data && data.messages.length !== messages.value.length) messages.value = data.messages;
    }
  }, 15000);
});
onBeforeUnmount(() => clearInterval(timer));
</script>

<style scoped>
.layout { display: grid; grid-template-columns: 340px 1fr; height: calc(100vh - 200px); min-height: 520px; overflow: hidden; }
.convs { border-inline-end: 1px solid var(--border); display: flex; flex-direction: column; overflow-y: auto; }
.conv-filters { padding: 12px; display: flex; flex-direction: column; gap: 8px; border-bottom: 1px solid var(--border); }
.small-seg button { font-size: 12.5px; padding: 5px 10px; }
.convs ul { list-style: none; margin: 0; padding: 0; }
.conv { width: 100%; display: flex; gap: 10px; align-items: center; text-align: start; padding: 12px 14px; border: none; border-bottom: 1px solid #eef2f6; background: #fff; cursor: pointer; font: inherit; }
.conv:hover { background: #f8fbff; }
.conv.on { background: var(--primary-50); }
.avatar.sm { width: 34px; height: 34px; font-size: 12px; }
.grow { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.row-between { display: flex; justify-content: space-between; gap: 8px; }
.subj { font-weight: 500; }
.preview { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.unread { background: #e0533d; color: #fff; border-radius: 99px; font-size: 11px; font-weight: 700; padding: 1px 7px; }
.pane { display: flex; flex-direction: column; min-width: 0; min-height: 0; }
.pane-head { padding: 12px 16px; border-bottom: 1px solid var(--border); display: flex; gap: 10px; align-items: center; }
.pane-head .grow { display: block; }
.mobile-back { display: none; }
.compose { padding: 20px; display: flex; flex-direction: column; gap: 12px; max-width: 640px; }
@media (max-width: 900px) {
  .layout { grid-template-columns: 1fr; }
  .convs.hideMobile { display: none; }
  .convs:not(.hideMobile) + .pane { display: none; }
  .mobile-back { display: inline; }
}
</style>
