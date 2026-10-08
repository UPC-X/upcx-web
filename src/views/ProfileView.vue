<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import AppShell from '@/layouts/AppShell.vue';
import { currentStudent } from '@/services/authService';
import StudentReputation from '@/components/closeout/StudentReputation.vue';
import { installCloseoutMessages } from '@/i18n/closeoutMessages';
import '@/assets/styles/closeout.css';
installCloseoutMessages();
const { t } = useI18n();
</script>
<template>
  <AppShell
    ><section class="preview-heading">
      <h1 id="page-title" tabindex="-1">{{ t('market.profile') }}</h1>
    </section>
    <section class="seller-panel">
      <h2>{{ currentStudent?.name }}</h2>
      <p>{{ currentStudent?.email }}</p>
      <RouterLink class="preview-link-button" :to="{ name: 'my-listings' }">{{
        t('market.own')
      }}</RouterLink>
      <StudentReputation v-if="currentStudent" :id="currentStudent.id" /></section
  ></AppShell>
</template>
