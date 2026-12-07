<template>
  <div class="card">
    <div class="card-header">
      <h3>{{ title }}</h3>
      <span v-if="subtitle" class="muted small">{{ subtitle }}</span>
    </div>
    <div class="card-body chart-body" :style="{ height }">
      <p v-if="!labels.length" class="empty">No data for this period</p>
      <component :is="chart" v-else :data="chartData" :options="options" :aria-label="`${title} chart`" role="img" />
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { Bar, Doughnut, Line } from 'vue-chartjs';
import {
  Chart as ChartJS, Title, Tooltip, Legend, BarElement, ArcElement, LineElement, PointElement, CategoryScale, LinearScale, Filler,
} from 'chart.js';

ChartJS.register(Title, Tooltip, Legend, BarElement, ArcElement, LineElement, PointElement, CategoryScale, LinearScale, Filler);

const PALETTE = ['#2d7dd2', '#0e9f8c', '#7c4ddc', '#e08a00', '#d93a3a', '#12935b', '#5b6b82', '#c2459b'];

const props = defineProps({
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
  type: { type: String, default: 'bar' }, // bar | hbar | doughnut | line | stacked
  labels: { type: Array, required: true },
  values: { type: Array, default: () => [] },
  datasets: { type: Array, default: null }, // [{ label, values, color }] for multi-series charts
  seriesLabel: { type: String, default: 'Count' },
  height: { type: String, default: '280px' },
  clickable: { type: Boolean, default: false },
});
const emit = defineEmits(['select']);

const chart = computed(() => ({ doughnut: Doughnut, line: Line }[props.type] || Bar));

const chartData = computed(() => {
  if (props.datasets) {
    return {
      labels: props.labels,
      datasets: props.datasets.map((d, i) => ({
        label: d.label,
        data: d.values,
        backgroundColor: props.type === 'line' ? `${d.color || PALETTE[i]}22` : d.color || PALETTE[i],
        borderColor: d.color || PALETTE[i],
        borderWidth: props.type === 'line' ? 2 : 0,
        borderRadius: props.type === 'line' ? 0 : 5,
        fill: props.type === 'line',
        tension: 0.35,
        maxBarThickness: 34,
      })),
    };
  }
  return {
    labels: props.labels,
    datasets: [{
      label: props.seriesLabel,
      data: props.values,
      backgroundColor: props.type === 'line' ? 'rgba(45,125,210,0.12)' : props.type === 'doughnut' ? PALETTE : '#2d7dd2',
      borderColor: props.type === 'line' ? '#2d7dd2' : props.type === 'doughnut' ? '#fff' : undefined,
      borderWidth: props.type === 'doughnut' || props.type === 'line' ? 2 : 0,
      borderRadius: ['bar', 'hbar'].includes(props.type) ? 6 : 0,
      fill: props.type === 'line',
      tension: 0.35,
      maxBarThickness: 38,
    }],
  };
});

const options = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  indexAxis: props.type === 'hbar' ? 'y' : 'x',
  onHover: (e, els) => { if (props.clickable && e.native) e.native.target.style.cursor = els.length ? 'pointer' : 'default'; },
  onClick: (e, els) => { if (props.clickable && els.length) emit('select', { index: els[0].index, label: props.labels[els[0].index] }); },
  plugins: {
    legend: { display: props.type === 'doughnut' || !!props.datasets, position: props.type === 'doughnut' ? 'right' : 'top', labels: { boxWidth: 12, usePointStyle: true } },
  },
  scales: props.type === 'doughnut' ? {} : {
    x: { stacked: props.type === 'stacked', grid: { display: false }, ticks: { precision: 0 } },
    y: { stacked: props.type === 'stacked', grid: { color: '#eef2f6' }, ticks: { precision: 0 }, beginAtZero: true },
  },
}));
</script>

<style scoped>
.chart-body { padding: 16px 20px; }
.empty { text-align: center; color: var(--muted); padding-top: 90px; }
</style>
