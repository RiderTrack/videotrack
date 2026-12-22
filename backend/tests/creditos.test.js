// Pruebas del sistema de créditos: recargas, libro mayor, ajustes admin,
// control de saldo insuficiente y bloqueo de admin para no-admins.

import test from 'node:test';
import assert from 'node:assert/strict';
import {appDePrueba, levantar, registrar} from './helpers.js';

test('recarga simulada acredita créditos + bono y queda en movimientos', async () => {
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    const {token, usuario} = await registrar(cliente);
    const res = await cliente.req('/api/creditos/recargar', {
      metodo: 'POST', token, cuerpo: {paqueteId: 'creador'},
    });
    assert.equal(res.status, 201);
    assert.equal(res.datos.acreditados, 550, '500 + bono 50');
    assert.equal(res.datos.saldo, usuario.saldo + 550);
    assert.equal(res.datos.simulado, true, 'deja claro que no hubo cobro real');

    const {datos} = await cliente.req('/api/creditos', {token});
    assert.equal(datos.saldo, usuario.saldo + 550);
    const recarga = datos.movimientos.find(m => m.tipo === 'recarga' && m.amount === 550);
    assert.ok(recarga, 'la recarga está en el libro mayor');
    assert.equal(recarga.saldo_despues, 100 + 550, 'snapshot de saldo correcto');
  } finally { await cerrar(); }
});

test('paquete inexistente → 400', async () => {
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    const {token} = await registrar(cliente);
    const res = await cliente.req('/api/creditos/recargar', {metodo: 'POST', token, cuerpo: {paqueteId: 'mega'}});
    assert.equal(res.status, 400);
  } finally { await cerrar(); }
});

test('saldo insuficiente bloquea la generación con 402', async () => {
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    const {token: tokenAdmin} = await registrar(cliente, {email: 'admin@test.com'}); // admin, saldo 100
    // Segundo usuario común con saldo a cero.
    const {token, usuario} = await registrar(cliente, {email: 'pobre@test.com'});
    await cliente.req(`/api/admin/usuarios/${usuario.id}/creditos`, {
      metodo: 'POST', token: tokenAdmin, cuerpo: {amount: -100, motivo: 'dejar en cero para probar'},
    });
    const res = await cliente.req('/api/generaciones', {
      metodo: 'POST', token,
      cuerpo: {tipo: 'video', modeloId: 'sim-seedance-pro', params: {prompt: 'ciudad de neón', resolucion: '1080p', duracion: 15}},
    });
    assert.equal(res.status, 402);
    assert.match(res.datos.error, /insuficientes/i);
    // El saldo siguió en 0 y no quedó consumo en el libro mayor.
    const {datos} = await cliente.req('/api/creditos', {token});
    assert.equal(datos.saldo, 0);
    assert.equal(datos.movimientos.filter(m => m.tipo === 'consumo').length, 0);
  } finally { await cerrar(); }
});

test('rutas admin bloqueadas para usuarios comunes (403)', async () => {
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    await registrar(cliente, {email: 'admin@test.com'});
    const {token} = await registrar(cliente, {email: 'comun@test.com'});
    for (const ruta of ['/api/admin/stats', '/api/admin/usuarios', '/api/admin/generaciones', '/api/admin/proveedores']) {
      const {status} = await cliente.req(ruta, {token});
      assert.equal(status, 403, `${ruta} debe exigir admin`);
    }
  } finally { await cerrar(); }
});

test('ajuste admin con entero inválido → 400', async () => {
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    const {token} = await registrar(cliente, {email: 'admin2@test.com'});
    const {usuario} = await registrar(cliente, {email: 'user2@test.com'});
    const res = await cliente.req(`/api/admin/usuarios/${usuario.id}/creditos`, {
      metodo: 'POST', token, cuerpo: {amount: 12.5, motivo: 'decimal'},
    });
    assert.equal(res.status, 400);
  } finally { await cerrar(); }
});
