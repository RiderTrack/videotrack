// ═══════════════════════════════════════════════════════════
// VideoTrack — Adaptador Replicate (CONEXIÓN REAL)
//
// Genera video/imagen REALES con los modelos Seedance y Seedream
// de ByteDance publicados en Replicate. El token r8_… se valida al
// conectarse (GET /v1/account) y se persiste en la tabla
// proveedores_tokens; el backend lo carga al arrancar.
//
// Mapa de la API (verificado en la documentación pública):
//   GET    https://api.replicate.com/v1/account              (validar token)
//   POST   https://api.replicate.com/v1/models/{slug}/predictions
//   GET    https://api.replicate.com/v1/predictions/{id}     (polling)
//   DELETE https://api.replicate.com/v1/predictions/{id}     (cancelar)
//
// Modelos y tarifas reales (1 crédito = US$0.01, pueden cambiar):
//   · bytedance/seedance-2.6-flash  720p $0.1015/s · 1080p $0.2041/s
//   · bytedance/seedance-2.0        480p $0.08/s · 720p $0.18/s · 1080p $0.45/s
//   · bytedance/seedream-4           $0.03 por imagen
// ═══════════════════════════════════════════════════════════

import fs from 'node:fs';
import path from 'node:path';
import {ProviderAdapter, ProveedorNoConectadoError} from './adapter.js';
import {ApiError} from '../middleware/auth.js';
import {uid} from '../utils/id.js';

const API = 'https://api.replicate.com/v1';
const TIMEOUT_MS = 30_000;

// Modelo del catálogo → slug oficial en Replicate.
const SLUGS = {
  'rep-seedance-flash': 'bytedance/seedance-2.6-flash',
  'rep-seedance-pro': 'bytedance/seedance-2.0',
  'rep-seedream-4': 'bytedance/seedream-4',
};

/** Extensión según el Content-Type de la respuesta. */
function extensionPorTipo(mime) {
  if (mime?.includes('mp4')) return 'mp4';
  if (mime?.includes('png')) return 'png';
  if (mime?.includes('webp')) return 'webp';
  return 'jpg';
}

/** Extrae el porcentaje de avance de los logs de Replicate. */
function progresoDeLogs(logs) {
  const lineas = String(logs ?? '').split('\n');
  for (let i = lineas.length - 1; i >= 0; i -= 1) {
    const m = lineas[i].match(/(\d{1,3})%/);
    if (m) return Math.min(99, Number(m[1]));
  }
  return undefined;
}

/** Normaliza el output de Replicate: URL única o lista de URLs. */
function urlDeSalida(output) {
  if (typeof output === 'string' && output.startsWith('http')) return output;
  if (Array.isArray(output)) {
    const primera = output.find(o => typeof o === 'string' && o.startsWith('http'));
    if (primera) return primera;
  }
  return null;
}

export class ReplicateAdapter extends ProviderAdapter {
  /**
   * @param {{uploadsDir?: string, apiToken?: string|null, fetchImpl?: Function}} [opciones]
   */
  constructor({uploadsDir = 'uploads', apiToken = null, fetchImpl} = {}) {
    super();
    this.uploadsDir = uploadsDir;
    this.apiToken = apiToken ?? process.env.REPLICATE_API_TOKEN ?? null;
    this.cuenta = null;
    // Se resuelve en cada llamada (permite simular fetch en tests).
    this.fetchImpl = fetchImpl ?? null;
    // trabajoId → {semilla, tipo, duracion, resolucion} (para completar el
    // resultado al terminar; si el servidor se reinicia, se pierde y la
    // semilla se muestra como "—").
    this.meta = new Map();
    // trabajoId → resultado ya descargado (evita dobles descargas).
    this.completados = new Map();
  }

  get id() { return 'replicate'; }
  get nombre() { return 'Replicate · video real'; }
  get conectado() { return Boolean(this.apiToken); }
  get requerimiento() {
    return this.conectado
      ? `Conectado como ${this.cuenta ?? 'cuenta'}`
      : 'Pegar el token r8_… en Panel Admin → Proveedores';
  }

  /** Token enmascarado para mostrar en la UI (nunca el completo). */
  tokenEnmascarado() {
    if (!this.apiToken) return null;
    return `${this.apiToken.slice(0, 3)}••••${this.apiToken.slice(-4)}`;
  }

  /** Conecta un token ya validado (lo llama la ruta admin). */
  setToken(token, cuenta) {
    this.apiToken = token;
    this.cuenta = cuenta;
  }

