<script setup lang="ts">
import InputText from '@/components/ui/InputText.vue';

withDefaults(
  defineProps<{
    id: string;
    label: string;
    type?: string;
    autocomplete?: string;
    inputmode?: 'text' | 'email' | 'numeric';
    maxlength?: number;
    hint?: string;
    error?: string;
    disabled?: boolean;
  }>(),
  { type: 'text', hint: '', error: '', disabled: false },
);
const model = defineModel<string>({ required: true });
defineEmits<{ edit: [] }>();
</script>

<template>
  <div class="auth-field">
    <label :for="id">{{ label }}</label>
    <InputText
      :id="id"
      v-model="model"
      :name="id"
      :type="type"
      :autocomplete="autocomplete"
      :inputmode="inputmode"
      :maxlength="maxlength"
      :disabled="disabled"
      :invalid="!!error"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="error || hint ? id + '-help' : undefined"
      required
      @input="$emit('edit')"
    />
    <p
      v-if="error || hint"
      :id="id + '-help'"
      class="auth-field__help"
      :class="{ 'auth-field__help--error': error }"
    >
      {{ error || hint }}
    </p>
  </div>
</template>
