<script setup lang="ts">
defineProps<{ invalid?: boolean }>();
const model = defineModel<string>();
</script>
<template>
  <textarea v-model="model" class="p-textarea" :class="{ 'p-invalid': invalid }" />
</template>
