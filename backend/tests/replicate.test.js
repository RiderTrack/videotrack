// Pruebas de la conexión REAL con Replicate: validar token, catálogo
// condicional, generación end-to-end (con fetch simulado), fallos con
// reembolso y desconexión. Ninguna prueba toca internet.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {appDePrueba, levantar, registrar, esperarGeneracion} from './helpers.js';

const TOKEN_OK = 'r8_' + 'a'.repeat(37) + 'wxyz'; // r8_…wxyz (40+)
const CUENTA = 'ridertech';

/** Instala un fetch simulado: las llamadas al servidor local pasan sin tocar. */
function instalarMock(handler) {
  const original = globalThis.fetch;
  globalThis.fetch = (url, opciones) => {
    const u = String(url);
    if (u.startsWith('http://127.0.0.1')) return original(url, opciones);
    return handler(u, opciones ?? {});
  };
  return () => { globalThis.fetch = original; };
}

/** Respuesta tipo Response para el fetch simulado. */
function respuesta(status, cuerpo, headers = {}) {
  const esTexto = typeof cuerpo === 'string' || cuerpo == null;
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {get: k => headers[k?.toLowerCase()] ?? null},
    json: async () => (typeof cuerpo === 'object' ? cuerpo : JSON.parse(cuerpo ?? '{}')),
    arrayBuffer: async () => (typeof cuerpo === 'object' ? Buffer.from('') : Buffer.from(cuerpo, 'latin1')),
  };
}

const MP4 = Buffer.alloc(2048, 7); // "video" falso de 2 KB

/** Instala un fetch simulado que responde según la URL y un guion. */
function simularFetch(guion) {
  const llamadas = [];
  const restaurar = instalarMock(async (u, opciones) => {
    const paso = llamadas.length;
    llamadas.push({url: u, metodo: opciones.method ?? 'GET', paso});
    if (u.includes('/v1/account')) return respuesta(200, {type: 'user', username: CUENTA});
    if (u.includes('/v1/models/') && u.includes('/predictions')) {
      return respuesta(201, {id: 'pred_123', status: 'starting'});
    }
    if (u.includes('/v1/predictions/pred_123')) {
      const estado = typeof guion === 'function' ? guion(paso) : guion;
      if (estado?.descargar) {
        // Replicate informa en `cost` los dólares REALES cobrados.
        return respuesta(200, {id: 'pred_123', status: 'succeeded', output: 'https://cdn.replicate.fake/video.mp4', cost: estado.costoUsd ?? 0.5});
      }
      return respuesta(200, {id: 'pred_123', status: estado.status, logs: estado.logs, error: estado.error});
    }
    if (u === 'https://cdn.replicate.fake/video.mp4') {
      return {
        ok: true, status: 200,
        headers: {get: k => (k === 'content-type' ? 'video/mp4' : null)},
        json: async () => ({}),
        arrayBuffer: async () => MP4,
      };
    }
    return respuesta(404, {detail: `ruta no simulada: ${u}`});
  });
  return {llamadas, restaurar};
}

/** Registra al usuario inicial (queda admin automáticamente). */
async function registrarAdmin(cliente) {
  return registrar(cliente, {nombre: 'Admin', email: 'admin@test.com', password: 'secreto123'});
}

test('conectar token r8_ válido: valida contra Replicate, persiste y enmascara', async () => {
  const sim = simularFetch();
  const {app, db} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    const {token} = await registrarAdmin(cliente);

    const res = await cliente.req('/api/admin/proveedores/replicate/token', {
      metodo: 'PUT', token, cuerpo: {token: TOKEN_OK},
    });
    assert.equal(res.status, 200);
    assert.equal(res.datos.conectado, true);
    assert.equal(res.datos.cuenta, CUENTA);
    assert.equal(res.datos.token, 'r8_••••wxyz', 'debe devolver solo la máscara');
    assert.ok(!JSON.stringify(res.datos).includes(TOKEN_OK), 'el token completo nunca viaja');

    // Quedó persistido en la base (sobrevive reinicios).
    const fila = db.prepare("SELECT token, cuenta FROM proveedores_tokens WHERE proveedor_id = 'replicate'").get();
    assert.equal(fila.token, TOKEN_OK);
    assert.equal(fila.cuenta, CUENTA);

    // El panel admin lo reporta conectado, con máscara y cuenta.
    const panel = (await cliente.req('/api/admin/proveedores', {token})).datos.proveedores;
    const rep = panel.find(p => p.id === 'replicate');
    assert.equal(rep.conectado, true);
    assert.equal(rep.cuenta, CUENTA);
    assert.equal(rep.token, 'r8_••••wxyz');
  } finally {
    await cerrar(); sim.restaurar();
  }
});

