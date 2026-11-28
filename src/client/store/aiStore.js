import { reactive } from 'vue';

const STORAGE_KEY = 'jbs-ai';
const DEFAULTS = { provider: 'openai', key: '', base: '', model: '' };

function read() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULTS, ...parsed, key: typeof parsed.key === 'string' ? parsed.key : '' };
  } catch {
    return { ...DEFAULTS };
  }
}

function persist(settings) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* the key stays in memory for this tab only */
  }
}

const state = reactive({ ...read() });

const methods = {
  load() {
    Object.assign(state, read());
  },

  save(next) {
    Object.assign(state, {
      provider: next.provider || 'openai',
      key: (next.key || '').trim(),
      base: (next.base || '').trim(),
      model: (next.model || '').trim(),
    });
    persist(state);
  },

  clear() {
    Object.assign(state, { ...DEFAULTS });
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* nothing else to clean */
    }
  },

  hasKey() {
    return state.key.length >= 8;
  },

  headers() {
    if (!methods.hasKey()) return {};
    const headers = { 'x-ai-key': state.key, 'x-ai-provider': state.provider };
    if (state.provider === 'custom' && state.base) headers['x-ai-base'] = state.base;
    if (state.model) headers['x-ai-model'] = state.model;
    return headers;
  },
};

export default { state, methods };
