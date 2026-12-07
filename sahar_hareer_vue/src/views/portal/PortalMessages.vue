<template>
  <div>
    <h1 class="title">{{ t('messages.title') }}</h1>
    <div class="notice danger small" role="note">
      🚨 <span><strong>{{ t('messages.notEmergency') }}</strong> {{ auth.organization?.emergencyInstructions }}</span>
    </div>
    <p class="small muted reply">{{ t('messages.replyTime') }} <span v-if="auth.organization?.officeHours">{{ t('messages.officeHours') }}: {{ auth.organization.officeHours }}</span></p>

    <LoadingState v-if="loading" :text="t('common.loading')" />
    <ErrorState v-else-if="error" :message="error" :title="t('common.error')" :retry-text="t('common.retry')" @retry="load" />
    <div v-else class="layout card">
      <aside :class="['convs', { hideMobile: active }]">
        <button class="btn btn-teal new" @click="startNew">✏️ {{ t('messages.newMessage') }}</button>
        <ul>
          <li v-for="c in data" :key="c._id">
            <button :class="['conv', { on: active?._id === c._id }]" @click="open(c)">
              <span class="grow">
                <strong>{{ c.subject }}</strong>
                <span class="small muted">{{ c.staff?.name }}</span>
                <span class="small preview">{{ c.lastMessagePreview }}</span>
              </span>
              <span v-if="c.unreadForClient" class="unread">{{ c.unreadForClient }}</span>
            </button>
          </li>
        </ul>
        <EmptyState v-if="!data?.length && !composing" icon="💬" :title="t('messages.empty')" />
      </aside>

      <section class="pane">
        <template v-if="composing">
          <div class="pane-head"><button class="link-btn mobile-back" @click="composing = false">‹ {{ t('common.back') }}</button><strong>{{ t('messages.newMessage') }}</strong></div>
          <form class="compose" @submit.prevent="create">
            <label class="field"><span>{{ t('messages.subject') }}</span><input v-model="newSubject" class="input" maxlength="160" required /></label>
            <label class="field"><span class="sr-only">{{ t('messages.write') }}</span><textarea v-model="newBody" class="input" rows="6" :placeholder="t('messages.write')" maxlength="4000" required /></label>
            <button class="btn btn-teal" :disabled="!newSubject.trim() || !newBody.trim() || sending">{{ sending ? t('common.sending') : t('common.send') }}</button>
          </form>
        </template>
        <template v-else-if="active">
          <div class="pane-head">
            <button class="link-btn mobile-back" @click="active = null">‹ {{ t('common.back') }}</button>
            <div><strong>{{ active.subject }}</strong><div class="small muted">{{ active.staff?.name }}</div></div>
          </div>
          <MessageThread
            :messages="messages"
            my-role="client"
            :send-fn="reply"
            :placeholder="t('messages.write')"
            :send-text="t('common.send')"
            :sending-text="t('common.sending')"
            :you-text="t('messages.you')"
            :empty-text="t('messages.empty')"
            :format-time="(d) => i18n.dateTime(d)"
          />
        </template>
        <EmptyState v-else icon="💬" :title="t('messages.choose')" />
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue';
import http from '../../api/http';
import { useI18n } from '../../i18n';
import { useAuthStore } from '../../stores/auth';
import { useUiStore } from '../../stores/ui';
import { useAsync } from '../../utils/useAsync';
import LoadingState from '../../components/LoadingState.vue';
import ErrorState from '../../components/ErrorState.vue';
import EmptyState from '../../components/EmptyState.vue';
import MessageThread from '../../components/MessageThread.vue';

const i18n = useI18n();
const auth = useAuthStore();
const ui = useUiStore();
const t = (...a) => i18n.t(...a);
const { data, loading, error, load } = useAsync(async () => (await http.get('/portal/my-conversations')).data);
const active = ref(null);
const messages = ref([]);
const composing = ref(false);
const newSubject = ref('');
const newBody = ref('');
const sending = ref(false);
let timer;

async function open(c) {
  composing.value = false;
  active.value = c;
  const { data: d } = await http.get(`/portal/my-conversations/${c._id}/messages`);
  messages.value = d.messages;
  c.unreadForClient = 0;
}
function startNew() { composing.value = true; active.value = null; newSubject.value = ''; newBody.value = ''; }
async function create() {
  sending.value = true;
  try {
    const { data: conv } = await http.post('/portal/my-conversations', { subject: newSubject.value, body: newBody.value });
    composing.value = false;
    await load();
    const found = data.value.find((c) => c._id === conv._id);
    if (found) await open(found);
  } catch (e) { ui.notify(e.message, 'error'); } finally { sending.value = false; }
}
async function reply(text) {
  try {
    const { data: msg } = await http.post(`/portal/my-conversations/${active.value._id}/messages`, { body: text });
    messages.value.push(msg);
  } catch (e) { ui.notify(e.message, 'error'); throw e; }
}
// Check for new replies every 15 seconds while this page is open
onMounted(() => {
  timer = setInterval(async () => {
    if (document.visibilityState !== 'visible') return;
    await load();
    if (active.value) {
      const { data: d } = await http.get(`/portal/my-conversations/${active.value._id}/messages`).catch(() => ({ data: null }));
      if (d && d.messages.length !== messages.value.length) messages.value = d.messages;
    }
  }, 15000);
});
onBeforeUnmount(() => clearInterval(timer));
</script>

<style scoped>
.title { font-size: 26px; margin-bottom: 12px; }
.reply { margin: 8px 0 14px; }
.layout { display: grid; grid-template-columns: 300px 1fr; height: 560px; overflow: hidden; }
.convs { border-inline-end: 1px solid var(--border); display: flex; flex-direction: column; overflow-y: auto; }
.new { margin: 12px; }
.convs ul { list-style: none; margin: 0; padding: 0; }
.conv { width: 100%; display: flex; gap: 8px; align-items: center; text-align: start; padding: 12px 14px; border: none; border-bottom: 1px solid #eef2f6; background: #fff; cursor: pointer; font: inherit; }
.conv:hover { background: #f6faf9; }
.conv.on { background: #e9f7f4; }
.conv .grow { display: flex; flex-direction: column; min-width: 0; flex: 1; }
.preview { color: #475569; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.unread { background: #e0533d; color: #fff; border-radius: 99px; font-size: 12px; font-weight: 700; padding: 1px 8px; }
.pane { display: flex; flex-direction: column; min-width: 0; min-height: 0; }
.pane-head { padding: 12px 16px; border-bottom: 1px solid var(--border); display: flex; gap: 12px; align-items: center; }
.mobile-back { display: none; }
.compose { padding: 18px; display: flex; flex-direction: column; gap: 12px; }
.field { display: flex; flex-direction: column; gap: 6px; font-weight: 600; font-size: 14px; }
.btn-teal { background: #0e9f8c; color: #fff; border-color: #0e9f8c; padding: 11px; }
.btn-teal:hover { background: #0b8676; }
@media (max-width: 760px) {
  .layout { grid-template-columns: 1fr; height: calc(100vh - 260px); min-height: 460px; }
  .convs.hideMobile { display: none; }
  .convs:not(.hideMobile) + .pane { display: none; }
  .mobile-back { display: inline; }
}
</style>
