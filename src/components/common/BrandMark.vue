<script setup lang="ts">
defineProps<{
  label: string;
}>();
</script>

<template>
  <RouterLink class="brand" to="/" :aria-label="label">
    <span class="brand__symbol" aria-hidden="true">X</span>
    <span>{{ label }}</span>
  </RouterLink>
</template>

<style scoped>
.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  color: var(--upcx-foreground);
  font-family: var(--upcx-font-display);
  font-size: 1.25rem;
  font-weight: 700;
  text-decoration: none;
}

.brand__symbol {
  display: grid;
  width: 2.25rem;
  height: 2.25rem;
  place-items: center;
  border-radius: 0.65rem;
  color: white;
  background: var(--upcx-primary);
}
</style>
