<template>
  <div class="thread">
    <div ref="scroller" class="messages" aria-live="polite">
      <EmptyState v-if="!messages.length" icon="💬" :title="emptyText" />
      <div v-for="m in messages" :key="m._id" :class="['msg', { mine: m.senderRole === myRole }]">
        <div class="bubble">
          <div class="body">{{ m.body }}</div>
          <div class="meta">
            {{ m.senderRole === myRole ? youText : m.sender?.name }} · {{ formatTime(m.createdAt) }}
            <span v-if="m.senderRole === myRole && m.readAt" title="Read">✓✓</span>
          </div>
        </div>
      </div>
    </div>
    <form v-if="!readOnly" class="composer" @submit.prevent="send">
      <label :for="inputId" class="sr-only">{{ placeholder }}</label>
      <textarea
        :id="inputId"
        v-model="draft"
        class="input"
        rows="2"
        maxlength="4000"
        :placeholder="placeholder"
        @keydown.enter.exact.prevent="send"
      />
      <button class="btn btn-primary" :disabled="!draft.trim() || sending">{{ sending ? sendingText : sendText }}</button>
    </form>
  </div>
</template>

<script setup>
import { ref, watch, nextTick, onMounted } from 'vue';
import EmptyState from './EmptyState.vue';

// Shared by the staff Messages page and the client portal (props in, "send" event out)
const props = defineProps({
  messages: { type: Array, required: true },
  myRole: { type: String, required: true }, // 'staff' | 'client'
  readOnly: { type: Boolean, default: false },
  placeholder: { type: String, default: 'Write a message… (Enter to send)' },
  sendText: { type: String, default: 'Send' },
  sendingText: { type: String, default: 'Sending…' },
  youText: { type: String, default: 'You' },
  emptyText: { type: String, default: 'No messages yet' },
  formatTime: { type: Function, default: (d) => new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) },
  sendFn: { type: Function, required: true }, // async (text) => void
});
const draft = ref('');
const sending = ref(false);
const scroller = ref(null);
const inputId = `msg-${Math.random().toString(36).slice(2, 8)}`;

const scrollDown = async () => { await nextTick(); if (scroller.value) scroller.value.scrollTop = scroller.value.scrollHeight; };
watch(() => props.messages.length, scrollDown);
onMounted(scrollDown);

async function send() {
  const text = draft.value.trim();
  if (!text || sending.value) return;
  sending.value = true;
  try {
    await props.sendFn(text);
    draft.value = '';
  } finally {
    sending.value = false;
  }
}
</script>

<style scoped>
.thread { display: flex; flex-direction: column; height: 100%; min-height: 0; }
.messages { flex: 1; overflow-y: auto; padding: 18px; display: flex; flex-direction: column; gap: 10px; background: #f7f9fc; }
.msg { display: flex; }
.msg.mine { justify-content: flex-end; }
.bubble { max-width: 75%; background: #fff; border: 1px solid var(--border); border-radius: 14px 14px 14px 4px; padding: 10px 14px; box-shadow: var(--shadow); }
.mine .bubble { background: var(--primary); color: #fff; border-color: var(--primary); border-radius: 14px 14px 4px 14px; }
[dir='rtl'] .bubble { border-radius: 14px 14px 4px 14px; }
[dir='rtl'] .mine .bubble { border-radius: 14px 14px 14px 4px; }
.body { white-space: pre-line; line-height: 1.5; }
.meta { font-size: 11.5px; opacity: 0.7; margin-top: 4px; }
.composer { display: flex; gap: 10px; padding: 12px; border-top: 1px solid var(--border); background: #fff; align-items: flex-end; }
.composer textarea { min-height: 46px; resize: none; }
</style>
