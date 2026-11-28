<template>
  <button
    :class="['button', typeClass, { 'is-disabled': disabled }]"
    :type="nativeType"
    :disabled="disabled"
    @click="$emit('click', $event)"
  >
    <slot></slot>
  </button>
</template>

<script>
export default {
  name: 'BaseButton',
  emits: ['click'],
  props: {
    type: {
      type: String,
      default: 'primary',
    },
    nativeType: {
      type: String,
      default: 'button',
    },
    disabled: {
      type: Boolean,
      default: false,
    },
  },
  computed: {
    typeClass() {
      return `button-${this.type}`;
    },
  },
};
</script>

<style scoped>
.button {
  padding: 0.7rem 1.4rem;
  border-radius: 8px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease;
  font-size: 0.95rem;
  line-height: 1.2;
  font-family: inherit;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  text-decoration: none;
  white-space: nowrap;
}

.button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.button-primary {
  background-color: var(--color-primary);
  color: #fff;
  border: 1px solid var(--color-primary);
}

.button-primary:hover:not(:disabled) {
  background-color: var(--color-primary-hover);
  border-color: var(--color-primary-hover);
}

.button-secondary {
  background-color: transparent;
  color: var(--color-text);
  border: 1px solid var(--color-border);
}

.button-secondary:hover:not(:disabled) {
  background-color: var(--color-background);
  border-color: var(--color-text);
}

.button-danger {
  background-color: transparent;
  color: #c0392b;
  border: 1px solid #c0392b;
}

.button-danger:hover:not(:disabled) {
  background-color: rgba(192, 57, 43, 0.1);
}

.button-text {
  background-color: transparent;
  color: var(--color-primary);
  border: none;
  padding: 0.5rem 1rem;
}

.button-text:hover:not(:disabled) {
  text-decoration: underline;
}
</style>
