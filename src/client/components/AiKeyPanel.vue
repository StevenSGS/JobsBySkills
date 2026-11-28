<template>
  <div class="ai-key-panel">
    <button
      type="button"
      class="ai-key-trigger"
      :class="{ active: hasKey }"
      @click="toggle"
      :aria-expanded="open"
    >
      <span class="ai-key-dot" :class="{ on: hasKey }"></span>
      IA
    </button>

    <transition name="ai-fade">
      <div
      v-if="open"
      class="ai-key-dropdown"
      role="dialog"
      aria-label="Clave de IA"
      @click.stop
      @keydown.esc.stop="open = false"
    >
        <p class="ai-key-title">Clave de IA del visitante</p>
        <p class="ai-key-note">
          Sin clave funciona el análisis por habilidades. Con clave se añade la explicación redactada.
        </p>

        <label class="ai-key-label" for="ai-provider">Proveedor</label>
        <select id="ai-provider" v-model="form.provider" class="ai-key-input" @change="onProviderChange">
          <option v-for="p in providers" :key="p.id" :value="p.id">{{ p.label }}</option>
        </select>

        <label class="ai-key-label" for="ai-key">Clave</label>
        <input
          id="ai-key"
          v-model="form.key"
          class="ai-key-input"
          type="password"
          autocomplete="off"
          spellcheck="false"
          placeholder="sk-..."
        />

        <template v-if="form.provider === 'custom'">
          <label class="ai-key-label" for="ai-base">URL base</label>
          <input
            id="ai-base"
            v-model="form.base"
            class="ai-key-input"
            type="url"
            placeholder="https://mi-servidor/v1"
          />
        </template>

        <label class="ai-key-label" for="ai-model">Modelo (opcional)</label>
        <input
          id="ai-model"
          v-model="form.model"
          class="ai-key-input"
          type="text"
          placeholder="por defecto del proveedor"
        />

        <p v-if="error" class="ai-key-error">{{ error }}</p>
        <p v-if="saved" class="ai-key-saved">Clave guardada para esta pestaña.</p>

        <div class="ai-key-actions">
          <BaseButton type="primary" @click="save">Guardar</BaseButton>
          <BaseButton v-if="hasKey" type="secondary" @click="remove">Borrar clave</BaseButton>
        </div>

        <p class="ai-key-hint">
          La clave vive solo en esta pestaña (sessionStorage). Se envía por petición y no se guarda en el servidor.
        </p>
      </div>
    </transition>
  </div>
</template>

<script>
import BaseButton from './BaseButton.vue';
import aiStore from '../store/aiStore';
import client from '../api/client';

const FALLBACK_PROVIDERS = [
  { id: 'openai', label: 'OpenAI-compatible' },
  { id: 'openrouter', label: 'OpenRouter' },
  { id: 'anthropic', label: 'Anthropic' },
  { id: 'google', label: 'Google Gemini' },
  { id: 'custom', label: 'Custom base URL' },
];

// Mirrors the server rule: https everywhere, plain http only for a local server.
function isAcceptableBase(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:') return true;
    return url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  } catch {
    return false;
  }
}

