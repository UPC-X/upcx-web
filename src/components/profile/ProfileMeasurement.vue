<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from '@/components/ui/Button.vue';
import { installMeasurementMessages } from '@/i18n/measurementMessages';
import { analyticsService, analyticsState } from '@/services/analyticsService';

// US51 and US52: the student reads what is measured, decides, and can leave at any time without losing anything.
installMeasurementMessages();
const { t } = useI18n();
const busy = ref(false),
  failed = ref(false);
async function decide(consent: boolean) {
  if (busy.value) return;
  busy.value = true;
  failed.value = false;
  try {
    await analyticsService.decide(consent);
  } catch {
    failed.value = true;
  } finally {
    busy.value = false;
  }
}
onMounted(() => void analyticsService.ensureLoaded());
</script>
<template>
  <section class="profile-measurement" aria-labelledby="profile-measurement-title">
    <h3 id="profile-measurement-title">{{ t('measurement.title') }}</h3>
    <p class="profile-muted">{{ t('measurement.explain') }}</p>
    <p v-if="analyticsState" role="status">
      {{
        t('measurement.status', {
          state: t(analyticsState.consent ? 'measurement.on' : 'measurement.off'),
        })
      }}
    </p>
    <Button
      v-if="analyticsState && !analyticsState.consent"
      :label="t('measurement.join')"
      :loading="busy"
      :disabled="busy"
      @click="decide(true)"
    />
    <template v-else-if="analyticsState">
      <Button
        severity="secondary"
        :label="t('measurement.leave')"
        :loading="busy"
        :disabled="busy"
        @click="decide(false)"
      />
      <p class="profile-muted">{{ t('measurement.leaveHelp') }}</p>
    </template>
    <p v-if="failed" role="alert">{{ t('measurement.error') }}</p>
  </section>
</template>
