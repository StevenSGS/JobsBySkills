import { reactive } from 'vue';
import aiStore from '../store/aiStore';
import authStore from '../store/authStore';

const API_BASE = import.meta.env.VITE_API_BASE || '/api';
const SESSION_KEY = 'jbs-demo-session';
const SLOW_MS = 3000;

export const ui = reactive({ pending: 0, slow: 0 });

const memory = { session: null };

const SERVER_MESSAGES = {
  missing_key: 'Añade tu clave de IA para usar esta función.',
  already_applied: 'Ya te postulaste a esta oferta.',
  job_closed: 'Esta oferta ya no acepta postulaciones.',
  email_taken: 'Ese correo ya está registrado.',
  rate_limited: 'Demasiadas peticiones seguidas. Espera un momento.',
  not_found: 'No encontramos lo que buscabas.',
  provider_error: 'El proveedor de IA rechazó la petición. Revisa tu clave.',
  provider_timeout: 'El proveedor de IA tardó demasiado en responder.',
  provider_unreachable: 'No se pudo contactar al proveedor de IA.',
  invalid_base_url: 'La URL base de la IA no es válida (debe ser https).',
  unauthorized: 'Tu sesión expiró. Inicia sesión otra vez.',
  internal_error: 'El servidor falló al responder. Inténtalo de nuevo.',
};

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

function readSession() {
  try {
    return sessionStorage.getItem(SESSION_KEY);
  } catch {
    return memory.session;
  }
}

function writeSession(id) {
  memory.session = id;
  try {
    sessionStorage.setItem(SESSION_KEY, id);
  } catch {
    /* storage may be blocked; the in-memory value still works */
  }
}

export function sessionId() {
  let id = readSession();
  if (!id) {
    id = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) =>
        (c ^ (Math.random() * 16 >> c / 4)).toString(16));
    writeSession(id);
  }
  return id;
}

function buildHeaders(auth) {
  const headers = { 'x-demo-session': sessionId(), ...aiStore.methods.headers() };
  const token = authStore.methods.getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function parse(response) {
  const type = response.headers.get('content-type') || '';
  if (!type.includes('application/json')) {
    const text = await response.text();
    return text || null;
  }
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  ui.pending += 1;
  const timer = setTimeout(() => { ui.slow += 1; }, SLOW_MS);

  try {
    const headers = buildHeaders(auth);
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    let response;
    try {
      response = await fetch(`${API_BASE}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (cause) {
      throw new ApiError(
        `No hay conexión con el servidor (${cause?.message || 'error de red'}). Inténtalo de nuevo.`,
        0,
        'network',
      );
    }

    const session = response.headers.get('x-demo-session');
    if (session) writeSession(session);

    const data = await parse(response);

    if (!response.ok) {
      const code = data && data.error;
      if (response.status === 401) authStore.methods.clearSession();
      const message = response.status >= 500
        ? SERVER_MESSAGES.internal_error
        : SERVER_MESSAGES[code] || (data && data.message) || `Error ${response.status}`;
      throw new ApiError(message, response.status, code);
    }

    return data;
  } finally {
    clearTimeout(timer);
    ui.pending = Math.max(0, ui.pending - 1);
    if (ui.pending === 0) ui.slow = 0;
  }
}

export const get = (path, options) => request(path, { ...options, method: 'GET' });
export const post = (path, body, options) => request(path, { ...options, method: 'POST', body });
export const patch = (path, body, options) => request(path, { ...options, method: 'PATCH', body });
export const put = (path, body, options) => request(path, { ...options, method: 'PUT', body });

export default { get, post, patch, put, sessionId, ui, ApiError };
