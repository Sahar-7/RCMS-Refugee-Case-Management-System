<template>
  <div class="pager">
    <span class="muted small">Showing {{ from }}–{{ to }} of {{ total }}</span>
    <div class="row">
      <button class="btn btn-sm" :disabled="page <= 1" @click="$emit('change', page - 1)">‹ Prev</button>
      <span class="small">Page {{ page }} / {{ pages }}</span>
      <button class="btn btn-sm" :disabled="page >= pages" @click="$emit('change', page + 1)">Next ›</button>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  page: { type: Number, required: true },
  pages: { type: Number, required: true },
  total: { type: Number, required: true },
  limit: { type: Number, required: true },
});
defineEmits(['change']);
const from = computed(() => (props.total ? (props.page - 1) * props.limit + 1 : 0));
const to = computed(() => Math.min(props.page * props.limit, props.total));
</script>

<style scoped>
.pager { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; gap: 10px; flex-wrap: wrap; }
</style>