test('rechaza tokens que no empiezan con r8_ (ej: token de GitHub)', async () => {
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    const {token} = await registrarAdmin(cliente);
    const res = await cliente.req('/api/admin/proveedores/replicate/token', {
      metodo: 'PUT', token, cuerpo: {token: 'ghp_JOGXnoesunreplicatoken123456789'},
    });
    assert.equal(res.status, 400);
    assert.ok(res.datos.error.includes('r8_'));
  } finally { await cerrar(); }
});

test('token r8_ que Replicate no reconoce → 400 con mensaje claro', async () => {
  const restaurar = instalarMock(async () => respuesta(401, {detail: 'Invalid token'}));
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    const {token} = await registrarAdmin(cliente);
    const res = await cliente.req('/api/admin/proveedores/replicate/token', {
      metodo: 'PUT', token, cuerpo: {token: 'r8_invalido_invalido_invalid'},
    });
    assert.equal(res.status, 400);
    assert.ok(res.datos.error.includes('inválido'), `mensaje: ${res.datos.error}`);
  } finally { await cerrar(); restaurar(); }
});

test('catálogo: los modelos reales aparecen solo con Replicate conectado', async () => {
  const sim = simularFetch();
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    const {token} = await registrarAdmin(cliente);

    // Sin conectar: solo los 4 simulados.
    const antes = (await cliente.req('/api/generaciones/modelos', {token})).datos;
    assert.equal(antes.modelos.length, 4);
    assert.ok(antes.modelos.every(m => m.proveedor === 'simulado'));
    assert.ok(antes.proveedores.some(p => p.id === 'replicate' && !p.conectado));

    await cliente.req('/api/admin/proveedores/replicate/token', {metodo: 'PUT', token, cuerpo: {token: TOKEN_OK}});

    // Conectado: SOLO Seedance 2.6 Flash, Seedance 2.0 Pro y Seedream 4
    // (los simulados se ocultan: con token conectado, video real).
    const despues = (await cliente.req('/api/generaciones/modelos', {token})).datos;
    assert.equal(despues.modelos.length, 3);
    const reales = despues.modelos.filter(m => m.proveedor === 'replicate');
    assert.deepEqual(reales.map(m => m.id).sort(),
      ['rep-seedance-flash', 'rep-seedance-pro', 'rep-seedream-4']);
    assert.equal(reales.find(m => m.id === 'rep-seedance-flash').costoBase, 50); // 720p × 5s × 10 cr/s
    // Con el costo real en dólares alongside los créditos.
    assert.equal(reales.find(m => m.id === 'rep-seedance-flash').costoBaseUsd, 0.5);
    assert.equal(reales.find(m => m.id === 'rep-seedance-flash').esSimulado, false);
  } finally {
    await cerrar(); sim.restaurar();
  }
});

test('desconectar: borra el token, bloquea modelos reales y el trabajo en curso se reembolsa', async () => {
  const sim = simularFetch(() => ({status: 'processing'}));
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    const {token, usuario} = await registrarAdmin(cliente);
    await cliente.req('/api/admin/proveedores/replicate/token', {metodo: 'PUT', token, cuerpo: {token: TOKEN_OK}});

    // Trabajo real en curso…
    const crea = await cliente.req('/api/generaciones', {metodo: 'POST', token, cuerpo: {
      tipo: 'video', modeloId: 'rep-seedance-flash',
      params: {prompt: 'moto en el desierto', resolucion: '720p', duracion: 5, modo: 'texto'},
    }});
    assert.equal(crea.status, 201);

    // …y desconectamos a mitad de camino.
    const desconecta = await cliente.req('/api/admin/proveedores/replicate/token', {metodo: 'DELETE', token});
    assert.equal(desconecta.status, 200);
    assert.equal(desconecta.datos.conectado, false);

    const catalogo = (await cliente.req('/api/generaciones/modelos', {token})).datos;
    assert.ok(catalogo.modelos.every(m => m.proveedor === 'simulado'));

    // El siguiente refresco detecta la desconexión: falla + reembolso.
    const gen = await esperarGeneracion(cliente, token, crea.datos.generacion.id);
    assert.equal(gen.estado, 'fallido');
    assert.ok(gen.error.includes('desconectado'));
    const {datos} = await cliente.req('/api/creditos', {token});
    assert.equal(datos.saldo, usuario.saldo, 'reembolso completo tras desconectar');
  } finally {
    await cerrar(); sim.restaurar();
  }
});

