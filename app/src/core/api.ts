// ═══════════════════════════════════════════════════════════
// VideoTrack — Cliente HTTP de la API
// La URL del servidor se configura en Configuración (clave
// 'vt_servidor'); default para desarrollo web: localhost:4000.
// En el APK real (Capacitor) se apunta a la IP/red o dominio
// donde corra el backend.
// ═══════════════════════════════════════════════════════════

const CLAVE_SERVIDOR = 'vt_servidor';
const CLAVE_TOKEN = 'vt_token';

// URL por defecto del APK (Capacitor nativo): backend desplegado en la nube.
const SERVIDOR_NATIVO_DEFECTO = 'https://videotrack-bt5e.zai-ai.site';

export function urlServidor(): string {
  const guardada = localStorage.getItem(CLAVE_SERVIDOR);
  if (guardada) return guardada;
  // APK (Capacitor nativo): usar el servidor desplegado.
  const cap = (window as unknown as {Capacitor?: {isNativePlatform?: () => boolean}}).Capacitor;
  if (cap?.isNativePlatform?.()) return SERVIDOR_NATIVO_DEFECTO;
  // Web: en desarrollo local el backend corre en :4000; en el
  // despliegue (mismo origen que la página) se usa ese origen.
  const origen = window.location.origin;
  if (origen.startsWith('http://localhost') || origen.startsWith('http://127.')) {
    return 'http://localhost:4000';
  }
  return origen;
}

export function setUrlServidor(url: string) {
  localStorage.setItem(CLAVE_SERVIDOR, url.replace(/\/+$/, ''));
}

/** Resuelve rutas de archivos (/archivos/…) contra el servidor real.
 *  En el APK el origen de la página no es el backend: sin esto, pósters
 *  y MP4 no cargan. Rutas absolutas y data: pasan sin tocar. */
export function urlArchivo(ruta?: string | null): string | undefined {
  if (!ruta) return undefined;
  if (/^(https?:|data:|blob:)/.test(ruta)) return ruta;
  return `${urlServidor()}${ruta}`;
}

export function getToken(): string | null {
  return localStorage.getItem(CLAVE_TOKEN);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(CLAVE_TOKEN, token);
  else localStorage.removeItem(CLAVE_TOKEN);
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, mensaje: string) {
    super(mensaje);
    this.status = status;
  }
}

/** PING de conexión contra /api/salud. */
export async function probarServidor(url?: string): Promise<boolean> {
  try {
    const res = await fetch(`${url ?? urlServidor()}/api/salud`, {signal: AbortSignal.timeout(4000)});
    return res.ok;
  } catch {
    return false;
  }
}

interface OpcionesReq {
  metodo?: string;
  cuerpo?: unknown;
  auth?: boolean;
  form?: FormData;
}

/** Llamada genérica: inyecta JSON + token y normaliza errores. */
export async function api<T>(ruta: string, opciones: OpcionesReq = {}): Promise<T> {
  const {metodo = 'GET', cuerpo, auth = true, form} = opciones;
  const headers: Record<string, string> = {};
  const token = getToken();
  if (auth && token) headers.authorization = `Bearer ${token}`;
  if (cuerpo !== undefined && !form) headers['content-type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(`${urlServidor()}${ruta}`, {
      method: metodo,
      headers,
      body: form ?? (cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined),
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new ApiError(0, 'No se pudo conectar al servidor. Revisá la URL en Configuración.');
  }

  let datos: unknown = null;
  try {
    datos = await res.json();
  } catch {
    /* cuerpo vacío */
  }

  if (!res.ok) {
    const mensaje = (datos as {error?: string} | null)?.error ?? `Error ${res.status}`;
    throw new ApiError(res.status, mensaje);
  }
  return datos as T;
}
