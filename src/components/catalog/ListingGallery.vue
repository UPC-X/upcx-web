<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
const props = defineProps<{
  images: { src: string; alt: string; thumb?: string }[];
  title: string;
}>();
const photo = ref(0);
const { t } = useI18n();
watch(
  () => props.images,
  () => {
    photo.value = 0;
  },
);
</script>
<template>
  <div v-if="images.length" class="preview-gallery">
    <img
      class="preview-gallery__main"
      decoding="async"
      fetchpriority="high"
      :src="images[photo]?.src"
      :alt="images[photo]?.alt"
    />
    <div class="preview-gallery__thumbnails">
      <button
        v-for="(image, index) in images"
        :key="image.src + index"
        type="button"
        :aria-pressed="photo === index"
        :aria-label="t('preview.detail.photo', { number: index + 1, title })"
        @click="photo = index"
      >
        <img :src="image.thumb ?? image.src" alt="" loading="lazy" decoding="async" />
      </button>
    </div>
  </div>
</template>