test('generación real end-to-end: Seedance 2.6 Flash 720p 5s → MP4 + costo exacto', async () => {
  let consultas = 0;
  const sim = simularFetch(() => {
    consultas += 1;
    if (consultas <= 2) return {status: 'processing', logs: 'preparando…\n25% generado'};
    return {descargar: true};
  });
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    const {token, usuario} = await registrarAdmin(cliente);
    await cliente.req('/api/admin/proveedores/replicate/token', {metodo: 'PUT', token, cuerpo: {token: TOKEN_OK}});

    const crea = await cliente.req('/api/generaciones', {metodo: 'POST', token, cuerpo: {
      tipo: 'video', modeloId: 'rep-seedance-flash',
      params: {prompt: 'moto custom en el desierto al atardecer', resolucion: '720p', duracion: 5, modo: 'texto'},
    }});
    assert.equal(crea.status, 201);
    assert.equal(crea.datos.generacion.proveedor, 'replicate');
    assert.equal(crea.datos.generacion.creditosCosto, 50); // 10 cr/s × 5s

    const gen = await esperarGeneracion(cliente, token, crea.datos.generacion.id);
    assert.equal(gen.estado, 'exitoso');
    assert.ok(gen.resultado.video.endsWith('.mp4'), 'debe entregar un MP4');
    assert.equal(gen.resultado.poster, gen.resultado.video);
    assert.equal(gen.resultado.formato, 'mp4');
    assert.equal(gen.resultado.duracion, 5);
    assert.equal(gen.resultado.resolucion, '720p');
    assert.equal(gen.resultado.simulado, false);
    assert.ok(Number.isInteger(gen.resultado.semilla));
    // 💵 El costo REAL cobrado por Replicate queda registrado y visible.
    assert.equal(gen.costoUsd, 0.5);

    // El MP4 quedó guardado en el servidor.
    const archivo = `/tmp/videotrack-test-uploads${gen.resultado.video.replace('/archivos', '')}`;
    assert.ok(fs.existsSync(archivo), 'el MP4 debe existir en disco');
    assert.equal(fs.statSync(archivo).size, 2048);

    // Cobro exacto.
    const saldo = (await cliente.req('/api/creditos', {token})).datos.saldo;
    assert.equal(saldo, usuario.saldo - 50);

    // El POST a Replicate se hizo al modelo oficial con el input correcto.
    const post = sim.llamadas.find(l => l.metodo === 'POST');
    assert.ok(post.url.includes('/v1/models/bytedance/seedance-2.6-flash/predictions'));
  } finally {
    await cerrar(); sim.restaurar();
  }
});

test('modelo real sin token conectado → 400 y sin cobro', async () => {
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    const {token, usuario} = await registrarAdmin(cliente);
    const res = await cliente.req('/api/generaciones', {metodo: 'POST', token, cuerpo: {
      tipo: 'video', modeloId: 'rep-seedance-flash',
      params: {prompt: 'sin token no deberías poder', resolucion: '720p', duracion: 5, modo: 'texto'},
    }});
    assert.equal(res.status, 400);
    assert.ok(res.datos.error.includes('conectado'));
    const saldo = (await cliente.req('/api/creditos', {token})).datos.saldo;
    assert.equal(saldo, usuario.saldo, 'no se cobró nada');
  } finally { await cerrar(); }
});

test('predicción que falla en Replicate → fallido + reembolso automático', async () => {
  const restaurar = instalarMock(async u => {
    if (u.includes('/v1/account')) return respuesta(200, {username: CUENTA});
    if (u.includes('/v1/models/') && u.includes('/predictions')) return respuesta(201, {id: 'pred_123'});
    if (u.includes('/v1/predictions/pred_123')) {
      return respuesta(200, {id: 'pred_123', status: 'failed', error: 'NSFW detected'});
    }
    return respuesta(404, {});
  });
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    const {token, usuario} = await registrarAdmin(cliente);
    await cliente.req('/api/admin/proveedores/replicate/token', {metodo: 'PUT', token, cuerpo: {token: TOKEN_OK}});

    const crea = await cliente.req('/api/generaciones', {metodo: 'POST', token, cuerpo: {
      tipo: 'video', modeloId: 'rep-seedance-pro',
      params: {prompt: 'algo que va a fallar', resolucion: '480p', duracion: 5, modo: 'texto'},
    }});
    const gen = await esperarGeneracion(cliente, token, crea.datos.generacion.id);
    assert.equal(gen.estado, 'fallido');
    assert.ok(gen.error.includes('NSFW'));

    const {datos} = await cliente.req('/api/creditos', {token});
    assert.equal(datos.saldo, usuario.saldo, 'reembolso completo (8 cr/s × 5s = 40)');
    const reembolso = datos.movimientos.find(m => m.tipo === 'reembolso');
    assert.equal(reembolso.amount, 40);
  } finally {
    await cerrar(); restaurar();
  }
});

