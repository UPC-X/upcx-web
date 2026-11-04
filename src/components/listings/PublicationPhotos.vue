<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from '@/components/ui/Button.vue';
import type { ListingPhoto } from '@/features/listings/types';
import { validPhotoFile } from '@/features/listings/validation';
import PublicationSteps from './PublicationSteps.vue';
const props = withDefaults(
  defineProps<{ photos: ListingPhoto[]; missing: boolean; limit?: number }>(),
  { limit: 5 },
);
const full = computed(() => props.photos.length >= props.limit);
const emit = defineEmits<{
  add: [photos: ListingPhoto[]];
  file: [photo: ListingPhoto, file: File];
  remove: [id: string];
  retry: [id: string];
  cover: [id: string];
  back: [];
  preview: [];
}>();
const { t } = useI18n();
const fileInput = ref<HTMLInputElement>();
const busy = ref(false);
const error = ref(false);
async function selectFiles(event: Event) {
  const input = event.target as HTMLInputElement;
  const room = Math.max(props.limit - props.photos.length, 0);
  const files = [...(input.files ?? [])].slice(0, room);
  if (!files.length || busy.value) return;
  busy.value = true;
  error.value = false;
  const accepted: ListingPhoto[] = [];
  for (const file of files) {
    try {
      if (!(await validPhotoFile(file))) throw new Error('Invalid image');
      const photo = { id: crypto.randomUUID(), src: URL.createObjectURL(file), name: file.name };
      accepted.push(photo);
      emit('file', photo, file);
    } catch {
      error.value = true;
    }
  }
  if (accepted.length) emit('add', accepted);
  input.value = '';
  busy.value = false;
}
async function remove(id: string) {
  emit('remove', id);
  await nextTick();
  fileInput.value?.focus({ preventScroll: true });
}
async function cover(id: string) {
  emit('cover', id);
  await nextTick();
  fileInput.value?.focus({ preventScroll: true });
}
</script>
<template>
  <section class="seller-panel" :aria-busy="busy">
    <PublicationSteps :step="2" />
    <h2>{{ t('seller.photos.title') }}</h2>
    <p class="seller-photo-intro">{{ t('seller.photos.intro') }}</p>
    <aside v-if="error" class="seller-error" role="alert">
      <i class="pi pi-exclamation-triangle" aria-hidden="true" />
      <div>
        <strong>{{ t('seller.photos.errorTitle') }}</strong>
        <p id="seller-photo-upload-error">{{ t('seller.photos.error') }}</p>
      </div>
    </aside>
    <div class="seller-photo-grid">
      <div v-for="(photo, index) in photos" :key="photo.id" class="seller-photo">
        <img :src="photo.src" :alt="photo.name" decoding="async" />
        <span
          v-if="photo.uploadState && photo.uploadState !== 'uploaded'"
          class="seller-photo-progress"
          role="status"
        >
          {{
            t(
              'seller.photos.' +
                (photo.uploadState === 'error' ? 'uploadFailed' : photo.uploadState),
            )
          }}
          <button
            v-if="photo.uploadState === 'error'"
            type="button"
            @click="emit('retry', photo.id)"
          >
            {{ t('market.retry') }}
          </button> </span
        ><span v-if="index === 0" class="preview-trust-badge"
          ><i class="pi pi-check" aria-hidden="true" />{{ t('seller.photos.cover') }}</span
        ><button
          v-else
          class="seller-photo-cover"
          type="button"
          :aria-label="t('seller.photos.setCover', { name: photo.name })"
          @click="cover(photo.id)"
        >
          {{ t('seller.photos.cover') }}</button
        ><button
          class="seller-photo-remove"
          type="button"
          :aria-label="t('seller.photos.remove', { name: photo.name })"
          @click="remove(photo.id)"
        >
          <i class="pi pi-times" aria-hidden="true" />
        </button>
      </div>
      <div class="seller-upload">
        <label for="seller-photos"
          ><i class="pi pi-upload" aria-hidden="true" /><span>{{ t('seller.photos.add') }}</span
          ><small id="seller-photo-help">{{ t('seller.photos.limits') }}</small></label
        ><input
          id="seller-photos"
          ref="fileInput"
          type="file"
          accept="image/jpeg,image/png"
          multiple
          :disabled="busy || full"
          :aria-label="t('seller.photos.choose')"
          :aria-invalid="error || missing"
          :aria-describedby="
            error
              ? 'seller-photo-upload-error seller-photo-help'
              : missing
                ? 'seller-photo-missing seller-photo-help'
                : 'seller-photo-help'
          "
          @change="selectFiles"
        />
      </div>
    </div>
    <p v-if="busy" role="status">{{ t('seller.photos.reading') }}</p>
    <p v-else-if="full" role="status">{{ t('seller.photos.full', { count: limit }) }}</p>
    <p v-if="missing" id="seller-photo-missing" class="seller-field-error" role="alert">
      {{ t('seller.errors.requiredPhotos') }}
    </p>
    <aside class="preview-safety">
      <i class="pi pi-shield" aria-hidden="true" />
      <div>
        <strong>{{ t('seller.photos.safetyTitle') }}</strong>
        <p>{{ t('seller.photos.safety') }}</p>
      </div>
    </aside>
    <div class="seller-form-actions">
      <Button
        severity="secondary"
        :label="t('seller.back')"
        :disabled="busy"
        @click="emit('back')"
      /><Button
        icon="pi pi-arrow-right"
        :label="t('seller.preview')"
        :disabled="busy"
        @click="emit('preview')"
      />
    </div>
  </section>
</template>