  /** Desconecta el token (lo llama la ruta admin). */
  borrarToken() {
    this.apiToken = null;
    this.cuenta = null;
  }

  async _llamada(url, opciones = {}) {
    const fetchReal = this.fetchImpl ?? globalThis.fetch;
    let res;
    try {
      res = await fetchReal(url, {
        ...opciones,
        headers: {
          authorization: `Bearer ${this.apiToken}`,
          ...(opciones.headers ?? {}),
        },
        signal: opciones.signal ?? AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new ApiError(502, 'No se pudo contactar Replicate — revisá tu conexión a internet');
    }
    return res;
  }

  /**
   * Valida un token candidato contra la API de Replicate.
   * @returns {Promise<{cuenta: string}>} username de la cuenta
   * @throws ApiError 400 si el token es inválido o 502 si no hay red.
   */
  async validarToken(token) {
    const fetchReal = this.fetchImpl ?? globalThis.fetch;
    let res;
    try {
      res = await fetchReal(`${API}/account`, {
        headers: {authorization: `Bearer ${token}`},
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new ApiError(502, 'No se pudo contactar Replicate — probá de nuevo en un momento');
    }
    if (res.status === 401 || res.status === 403) {
      throw new ApiError(400, 'Token inválido: Replicate no lo reconoció. Copialo de nuevo de replicate.com/account/api-tokens');
    }
    if (!res.ok) {
      throw new ApiError(502, `Replicate respondió ${res.status} al validar el token`);
    }
    const datos = await res.json().catch(() => ({}));
    if (!datos.username) throw new ApiError(502, 'Replicate no devolvió la cuenta del token');
    return {cuenta: datos.username};
  }

  /** Construye el objeto `input` según modelo y modo. */
  _construirInput({tipo, params, archivosRefs}) {
    const input = {prompt: params.prompt};
    if (tipo === 'video') {
      input.duration = params.duracion ?? 5;
      input.resolution = params.resolucion;
      input.aspect_ratio = '16:9';
      input.generate_audio = true;
      if (params.modo === 'imagen' && archivosRefs.length > 0) {
        input.image = archivosRefs[0];            // primer cuadro
      } else if (params.modo === 'referencia' && archivosRefs.length > 0) {
        input.reference_images = archivosRefs.slice(0, 4); // la persona aparece
      }
    } else {
      // Seedream 4 (imagen): tamaño directo del catálogo.
      input.size = params.resolucion;
      if (params.modo === 'imagen' && archivosRefs.length > 0) {
        input.image = archivosRefs[0];            // editar la foto subida
      }
    }
    return input;
  }

  /** Lee las referencias del usuario y las convierte a data-URL. */
  _leerReferencias(rutas) {
    return (rutas ?? []).slice(0, 4).map(rutaRelativa => {
      const archivo = path.join(this.uploadsDir, rutaRelativa.replace(/^\/archivos\//, ''));
      const datos = fs.readFileSync(archivo);
      const mime = rutaRelativa.endsWith('.png') ? 'image/png' : 'image/jpeg';
      return `data:${mime};base64,${datos.toString('base64')}`;
    });
  }

  async crearTrabajo({tipo, modelo, params, rutasReferencias = []}) {
    if (!this.conectado) {
      throw new ProveedorNoConectadoError(this.id, 'pegá el token r8_… en Panel Admin → Proveedores');
    }
    const slug = SLUGS[modelo];
    if (!slug) throw new ApiError(400, `Este modelo no existe en Replicate: ${modelo}`);
    if (!params.prompt || String(params.prompt).trim().length < 3) {
      throw new ApiError(400, 'El prompt es obligatorio (mínimo 3 caracteres)');
    }
    const archivosRefs = this._leerReferencias(rutasReferencias);
    const semilla = Math.floor(Math.random() * 1_000_000);
    const input = this._construirInput({tipo, params, archivosRefs});
    input.seed = semilla;

    const res = await this._llamada(`${API}/models/${slug}/predictions`, {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({input}),
    });
    if (res.status === 401 || res.status === 403) {
      throw new ApiError(401, 'Tu token de Replicate dejó de ser válido — desconectalo y conectalo de nuevo');
    }
    if (res.status === 402) {
      throw new ApiError(402, 'Replicate dice que no tienes saldo — cargá crédito en replicate.com/account/billing');
    }
    if (!res.ok) {
      const detalle = await res.json().catch(() => ({}));
      throw new ApiError(502, detalle.detail || `Replicate rechazó el trabajo (${res.status})`);
    }
    const prediccion = await res.json();
    if (!prediccion?.id) throw new ApiError(502, 'Replicate no devolvió el id del trabajo');

    this.meta.set(prediccion.id, {semilla, tipo, duracion: params.duracion ?? 5, resolucion: params.resolucion});
    return {trabajoId: prediccion.id};
  }

  async consultarTrabajo(trabajoId) {
    // Resultado ya descargado en una consulta previa.
    if (this.completados.has(trabajoId)) {
      const previo = this.completados.get(trabajoId);
      return {estado: 'exitoso', progreso: 100, resultado: previo.resultado, ...(previo.costoUsd != null ? {costoUsd: previo.costoUsd} : {})};
    }
    if (!this.conectado) {
      return {estado: 'fallido', error: 'Replicate quedó desconectado (falta el token r8_) — se reembolsan los créditos'};
    }
    const res = await this._llamada(`${API}/predictions/${trabajoId}`);
    if (res.status === 404) return {estado: 'fallido', error: 'Replicate ya no recuerda este trabajo'};
    if (!res.ok) throw new ApiError(502, `Replicate respondió ${res.status} al consultar el trabajo`);
    const p = await res.json();
    const meta = this.meta.get(trabajoId) ?? {};

    if (p.status === 'succeeded') {
      const url = urlDeSalida(p.output);
      if (!url) return {estado: 'fallido', error: 'Replicate terminó pero no devolvió ningún archivo'};
      const resultado = await this._descargar(url, trabajoId, meta);
      // 💵 COSTO REAL: Replicate informa en `cost` los dólares que cobró
      // por ESTA predicción — es el número de verdad que se muestra en
      // la app ("te cobró $0.5075"), no una estimación.
      const costoUsd = typeof p.cost === 'number' && p.cost >= 0 ? p.cost : null;
      this.completados.set(trabajoId, {resultado, costoUsd});
      return {estado: 'exitoso', progreso: 100, resultado, ...(costoUsd != null ? {costoUsd} : {})};
    }
    if (p.status === 'failed') {
      return {estado: 'fallido', error: p.error || 'El modelo de Replicate falló al generar (se reembolsan los créditos)'};
    }
    if (p.status === 'canceled' || p.status === 'cancelled') {
      return {estado: 'cancelado'};
    }
    // starting | processing
    return {estado: 'procesando', progreso: progresoDeLogs(p.logs)};
  }

  async cancelarTrabajo(trabajoId) {
    if (!this.conectado) {
      throw new ProveedorNoConectadoError(this.id, 'sin token conectado');
    }
    const res = await this._llamada(`${API}/predictions/${trabajoId}`, {method: 'DELETE'});
    // 404 = ya terminó; Replicate responde 200 con la predicción cancelada.
    if (!res.ok && res.status !== 404) {
      throw new ApiError(502, `No se pudo cancelar en Replicate (${res.status})`);
    }
    return {estado: 'cancelado'};
  }

  /** Descarga el archivo entregado y lo guarda en uploads/resultados. */
  async _descargar(url, trabajoId, meta) {
    const fetchReal = this.fetchImpl ?? globalThis.fetch;
    let res;
    try {
      res = await fetchReal(url, {signal: AbortSignal.timeout(120_000)});
    } catch {
      throw new ApiError(502, 'No se pudo descargar el resultado desde Replicate');
    }
    if (!res.ok) throw new ApiError(502, `La descarga del resultado falló (${res.status})`);
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length < 1024) throw new ApiError(502, 'El resultado descargado está vacío');

    const ext = extensionPorTipo(res.headers.get('content-type'));
    const dir = path.join(this.uploadsDir, 'resultados');
    fs.mkdirSync(dir, {recursive: true});
    const nombre = `${uid('rep')}.${ext}`;
    fs.writeFileSync(path.join(dir, nombre), buffer);
    const ruta = `/archivos/resultados/${nombre}`;

    const esVideo = meta.tipo === 'video';
    return {
      poster: ruta,                       // para video: el mismo MP4 hace de poster
      ...(esVideo ? {video: ruta} : {}),
      formato: esVideo ? 'mp4' : ext,
      duracion: esVideo ? (meta.duracion ?? null) : null,
      resolucion: meta.resolucion ?? null,
      semilla: meta.semilla ?? null,
      simulado: false,
    };
  }
}