test('cancelar una predicción real → cancelado + reembolso', async () => {
  let cancelada = false;
  const llamadas = [];
  const restaurar = instalarMock(async (u, opciones) => {
    const metodo = opciones.method ?? 'GET';
    llamadas.push({u, metodo});
    if (u.includes('/v1/account')) return respuesta(200, {type: 'user', username: CUENTA});
    if (u.includes('/v1/models/') && u.includes('/predictions')) return respuesta(201, {id: 'pred_123'});
    if (u.includes('/v1/predictions/pred_123') && metodo === 'DELETE') {
      cancelada = true;
      return respuesta(200, {id: 'pred_123', status: 'canceled'});
    }
    if (u.includes('/v1/predictions/pred_123')) {
      return respuesta(200, {id: 'pred_123', status: cancelada ? 'canceled' : 'processing'});
    }
    return respuesta(404, {});
  });
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    const {token, usuario} = await registrarAdmin(cliente);
    await cliente.req('/api/admin/proveedores/replicate/token', {metodo: 'PUT', token, cuerpo: {token: TOKEN_OK}});

    const crea = await cliente.req('/api/generaciones', {metodo: 'POST', token, cuerpo: {
      tipo: 'video', modeloId: 'rep-seedance-flash',
      params: {prompt: 'cancelame porfa', resolucion: '720p', duracion: 5, modo: 'texto'},
    }});
    const cancela = await cliente.req(`/api/generaciones/${crea.datos.generacion.id}/cancelar`, {metodo: 'POST', token});
    assert.equal(cancela.status, 200);
    assert.equal(cancela.datos.generacion.estado, 'cancelado');

    assert.ok(llamadas.some(l => l.metodo === 'DELETE'), 'debe llamar a DELETE /v1/predictions/{id}');
    const {datos} = await cliente.req('/api/creditos', {token});
    assert.equal(datos.saldo, usuario.saldo, 'cancelar reembolsa');
  } finally {
    await cerrar(); restaurar();
  }
});

test('imagen real con Seedream 4 → costo fijo por imagen', async () => {
  let consultas = 0;
  const restaurar = instalarMock(async u => {
    if (u.includes('/v1/account')) return respuesta(200, {username: CUENTA});
    if (u.includes('/v1/models/') && u.includes('/predictions')) return respuesta(201, {id: 'pred_123'});
    if (u.includes('/v1/predictions/pred_123')) {
      consultas += 1;
      if (consultas >= 2) return respuesta(200, {id: 'pred_123', status: 'succeeded', output: 'https://cdn.replicate.fake/video.mp4'});
      return respuesta(200, {id: 'pred_123', status: 'processing'});
    }
    if (u === 'https://cdn.replicate.fake/video.mp4') {
      return {
        ok: true, status: 200,
        headers: {get: k => (k === 'content-type' ? 'image/jpeg' : null)},
        json: async () => ({}),
        arrayBuffer: async () => Buffer.alloc(2048, 3),
      };
    }
    return respuesta(404, {});
  });
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    const {token, usuario} = await registrarAdmin(cliente);
    await cliente.req('/api/admin/proveedores/replicate/token', {metodo: 'PUT', token, cuerpo: {token: TOKEN_OK}});

    const crea = await cliente.req('/api/generaciones', {metodo: 'POST', token, cuerpo: {
      tipo: 'imagen', modeloId: 'rep-seedream-4',
      params: {prompt: 'retrato neón violeta', resolucion: '1024x1024', modo: 'texto'},
    }});
    assert.equal(crea.datos.generacion.creditosCosto, 3); // $0.03 = 3 créditos
    const gen = await esperarGeneracion(cliente, token, crea.datos.generacion.id);
    assert.equal(gen.estado, 'exitoso');
    assert.ok(gen.resultado.poster.endsWith('.jpg'));
    assert.equal(gen.resultado.video, undefined, 'una imagen no tiene video');
    assert.equal(gen.resultado.simulado, false);

    const saldo = (await cliente.req('/api/creditos', {token})).datos.saldo;
    assert.equal(saldo, usuario.saldo - 3);
  } finally {
    await cerrar(); restaurar();
  }
});
