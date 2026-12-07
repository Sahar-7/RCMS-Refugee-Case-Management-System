<template>
  <section
    :class="['column', { over }]"
    @dragover.prevent="over = canDrop"
    @dragleave="over = false"
    @drop.prevent="onDrop"
  >
    <header>
      <span :class="['dot', dotClass]" />
      <h3>{{ stage }}</h3>
      <span class="count">{{ cases.length }}</span>
    </header>
    <div class="list">
      <CaseCard v-for="c in cases" :key="c._id" :item="c" :draggable="canDrop" />
      <p v-if="!cases.length" class="empty-col">{{ canDrop ? 'Drop cases here' : 'No cases' }}</p>
    </div>
  </section>
</template>

<script setup>
import { ref, computed } from 'vue';
import CaseCard from './CaseCard.vue';

const props = defineProps({
  stage: { type: String, required: true },
  cases: { type: Array, required: true },
  canDrop: { type: Boolean, default: false },
});
const emit = defineEmits(['move']);
const over = ref(false);
const dotClass = computed(() => ({ Intake: 'd-blue', 'In Progress': 'd-purple', 'Awaiting Documents': 'd-amber', Resolved: 'd-green' }[props.stage]));

function onDrop(e) {
  over.value = false;
  if (!props.canDrop) return;
  const id = e.dataTransfer.getData('text/plain');
  if (id) emit('move', { id, stage: props.stage });
}
</script>

<style scoped>
.column { background: #eef2f7; border-radius: var(--radius); padding: 12px; display: flex; flex-direction: column; min-height: 300px; border: 2px dashed transparent; transition: border-color 0.15s, background 0.15s; }
.column.over { border-color: var(--primary); background: var(--primary-50); }
header { display: flex; align-items: center; gap: 8px; padding: 2px 4px 12px; }
.dot { width: 9px; height: 9px; border-radius: 50%; }
.d-blue { background: var(--info); } .d-purple { background: #7c4ddc; } .d-amber { background: var(--warning); } .d-green { background: var(--success); }
.count { margin-left: auto; background: #fff; border-radius: 99px; padding: 1px 9px; font-size: 12px; font-weight: 600; color: var(--muted); }
.list { display: flex; flex-direction: column; gap: 10px; }
.empty-col { text-align: center; color: var(--muted); font-size: 12.5px; padding: 24px 0; }
</style>
