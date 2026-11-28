<template>
  <div class="load-state">
    <div v-if="loading" class="load-state-loading">
      <span class="load-state-spinner" aria-hidden="true"></span>
      <span>{{ loadingText || 'cargando...' }}</span>
    </div>
    <div v-else-if="error" class="load-state-error">
      <p>{{ error }}</p>
      <BaseButton v-if="retry" type="secondary" @click="$emit('retry')">Reintentar</BaseButton>
    </div>
  </div>
</template>

<script>
import BaseButton from './BaseButton.vue';

export default {
  name: 'LoadState',
  components: { BaseButton },
  props: {
    loading: { type: Boolean, default: false },
    error: { type: String, default: '' },
    loadingText: { type: String, default: '' },
    retry: { type: Boolean, default: false },
  },
  emits: ['retry'],
};
</script>

<style scoped>
.load-state-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  padding: 2.5rem 1rem;
  color: var(--color-text);
  opacity: 0.8;
}

.load-state-spinner {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 2px solid var(--color-border);
  border-top-color: var(--color-primary);
  animation: load-state-spin 0.8s linear infinite;
}

@keyframes load-state-spin {
  to { transform: rotate(360deg); }
}

.load-state-error {
  text-align: center;
  padding: 1.5rem;
  border: 1px solid var(--color-error-border);
  background-color: var(--color-error-bg);
  color: var(--color-error-text);
  border-radius: 8px;
  margin: 1rem 0;
}

.load-state-error p {
  margin-bottom: 0.75rem;
}
</style>
