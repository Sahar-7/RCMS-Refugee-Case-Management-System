<template>
  <span :class="['badge', color]">{{ value }}</span>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({ value: { type: String, required: true } });
const MAP = {
  Active: 'b-green', 'On Hold': 'b-amber', Closed: 'b-gray', Archived: 'b-gray', Inactive: 'b-gray',
  Intake: 'b-blue', 'In Progress': 'b-purple', 'Awaiting Documents': 'b-amber', Resolved: 'b-green',
  Low: 'b-gray', Medium: 'b-blue', High: 'b-amber', Urgent: 'b-red',
  Scheduled: 'b-blue', Confirmed: 'b-teal', Completed: 'b-green', 'No-show': 'b-red', Cancelled: 'b-gray',
  Open: 'b-blue', Submitted: 'b-amber',
  Pending: 'b-amber', Withdrawn: 'b-gray', Waitlisted: 'b-amber', Planned: 'b-blue', Paused: 'b-amber',
  Requested: 'b-blue', 'Under Review': 'b-purple', Approved: 'b-green', Rejected: 'b-red', 'Resubmission Required': 'b-red', Expired: 'b-gray',
  Sent: 'b-blue', Accepted: 'b-teal', Declined: 'b-red',
  admin: 'b-purple', caseworker: 'b-blue', viewer: 'b-gray', client: 'b-teal',
};
const color = computed(() => MAP[props.value] || 'b-gray');
</script>
