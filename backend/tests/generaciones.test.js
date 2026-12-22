// Pruebas del flujo completo de generaciones: creación, cobro, polling,
// resultado, historial, reintento, cancelación, reembolso y recuperación
// de huérfanos.

import test from 'node:test';
import assert from 'node:assert/strict';
import {appDePrueba, levantar, registrar, esperarGeneracion} from './helpers.js';

const PAYLOAD = {tipo: 'video', modeloId: 'sim-seedance-flash', params: {prompt: 'un dragón sobrevolando Lima', resolucion: '720p', duracion: 5}};

test('flujo completo: crear → procesar → exitoso, con cobro exacto y poster', async () => {
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    const {token, usuario} = await registrar(cliente);
    const costoEsperado = 10 * 5; // flash 720p = 10 créditos/s × 5s
    const crea = await cliente.req('/api/generaciones', {metodo: 'POST', token, cuerpo: PAYLOAD});
    assert.equal(crea.status, 201);
    assert.equal(crea.datos.generacion.estado, 'procesando');
    assert.equal(crea.datos.generacion.creditosCosto, costoEsperado);

    const gen = await esperarGeneracion(cliente, token, crea.datos.generacion.id);
    assert.equal(gen.estado, 'exitoso');
    assert.ok(gen.resultado.poster.startsWith('/archivos/resultados/'), 'debe devolver poster');
    assert.equal(gen.resultado.duracion, 5);
    assert.equal(gen.resultado.resolucion, '720p');
    assert.equal(gen.resultado.simulado, true);

    // Cobro aplicado.
    const {datos} = await cliente.req('/api/creditos', {token});
    assert.equal(datos.saldo, usuario.saldo - costoEsperado);
    const consumo = datos.movimientos.find(m => m.tipo === 'consumo');
    assert.equal(consumo.amount, -costoEsperado);
    assert.equal(consumo.generacion_id, gen.id, 'consumo vinculado a la generación');
  } finally { await cerrar(); }
});

test('historial filtra por tipo y estado', async () => {
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    const {token} = await registrar(cliente);
    await esperarGeneracion(cliente, token,
      (await cliente.req('/api/generaciones', {metodo: 'POST', token, cuerpo: PAYLOAD})).datos.generacion.id);
    await esperarGeneracion(cliente, token,
      (await cliente.req('/api/generaciones', {metodo: 'POST', token, cuerpo: {
        tipo: 'imagen', modeloId: 'sim-seedream-4', params: {prompt: 'retrato futurista', resolucion: '1024x1024'},
      }})).datos.generacion.id);

    const todas = (await cliente.req('/api/generaciones', {token})).datos.generaciones;
    assert.equal(todas.length, 2);
    const videos = (await cliente.req('/api/generaciones?tipo=video', {token})).datos.generaciones;
    assert.equal(videos.length, 1);
    assert.equal(videos[0].tipo, 'video');
    const exitosas = (await cliente.req('/api/generaciones?estado=exitoso', {token})).datos.generaciones;
    assert.equal(exitosas.length, 2);
  } finally { await cerrar(); }
});

test('fallo del proveedor → estado fallido + reembolso automático e idempotente', async () => {
  const {app} = appDePrueba({sim: {tasaFallo: 1, minMs: 20, maxMs: 40}}); // falla SIEMPRE
  const {cliente, cerrar} = await levantar(app);
  try {
    const {token, usuario} = await registrar(cliente);
    const crea = await cliente.req('/api/generaciones', {metodo: 'POST', token, cuerpo: PAYLOAD});
    const gen = await esperarGeneracion(cliente, token, crea.datos.generacion.id);
    assert.equal(gen.estado, 'fallido');
    assert.ok(gen.error);

    // Reembolso exacto: el saldo vuelve al valor original.
    const {datos} = await cliente.req('/api/creditos', {token});
    assert.equal(datos.saldo, usuario.saldo, 'reembolso completo');
    const reembolsos = datos.movimientos.filter(m => m.tipo === 'reembolso');
    assert.equal(reembolsos.length, 1, 'un único reembolso (idempotente)');

    // Consultar de nuevo NO genera otro reembolso.
    await cliente.req(`/api/generaciones/${gen.id}`, {token});
    const {datos: datos2} = await cliente.req('/api/creditos', {token});
    assert.equal(datos2.movimientos.filter(m => m.tipo === 'reembolso').length, 1);
  } finally { await cerrar(); }
});

