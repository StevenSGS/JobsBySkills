<template>
  <transition name="cold-fade">
    <div v-if="visible" class="cold-start" role="status">
      <strong>El servidor está despertando.</strong>
      La primera petición puede tardar hasta un minuto. Es normal en la demo gratuita.
    </div>
  </transition>
</template>

<script setup>
import { ref, watch } from 'vue';
import { ui } from '../api/client';

const visible = ref(false);
let hideTimer = null;

watch(() => ui.slow, (slow) => {
  if (slow > 0) {
    clearTimeout(hideTimer);
    visible.value = true;
    return;
  }
  hideTimer = setTimeout(() => { visible.value = false; }, 1500);
});
</script>

<style scoped>
.cold-start {
  position: fixed;
  left: 50%;
  bottom: 1.5rem;
  transform: translateX(-50%);
  max-width: 520px;
  width: calc(100% - 2rem);
  padding: 0.9rem 1.2rem;
  border-radius: 10px;
  border: 1px solid var(--color-border);
  background-color: var(--color-card-bg);
  color: var(--color-text);
  box-shadow: 0 6px 20px var(--color-card-shadow);
  font-size: 0.92rem;
  line-height: 1.5;
  z-index: 900;
}

.cold-start strong {
  display: block;
  margin-bottom: 0.15rem;
}

.cold-fade-enter-active,
.cold-fade-leave-active {
  transition: opacity 0.3s ease, transform 0.3s ease;
}

.cold-fade-enter-from,
.cold-fade-leave-to {
  opacity: 0;
  transform: translate(-50%, 8px);
}
</style>