export default {
  name: 'AiKeyPanel',
  components: { BaseButton },
  data() {
    return {
      open: false,
      providers: FALLBACK_PROVIDERS,
      form: {
        provider: aiStore.state.provider,
        key: aiStore.state.key,
        base: aiStore.state.base,
        model: aiStore.state.model,
      },
      error: '',
      saved: false,
    };
  },
  computed: {
    hasKey() {
      return Boolean(aiStore.state.key);
    },
  },
  mounted() {
    this.loadProviders();
    document.addEventListener('click', this.closeOnOutside);
    document.addEventListener('keydown', this.closeOnEscape);
  },
  beforeUnmount() {
    document.removeEventListener('click', this.closeOnOutside);
    document.removeEventListener('keydown', this.closeOnEscape);
  },
  methods: {
    async loadProviders() {
      try {
        const data = await client.get('/ai/providers', { auth: false });
        if (Array.isArray(data?.providers) && data.providers.length) {
          this.providers = data.providers;
        }
      } catch {
        this.providers = FALLBACK_PROVIDERS;
      }
    },
    toggle() {
      this.open = !this.open;
      if (this.open) {
        this.error = '';
        this.saved = false;
        this.form = {
          provider: aiStore.state.provider,
          key: aiStore.state.key,
          base: aiStore.state.base,
          model: aiStore.state.model,
        };
      }
    },
    closeOnOutside(event) {
      if (this.open && !this.$el.contains(event.target)) this.open = false;
    },
    closeOnEscape(event) {
      if (this.open && event.key === 'Escape') {
        this.open = false;
        this.$el.querySelector('.ai-key-trigger')?.focus();
      }
    },
    onProviderChange() {
      this.saved = false;
      if (this.form.provider !== 'custom') this.form.base = '';
    },
    save() {
      const key = (this.form.key || '').trim();
      const base = (this.form.base || '').trim();
      this.error = '';
      if (key && key.length < 8) {
        this.error = 'La clave parece demasiado corta.';
        return;
      }
      if (this.form.provider === 'custom' && key && !base) {
        this.error = 'Elige la URL base para el proveedor personalizado.';
        return;
      }
      if (base && !isAcceptableBase(base)) {
        this.error = 'La URL base debe usar https:// (solo localhost puede usar http://).';
        return;
      }
      aiStore.methods.save({
        provider: this.form.provider,
        key,
        base,
        model: this.form.model,
      });
      this.saved = true;
    },
    remove() {
      aiStore.methods.clear();
      this.form = { provider: 'openai', key: '', base: '', model: '' };
      this.saved = false;
      this.error = '';
    },
  },
};
</script>

<style scoped>
.ai-key-panel {
  position: relative;
}

.ai-key-trigger {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.5rem 0.85rem;
  border-radius: 8px;
  border: 1px solid var(--color-border);
  background: transparent;
  color: var(--color-text);
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
}

.ai-key-trigger:hover,
.ai-key-trigger.active {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.ai-key-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background-color: var(--color-border);
}

.ai-key-dot.on {
  background-color: #28a745;
}

.ai-key-dropdown {
  position: absolute;
  right: 0;
  top: calc(100% + 0.6rem);
  width: 320px;
  padding: 1rem;
  border-radius: 12px;
  border: 1px solid var(--color-border);
  background-color: var(--color-card-bg);
  color: var(--color-text);
  box-shadow: 0 10px 30px var(--color-card-shadow);
  z-index: 950;
}

.ai-key-title {
  font-weight: 600;
  margin-bottom: 0.25rem;
}

.ai-key-note {
  font-size: 0.8rem;
  opacity: 0.8;
  margin-bottom: 0.85rem;
}

.ai-key-label {
  display: block;
  font-size: 0.78rem;
  font-weight: 600;
  margin: 0.6rem 0 0.25rem;
  opacity: 0.85;
}

.ai-key-input {
  width: 100%;
  padding: 0.5rem 0.65rem;
  border-radius: 6px;
  border: 1px solid var(--color-border);
  background-color: var(--color-background);
  color: var(--color-text);
  font-size: 0.88rem;
}

.ai-key-input:focus {
  outline: none;
  border-color: var(--color-primary);
}

.ai-key-error {
  color: var(--color-error-text);
  font-size: 0.8rem;
  margin-top: 0.6rem;
}

.ai-key-saved {
  color: #28a745;
  font-size: 0.8rem;
  margin-top: 0.6rem;
}

.ai-key-actions {
  display: flex;
  gap: 0.5rem;
  margin-top: 0.9rem;
}

.ai-key-actions :deep(.button) {
  padding: 0.5rem 0.9rem;
  font-size: 0.85rem;
}

.ai-key-hint {
  font-size: 0.72rem;
  opacity: 0.6;
  margin-top: 0.75rem;
  line-height: 1.4;
}

.ai-fade-enter-active,
.ai-fade-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}

.ai-fade-enter-from,
.ai-fade-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
</style>
