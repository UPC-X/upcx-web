<script setup lang="ts">
defineProps<{ invalid?: boolean }>();
const model = defineModel<string | number | null>();
</script>
<template>
  <input v-model="model" class="p-inputtext" :class="{ 'p-invalid': invalid }" />
</template>
