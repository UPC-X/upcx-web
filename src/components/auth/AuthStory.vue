<script setup lang="ts">
import { useI18n } from 'vue-i18n';
const { t } = useI18n();
const keys = Array.from({ length: 30 }, (_, index) => ({
  x: 23 + (index % 5) * 13,
  y: 76 + Math.floor(index / 5) * 11,
  fill: index < 10 ? '#6e7c82' : index > 27 ? '#b46f51' : '#dbe0d7',
}));
</script>

<template>
  <aside class="auth-story" :aria-label="t('auth.storyLabel')">
    <p class="auth-story__eyebrow">{{ t('auth.storyEyebrow') }}</p>
    <h2>{{ t('auth.storyTitleFirst') }}<br />{{ t('auth.storyTitleLast') }}</h2>
    <p class="auth-story__description">{{ t('auth.storyDescription') }}</p>
    <div class="auth-story__art" aria-hidden="true">
      <svg viewBox="0 0 260 188" focusable="false">
        <rect width="260" height="188" rx="20" fill="#eee9de" />
        <ellipse cx="134" cy="163" rx="60" ry="8" fill="#ddd6c8" />
        <g transform="translate(79 12) rotate(-9 50 80)">
          <rect width="91" height="162" rx="17" fill="#293a41" transform="translate(2 4)" />
          <rect width="91" height="162" rx="17" fill="#43565d" />
          <rect x="13" y="14" width="65" height="40" rx="2" fill="#223840" />
          <rect x="18" y="18" width="55" height="31" fill="#b8c8a5" />
          <text x="46" y="29" text-anchor="middle" font-size="6" fill="#344235">128 × 3</text>
          <text x="64" y="43" text-anchor="end" font-size="14" fill="#344235">384</text>
          <text x="45" y="65" text-anchor="middle" font-size="4" fill="#abb5b6" letter-spacing="2">
            SCIENTIFIC
          </text>
          <rect
            v-for="(key, i) in keys"
            :key="i"
            :x="key.x - 10"
            :y="key.y"
            width="9"
            height="7"
            rx="1.5"
            :fill="key.fill"
          />
          <path d="M16 149 Q46 155 77 149" fill="none" stroke="#859093" stroke-width=".6" />
        </g>
      </svg>
    </div>
    <p class="auth-story__trust">
      <i class="pi pi-shield" aria-hidden="true" />{{ t('auth.storyTrust') }}
    </p>
  </aside>
</template>
