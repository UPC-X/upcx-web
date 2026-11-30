<script setup lang="ts">
defineProps<{
  label: string;
}>();
</script>

<template>
  <RouterLink class="brand" to="/" :aria-label="label">
    <img class="brand__symbol" src="/ticket-x.svg" width="36" height="36" alt="" />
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
  flex-shrink: 0;
}
</style>
