<template>
  <div :class="['card', 'stat', tone]" tabindex="0" role="button" @click="$emit('click')" @keydown.enter="$emit('click')">
    <div class="stat-top">
      <span class="label">{{ label }}</span>
      <span class="icon">{{ icon }}</span>
    </div>
    <div class="value">{{ value }}</div>
    <div v-if="hint" class="hint">{{ hint }}</div>
  </div>
</template>

<script setup>
defineEmits(['click']);
defineProps({
  label: { type: String, required: true },
  value: { type: [Number, String], required: true },
  icon: { type: String, default: '' },
  hint: { type: String, default: '' },
  tone: { type: String, default: 'blue' }, // blue | green | amber | red | teal
});
</script>

<style scoped>
.stat { padding: 18px 20px; position: relative; overflow: hidden; cursor: pointer; transition: box-shadow 0.15s, transform 0.15s; }
.stat:hover { box-shadow: var(--shadow-lg); transform: translateY(-1px); }
.stat::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 4px; }
.stat.blue::before { background: var(--info); }
.stat.green::before { background: var(--success); }
.stat.amber::before { background: var(--warning); }
.stat.red::before { background: var(--danger); }
.stat.teal::before { background: var(--accent); }
.stat-top { display: flex; justify-content: space-between; align-items: center; }
.label { color: var(--muted); font-weight: 500; font-size: 13px; }
.icon { font-size: 20px; }
.value { font-size: 30px; font-weight: 700; margin-top: 6px; letter-spacing: -0.02em; }
.hint { color: var(--muted); font-size: 12px; margin-top: 2px; }
</style>
