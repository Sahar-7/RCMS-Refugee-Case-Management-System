<template>
  <select :value="modelValue" :class="['input', { invalid }]" :disabled="disabled" @change="$emit('update:modelValue', $event.target.value)">
    <option value="" :disabled="required">{{ required ? 'Select a client…' : 'None' }}</option>
    <option v-for="c in clients" :key="c._id" :value="c._id">{{ c.firstName }} {{ c.lastName }} ({{ c.caseNumber }})</option>
  </select>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import http from '../api/http';

// Reusable client dropdown: only lists clients the signed-in user is allowed to see (filtered by the API)
const props = defineProps({
  modelValue: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
  invalid: { type: Boolean, default: false },
  required: { type: Boolean, default: true },
  initial: { type: Object, default: null }, // pre-selected client object
});
defineEmits(['update:modelValue']);
const clients = ref(props.initial ? [props.initial] : []);
onMounted(async () => {
  if (props.disabled && props.initial) return;
  const { data } = await http.get('/clients', { params: { limit: 100, sort: 'lastName' } }).catch(() => ({ data: { items: [] } }));
  const ids = new Set(data.items.map((x) => x._id));
  clients.value = [...clients.value.filter((x) => !ids.has(x._id)), ...data.items];
});
</script>
