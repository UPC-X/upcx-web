<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from '@/components/ui/Button.vue';
import { i18n } from '@/i18n';
import { analyticsService, analyticsState } from '@/services/analyticsService';

// US51 and US52: the student reads what is measured, decides, and can leave at any time without losing anything.
i18n.global.mergeLocaleMessage('es_419', {
  measurement: {
    title: 'Mejorar UPC-X con tu uso',
    explain:
      'Si participas, UPC-X registra acciones como buscar, ver un aviso, guardarlo, escribir, acordar o cerrar una entrega, para saber qué partes del producto funcionan. Nunca registra el texto de tus búsquedas o mensajes, tus fotos, tu correo, tu nombre ni tu teléfono. Los datos se guardan con una clave seudónima, no anónima, y se borran 30 días después de cerrar el análisis.',
    status: 'Estado: {state}',
    on: 'participas',
    off: 'no participas',
    join: 'Participar',
    leave: 'Dejar de participar',
    leaveHelp:
      'Al dejar de participar no se registra nada más y se olvida tu clave; tu cuenta y tus conversaciones siguen igual.',
    error: 'No se pudo guardar tu decisión. Intenta nuevamente.',
  },
});
i18n.global.mergeLocaleMessage('en_US', {
  measurement: {
    title: 'Help improve UPC-X with your use',
    explain:
      'If you take part, UPC-X records actions such as searching, viewing a listing, saving it, writing, agreeing or closing a handover, to learn which parts of the product work. It never records the text of your searches or messages, your photos, your email, your name or your phone. Data is stored under a pseudonymous key, not an anonymous one, and deleted 30 days after the analysis closes.',
    status: 'Status: {state}',
    on: 'taking part',
    off: 'not taking part',
    join: 'Take part',
    leave: 'Stop taking part',
    leaveHelp:
      'When you stop, nothing else is recorded and your key is forgotten; your account and conversations stay the same.',
    error: 'Your decision could not be saved. Try again.',
  },
});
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
