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
  provider_auth_error: 'El proveedor de IA rechazó la clave. Revisa que sea la correcta para ese proveedor.',
  provider_timeout: 'El proveedor de IA tardó demasiado en responder.',
  provider_unreachable: 'No se pudo contactar al proveedor de IA.',
  invalid_base_url: 'La URL base de la IA no es válida (debe ser https).',
  unauthorized: 'Tu sesión expiró. Inicia sesión otra vez.',
  invalid_credentials: 'El correo o la contraseña no son correctos.',
  name_taken: 'Ya existe una empresa registrada con ese nombre.',
  invalid_email: 'Ese correo no tiene un formato válido.',
  invalid_field: 'Hay un dato del formulario que no es válido.',
  invalid_id: 'El identificador no es válido.',
  conflict: 'Ese registro ya existe.',
  payload_too_large: 'El contenido enviado es demasiado grande.',
  invalid_json: 'El contenido enviado no tiene el formato esperado.',
  internal_error: 'El servidor falló al responder. Inténtalo de nuevo.',
  unavailable: 'El servidor no está disponible ahora mismo. Vuelve a intentarlo en un momento.',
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
    } catch {
      throw new ApiError(
        'No hay conexión con el servidor. Comprueba tu red y vuelve a intentarlo.',
        0,
        'network',
      );
    }

    const session = response.headers.get('x-demo-session');
    if (session) writeSession(session);

    const data = await parse(response);

    if (!response.ok) {
      const code = data && data.error;
      // Only an authentication failure of our own API ends the session. A 401
      // relayed from an AI provider means the visitor's key is wrong, so logging
      // them out of the app over it would be a different and worse problem.
      const isOurAuthFailure = code === 'unauthorized' || code === 'account_gone';
      if (response.status === 401 && isOurAuthFailure && authStore.methods.getToken()) {
        authStore.methods.clearSession();
      }
      // A 5xx with no JSON body comes from the frontend proxy, not the API: the
      // backend is unreachable, which is a different thing to say than "it
      // failed to answer".
      const known = code && SERVER_MESSAGES[code];
      const unreachable = response.status >= 500 && !data;
      const message = known
        ? SERVER_MESSAGES[code]
        : unreachable
          ? SERVER_MESSAGES.unavailable
          : response.status >= 500
            ? SERVER_MESSAGES.internal_error
            : (data && data.message) || `Error ${response.status}`;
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
