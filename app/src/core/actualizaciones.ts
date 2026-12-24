// ═══════════════════════════════════════════════════════════
// VideoTrack — Sistema de auto-actualización
// Consulta el último release público del repositorio de
// VideoTrack en GitHub y lo compara con la versión instalada.
// Si hay una más nueva, la app muestra el aviso con las
// novedades y descarga el APK desde el navegador.
// ═══════════════════════════════════════════════════════════

import {Capacitor} from '@capacitor/core';
import {Browser} from '@capacitor/browser';

/** Versión instalada de la app (inyectada en build time). */
export const VERSION_APP: string = __APP_VERSION__;

// Repositorio público de VideoTrack: fuente de las actualizaciones.
const REPO_GITHUB = 'RiderTrack/videotrack';
const API_RELEASES = `https://api.github.com/repos/${REPO_GITHUB}/releases/latest`;

const CLAVE_DESCARTADA = 'vt_actualizacion_descartada';

export interface InfoActualizacion {
  version: string;
  notas: string;
  urlApk: string;
  tamanoMb?: number;
}

function limpiarVersion(v: string): string {
  return v.trim().replace(/^v/i, '').split('-')[0].split('+')[0];
}

/** >0 si `a` es más nueva que `b`; 0 si son iguales; <0 si es más vieja. */
export function compararVersiones(a: string, b: string): number {
  const pa = limpiarVersion(a).split('.').map(n => parseInt(n, 10) || 0);
  const pb = limpiarVersion(b).split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i += 1) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/** Consulta GitHub: devuelve la info si hay versión más nueva, o null. */
export async function verificarActualizacion(): Promise<InfoActualizacion | null> {
  try {
    const res = await fetch(API_RELEASES, {
      headers: {Accept: 'application/vnd.github+json'},
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const datos = await res.json() as {
      tag_name?: string;
      body?: string;
      assets?: Array<{name?: string; browser_download_url?: string; size?: number}>;
    };
    const version = limpiarVersion(datos.tag_name ?? '');
    if (!version || compararVersiones(version, VERSION_APP) <= 0) return null;
    const apk = (datos.assets ?? []).find(a => (a.name ?? '').toLowerCase().endsWith('.apk'));
    if (!apk?.browser_download_url) return null;
    return {
      version,
      notas: (datos.body ?? '').trim(),
      urlApk: apk.browser_download_url,
      tamanoMb: apk.size ? Math.max(1, Math.round(apk.size / 1024 / 1024)) : undefined,
    };
  } catch {
    return null; // sin internet o GitHub caído: no molestar
  }
}

export function actualizacionDescartada(version: string): boolean {
  return localStorage.getItem(CLAVE_DESCARTADA) === version;
}

export function descartarActualizacion(version: string): void {
  localStorage.setItem(CLAVE_DESCARTADA, version);
}

/** Abre la descarga del APK en el navegador del sistema. */
export async function abrirDescargaApk(url: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    try {
      await Browser.open({url, windowName: '_system'});
      return;
    } catch {
      // si el plugin falla, se intenta el open genérico
    }
  }
  window.open(url, '_blank');
}
