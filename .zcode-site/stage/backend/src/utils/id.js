// ═══════════════════════════════════════════════════════════
// VideoTrack — Utilidades
// ═══════════════════════════════════════════════════════════

import {randomUUID} from 'node:crypto';

/** ID corto con prefijo legible (u_…, gen_…, mov_…, ref_…, job_…). */
export function uid(prefijo) {
  return `${prefijo}_${randomUUID().replaceAll('-', '').slice(0, 20)}`;
}

export function validarEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function recortar(texto, max = 90) {
  const t = String(texto ?? '').trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}
