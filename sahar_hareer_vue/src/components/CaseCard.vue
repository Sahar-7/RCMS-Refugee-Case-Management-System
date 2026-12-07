<template>
  <article
    class="case-card"
    :class="{ overdue: item.isOverdue, draggable }"
    :draggable="draggable"
    @dragstart="onDragStart"
    @click="$router.push(`/cases/${item._id}`)"
  >
    <div class="top">
      <span class="type">{{ TYPE_ICONS[item.type] }} {{ item.type }}</span>
      <span class="row gap4"><span v-if="item.escalation?.isEscalated" class="badge b-red" title="Escalated">🚩</span><StatusBadge :value="item.priority" /></span>
    </div>
    <h3>{{ item.title }}</h3>
    <div v-if="item.client" class="client muted small">
      {{ item.client.firstName }} {{ item.client.lastName }} · {{ item.client.caseNumber }}
      <span v-if="item.client.needsInterpreter" title="Interpreter needed"> · 🗣 {{ item.client.primaryLanguage }}</span>
    </div>
    <div class="progress" :title="`${item.progress}% of tasks done`">
      <div class="bar" :style="{ width: item.progress + '%' }" />
    </div>
    <div class="bottom small">
      <span>{{ doneCount }}/{{ item.tasks.length }} tasks</span>
      <span v-if="item.dueDate && item.stage !== 'Resolved'" :class="{ late: item.isOverdue }">{{ dueLabel(item.dueDate) }}</span>
      <span v-else-if="item.stage === 'Resolved'" class="ok">✓ Resolved</span>
    </div>
    <div v-if="item.assignedTo" class="owner small muted">👤 {{ item.assignedTo.name }}</div>
  </article>
</template>

<script setup>
import { computed } from 'vue';
import StatusBadge from './StatusBadge.vue';
import { TYPE_ICONS } from '../utils/constants';
import { dueLabel } from '../utils/format';

// Parent (KanbanColumn / ClientDetail) passes each case down through props
const props = defineProps({
  item: { type: Object, required: true },
  draggable: { type: Boolean, default: false },
});

const doneCount = computed(() => props.item.tasks.filter((t) => t.done).length);

function onDragStart(e) {
  e.dataTransfer.setData('text/plain', props.item._id);
  e.dataTransfer.effectAllowed = 'move';
}
</script>

<style scoped>
.case-card { background: #fff; border: 1px solid var(--border); border-radius: 10px; padding: 13px 14px; display: flex; flex-direction: column; gap: 7px; cursor: pointer; transition: box-shadow 0.15s, transform 0.15s; border-left: 3px solid var(--primary); }
.case-card:hover { box-shadow: var(--shadow-lg); transform: translateY(-1px); }
.case-card.draggable { cursor: grab; }
.case-card.overdue { border-left-color: var(--danger); }
.gap4 { gap: 4px; }
.gap4 { gap: 4px; }
.top { display: flex; justify-content: space-between; align-items: center; }
.type { font-size: 12px; font-weight: 600; color: #475569; }
h3 { font-size: 14px; font-weight: 600; }
.progress { height: 5px; background: #edf1f6; border-radius: 99px; overflow: hidden; }
.bar { height: 100%; background: linear-gradient(90deg, #2d7dd2, #0e9f8c); border-radius: 99px; transition: width 0.3s; }
.bottom { display: flex; justify-content: space-between; color: var(--muted); }
.late { color: var(--danger); font-weight: 600; }
.ok { color: var(--success); font-weight: 600; }
</style>
