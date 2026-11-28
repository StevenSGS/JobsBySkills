const STATUS_LABELS = {
  submitted: 'Enviada',
  reviewing: 'En revisión',
  interview: 'Entrevista',
  accepted: 'Aceptada',
  rejected: 'Rechazada',
  open: 'Abierta',
  closed: 'Cerrada',
  draft: 'Borrador',
};

const MODALITY_LABELS = {
  remote: 'Remoto',
  hybrid: 'Híbrido',
  onsite: 'Presencial',
};

const SENIORITY_LABELS = {
  junior: 'Junior',
  mid: 'Intermedio',
  senior: 'Senior',
};

export function statusLabel(status) {
  return STATUS_LABELS[status] || status || '—';
}

export function modalityLabel(modality) {
  return MODALITY_LABELS[modality] || modality || '';
}

export function seniorityLabel(seniority) {
  return SENIORITY_LABELS[seniority] || seniority || '';
}

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatSalary(min, max, currency) {
  const parse = (value) => {
    if (value === '' || value == null) return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  };
  const low = parse(min);
  const high = parse(max);
  if (low == null && high == null) return '';
  const unit = currency || 'USD';
  const fmt = (value) => `${unit === 'USD' ? '$' : ''}${value.toLocaleString('es-ES')}`;
  const suffix = unit === 'USD' ? '' : ` ${unit}`;
  if (low != null && high != null) return `${fmt(low)} – ${fmt(high)}${suffix}`;
  return `${fmt(low ?? high)}${suffix}`;
}

export function fullName(user) {
  if (!user) return '';
  const first = user.first_name ?? user.firstName ?? '';
  const last = user.last_name ?? user.lastName ?? '';
  return `${first} ${last}`.trim() || user.name || user.email || '';
}

// Only an absolute http(s) address is a link. Anything else (javascript:,
// data:, a bare host) is rendered as plain text by the caller, so a stored
// value cannot become a navigation target.
export function safeWebsite(value) {
  if (!value) return '';
  try {
    const url = new URL(value, window.location.origin);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}
