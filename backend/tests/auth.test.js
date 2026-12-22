// Pruebas de autenticación: registro, duplicados, login, /me, roles.

import test from 'node:test';
import assert from 'node:assert/strict';
import {appDePrueba, levantar, registrar} from './helpers.js';

test('registro crea la cuenta, acredita bienvenida y devuelve token', async () => {
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    const {token, usuario} = await registrar(cliente);
    assert.ok(token, 'debe devolver token');
    assert.equal(usuario.rol, 'admin', 'el primer usuario es admin');
    assert.equal(usuario.saldo, 100, 'créditos de bienvenida acreditados');
    // El movimiento quedó en el libro mayor.
    const {datos} = await cliente.req('/api/creditos', {token});
    assert.equal(datos.saldo, 100);
    assert.equal(datos.movimientos[0].tipo, 'recarga');
    assert.equal(datos.movimientos[0].amount, 100);
  } finally { await cerrar(); }
});

test('email duplicado → 409', async () => {
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    await registrar(cliente, {email: 'dup@test.com'});
    const {status, datos} = await cliente.req('/api/auth/registro', {
      metodo: 'POST', cuerpo: {nombre: 'Otro', email: 'dup@test.com', password: 'secreto123'},
    });
    assert.equal(status, 409);
    assert.ok(datos.error);
  } finally { await cerrar(); }
});

test('validaciones: email inválido, contraseña corta, nombre corto', async () => {
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    const casos = [
      {nombre: 'X', email: 'a@b.com', password: 'secreto123'},        // nombre corto
      {nombre: 'Ana', email: 'no-es-email', password: 'secreto123'},  // email inválido
      {nombre: 'Ana', email: 'a@b.com', password: '123'},             // password corta
    ];
    for (const cuerpo of casos) {
      const {status} = await cliente.req('/api/auth/registro', {metodo: 'POST', cuerpo});
      assert.equal(status, 400, `debería rechazar ${JSON.stringify(cuerpo)}`);
    }
  } finally { await cerrar(); }
});

test('login correcto y contraseña incorrecta', async () => {
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    await registrar(cliente, {email: 'ana@test.com', password: 'clave12345'});
    const ok = await cliente.req('/api/auth/login', {metodo: 'POST', cuerpo: {email: 'ana@test.com', password: 'clave12345'}});
    assert.equal(ok.status, 200);
    assert.ok(ok.datos.token);
    const mal = await cliente.req('/api/auth/login', {metodo: 'POST', cuerpo: {email: 'ana@test.com', password: 'otra cosa'}});
    assert.equal(mal.status, 401);
  } finally { await cerrar(); }
});

test('/me con token válido, sin token y con token basura', async () => {
  const {app} = appDePrueba();
  const {cliente, cerrar} = await levantar(app);
  try {
    const {token, usuario} = await registrar(cliente, {email: 'me@test.com'});
    const ok = await cliente.req('/api/auth/me', {token});
    assert.equal(ok.status, 200);
    assert.equal(ok.datos.usuario.id, usuario.id);
    const sin = await cliente.req('/api/auth/me');
    assert.equal(sin.status, 401);
    const basura = await cliente.req('/api/auth/me', {token: 'jwt-falsificado'});
    assert.equal(basura.status, 401);
  } finally { await cerrar(); }
});
