// ═══════════════════════════════════════════════════════════
// VideoTrack — Helpers de prueba
// Cada suite arma su propia app con DB en memoria y simulación rápida.
// ═══════════════════════════════════════════════════════════

import {crearApp} from '../src/server.js';

export function appDePrueba(extra = {}) {
  const {app, db, cola, registro, config} = crearApp({
    dbPath: ':memory:',
    jwtSecret: 'secreto-test',
    uploadsDir: '/tmp/videotrack-test-uploads',
    sim: {tasaFallo: 0, minMs: 30, maxMs: 80},
    ...extra,
  });
  return {app, db, cola, registro, config};
}

/** Levanta la app en un puerto efímero y devuelve cliente fetch + baseUrl. */
export async function levantar(app) {
  const servidor = await new Promise(resolve => {
    const s = app.listen(0, () => resolve(s));
  });
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const cliente = {
    base,
    async req(ruta, {metodo = 'GET', cuerpo, token} = {}) {
      const res = await fetch(base + ruta, {
        method: metodo,
        headers: {
          'content-type': 'application/json',
          ...(token ? {authorization: `Bearer ${token}`} : {}),
        },
        body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
      });
      let datos = null;
      try { datos = await res.json(); } catch { /* respuesta vacía */ }
      return {status: res.status, datos};
    },
  };
  return {servidor, cliente, cerrar: () => new Promise(r => servidor.close(r))};
}

/** Registra un usuario y devuelve {token, usuario}. */
export async function registrar(cliente, {nombre = 'Tester', email = 'tester@test.com', password = 'secreto123'} = {}) {
  const {status, datos} = await cliente.req('/api/auth/registro', {metodo: 'POST', cuerpo: {nombre, email, password}});
  if (status !== 201) throw new Error(`registro falló: ${status} ${JSON.stringify(datos)}`);
  return datos;
}

/** Espera (polling) a que la generación salga de encolado/procesando. */
export async function esperarGeneracion(cliente, token, id, {timeoutMs = 10_000} = {}) {
  const inicio = Date.now();
  for (;;) {
    const {datos} = await cliente.req(`/api/generaciones/${id}`, {token});
    const estado = datos.generacion.estado;
    if (['exitoso', 'fallido', 'cancelado'].includes(estado)) return datos.generacion;
    if (Date.now() - inicio > timeoutMs) throw new Error(`timeout esperando generación (estado: ${estado})`);
    await new Promise(r => setTimeout(r, 40));
  }
}