test('cancelar en curso → cancelado + reembolso', async () => {
  const {app} = appDePrueba({sim: {tasaFallo: 0, minMs: 4000, maxMs: 5000}}); // tarda
  const {cliente, cerrar} = await levantar(app);
  try {
    const {token, usuario} = await registrar(cliente);
    const crea = await cliente.req('/api/generaciones', {metodo: 'POST', token, cuerpo: PAYLOAD});
    const res = await cliente.req(`/api/generaciones/${crea.datos.generacion.id}/cancelar`, {metodo: 'POST', token});
    assert.equal(res.status, 200);
    assert.equal(res.datos.generacion.estado, 'cancelado');
    assert.equal(res.datos.saldo, usuario.saldo, 'reembolso por cancelación');
  } finally { await cerrar(); }
});

test('reintentar crea una generación nueva con los mismos parámetros', async () => {
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    const {token} = await registrar(cliente);
    const crea = await cliente.req('/api/generaciones', {metodo: 'POST', token, cuerpo: PAYLOAD});
    const gen1 = await esperarGeneracion(cliente, token, crea.datos.generacion.id);
    const reintento = await cliente.req(`/api/generaciones/${gen1.id}/reintentar`, {metodo: 'POST', token});
    assert.equal(reintento.status, 201);
    assert.notEqual(reintento.datos.generacion.id, gen1.id);
    assert.equal(reintento.datos.generacion.params.prompt, gen1.params.prompt);
    // Se cobró dos veces (dos consumos).
    const {datos} = await cliente.req('/api/creditos', {token});
    assert.equal(datos.movimientos.filter(m => m.tipo === 'consumo').length, 2);
  } finally { await cerrar(); }
});

test('parámetros inválidos → 400 antes de cobrar', async () => {
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    const {token} = await registrar(cliente);
    const casos = [
      {tipo: 'video', modeloId: 'sim-seedance-flash', params: {prompt: 'ab', resolucion: '720p', duracion: 5}},          // prompt corto
      {tipo: 'video', modeloId: 'sim-seedance-flash', params: {prompt: 'válido', resolucion: '4k', duracion: 5}},          // resolución inválida
      {tipo: 'video', modeloId: 'sim-seedance-flash', params: {prompt: 'válido', resolucion: '720p', duracion: 7}},        // duración inválida
      {tipo: 'video', modeloId: 'no-existe', params: {prompt: 'válido', resolucion: '720p', duracion: 5}},                 // modelo inexistente
      {tipo: 'video', modeloId: 'sim-seedream-4', params: {prompt: 'válido', resolucion: '1024x1024'}},                    // tipo incorrecto
    ];
    for (const cuerpo of casos) {
      const {status} = await cliente.req('/api/generaciones', {metodo: 'POST', token, cuerpo});
      assert.equal(status, 400, `debería rechazar ${JSON.stringify(cuerpo)}`);
    }
    const {datos} = await cliente.req('/api/creditos', {token});
    assert.equal(datos.movimientos.filter(m => m.tipo === 'consumo').length, 0, 'nada cobrado');
  } finally { await cerrar(); }
});

test('stats de admin reflejan usuarios, generaciones y créditos', async () => {
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    const {token} = await registrar(cliente, {email: 'admin3@test.com'});
    await registrar(cliente, {email: 'user3@test.com'});
    await esperarGeneracion(cliente, token,
      (await cliente.req('/api/generaciones', {metodo: 'POST', token, cuerpo: PAYLOAD})).datos.generacion.id);

    const {datos} = await cliente.req('/api/admin/stats', {token});
    assert.equal(datos.usuarios, 2);
    assert.equal(datos.generaciones.total, 1);
    assert.equal(datos.generaciones.exitosas, 1);
    assert.equal(datos.creditos.circulando, 200 - 50); // 2×100 bienvenida − consumo 50
  } finally { await cerrar(); }
});
