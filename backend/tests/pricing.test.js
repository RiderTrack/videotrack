// Pruebas de la tabla de tarifas: proporcionalidad, multiplicadores
// por modo y consistencia del catálogo público.

import test from 'node:test';
import assert from 'node:assert/strict';
import {calcularCosto, catalogoPublico, listarModelos, buscarModelo} from '../src/providers/pricing.js';

test('costo de video proporcional a la duración', () => {
  const base5 = calcularCosto({tipo: 'video', modeloId: 'sim-seedance-flash', resolucion: '480p', duracion: 5, modo: 'texto'});
  const base10 = calcularCosto({tipo: 'video', modeloId: 'sim-seedance-flash', resolucion: '480p', duracion: 10, modo: 'texto'});
  const base15 = calcularCosto({tipo: 'video', modeloId: 'sim-seedance-flash', resolucion: '480p', duracion: 15, modo: 'texto'});
  assert.equal(base5, 25);   // 5 créditos/s
  assert.equal(base10, 50);
  assert.equal(base15, 75);
});

test('multiplicadores por modo: referencia 1.5x, plantilla 4x, imagen 1.2x', () => {
  const texto = calcularCosto({tipo: 'video', modeloId: 'sim-seedance-flash', resolucion: '720p', duracion: 10, modo: 'texto'});
  const referencia = calcularCosto({tipo: 'video', modeloId: 'sim-seedance-flash', resolucion: '720p', duracion: 10, modo: 'referencia'});
  const plantilla = calcularCosto({tipo: 'video', modeloId: 'sim-seedance-flash', resolucion: '720p', duracion: 10, modo: 'plantilla'});
  assert.equal(texto, 100);
  assert.equal(referencia, 150);
  assert.equal(plantilla, 400);
  const imgTexto = calcularCosto({tipo: 'imagen', modeloId: 'sim-seedream-4', resolucion: '1024x1024', modo: 'texto'});
  const imgReferencia = calcularCosto({tipo: 'imagen', modeloId: 'sim-seedream-4', resolucion: '1024x1024', modo: 'imagen'});
  assert.equal(imgTexto, 3);
  assert.equal(imgReferencia, Math.round(3 * 1.2));
});

test('el catálogo público expone precios coherentes', () => {
  const catalogo = catalogoPublico();
  assert.equal(catalogo.length, listarModelos().length);
  for (const m of catalogo) {
    assert.ok(m.costoBase >= 1, `${m.id} debe tener costo base positivo`);
    assert.ok(m.resoluciones.length > 0);
    assert.ok(m.modos.length > 0);
    const original = buscarModelo(m.id);
    assert.equal(original.tipo, m.tipo);
    assert.equal(original.nombre, m.nombre);
  }
});

test('resolución o modo no soportados → error 400', () => {
  assert.throws(() => calcularCosto({tipo: 'video', modeloId: 'sim-seedance-flash', resolucion: '1080p', duracion: 5}), /no soportada/);
  assert.throws(() => calcularCosto({tipo: 'video', modeloId: 'sim-seedance-fast', resolucion: '720p', duracion: 5, modo: 'plantilla'}), /no soportado/);
});
