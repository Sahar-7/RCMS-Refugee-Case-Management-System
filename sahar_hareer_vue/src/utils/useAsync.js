import { ref } from 'vue';

// Small composable for "load data from the API" with loading / error / retry state.
export function useAsync(fn, { immediate = true, keepData = true } = {}) {
  const data = ref(null);
  const loading = ref(false);
  const error = ref('');
  async function load(...args) {
    loading.value = !(keepData && data.value);
    error.value = '';
    try {
      data.value = await fn(...args);
    } catch (e) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
    return data.value;
  }
  if (immediate) load();
  return { data, loading, error, load };
}
