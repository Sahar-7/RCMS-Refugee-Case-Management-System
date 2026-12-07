<template>
  <ModalDialog v-if="ui.confirmState" :title="ui.confirmState.title || 'Are you sure?'" width="440px" @close="ui.answerConfirm(false)">
    <p class="msg">{{ ui.confirmState.message }}</p>
    <template #footer>
      <button class="btn" @click="ui.answerConfirm(false)">{{ ui.confirmState.cancelText || 'Cancel' }}</button>
      <button ref="ok" :class="['btn', ui.confirmState.danger ? 'btn-danger-solid' : 'btn-primary']" @click="ui.answerConfirm(true)">{{ ui.confirmState.confirmText }}</button>
    </template>
  </ModalDialog>
</template>

<script setup>
import { ref, watch, nextTick } from 'vue';
import ModalDialog from './ModalDialog.vue';
import { useUiStore } from '../stores/ui';

const ui = useUiStore();
const ok = ref(null);
watch(() => ui.confirmState, async (v) => { if (v) { await nextTick(); ok.value?.focus(); } });
</script>

<style scoped>
.msg { margin: 0; line-height: 1.6; }
.btn-danger-solid { background: var(--danger); color: #fff; border-color: var(--danger); }
.btn-danger-solid:hover { background: #b92f2f; }
</style>
