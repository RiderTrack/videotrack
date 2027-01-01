// ═══════════════════════════════════════════════════════════
// VideoTrack — Capa de datos (SQLite nativo de Node, node:sqlite)
// Sin dependencias nativas externas: DatabaseSync viene incluido
// en Node >= 22.5. El esquema se migra automáticamente al arrancar.
// ═══════════════════════════════════════════════════════════

import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';

const ESQUEMA = `
CREATE TABLE IF NOT EXISTS usuarios (
  id            TEXT PRIMARY KEY,
  nombre        TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  rol           TEXT NOT NULL DEFAULT 'usuario' CHECK (rol IN ('usuario','admin')),
  saldo         INTEGER NOT NULL DEFAULT 0,
  creado_en     TEXT NOT NULL,
  actualizado_en TEXT NOT NULL
);

-- Libro mayor de créditos: TODO movimiento queda registrado.
-- Invariante: saldo(usuario) == SUM(movimientos.amount) del usuario.
CREATE TABLE IF NOT EXISTS movimientos (
  id            TEXT PRIMARY KEY,
  usuario_id    TEXT NOT NULL REFERENCES usuarios(id),
  tipo          TEXT NOT NULL CHECK (tipo IN ('recarga','consumo','reembolso','ajuste')),
  amount        INTEGER NOT NULL,             -- positivo acredita, negativo debita
  saldo_despues INTEGER NOT NULL,             -- snapshot para auditoría
  descripcion   TEXT,
  generacion_id TEXT,
  creado_en     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_mov_usuario ON movimientos(usuario_id, creado_en DESC);

-- Fotos/videos de referencia que el usuario sube para sus generaciones.
CREATE TABLE IF NOT EXISTS referencias (
  id         TEXT PRIMARY KEY,
  usuario_id TEXT NOT NULL REFERENCES usuarios(id),
  tipo       TEXT NOT NULL CHECK (tipo IN ('imagen','video')),
  archivo    TEXT NOT NULL,                   -- ruta relativa dentro de uploads/
  mime       TEXT NOT NULL,
  tamano     INTEGER NOT NULL,
  creado_en  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ref_usuario ON referencias(usuario_id);

-- Tokens de proveedores de IA (ej: Replicate). Se guardan acá cuando
-- el admin los conecta desde la app; el backend los carga al arrancar.
-- Nunca viajan al frontend: la API solo devuelve una máscara (r8_••••1234).
CREATE TABLE IF NOT EXISTS proveedores_tokens (
  proveedor_id    TEXT PRIMARY KEY,          -- ej: 'replicate'
  token           TEXT NOT NULL,
  cuenta          TEXT,                       -- username validado en el proveedor
  creado_en       TEXT NOT NULL,
  actualizado_en  TEXT NOT NULL
);

-- Generaciones (trabajos de video/imagen). El estado se persiste para
-- sobrevivir reinicios y poder reembolsar trabajos huérfanos.
CREATE TABLE IF NOT EXISTS generaciones (
  id              TEXT PRIMARY KEY,
  usuario_id      TEXT NOT NULL REFERENCES usuarios(id),
  tipo            TEXT NOT NULL CHECK (tipo IN ('video','imagen')),
  proveedor       TEXT NOT NULL,
  modelo          TEXT NOT NULL,
  params          TEXT NOT NULL,              -- JSON con prompt, modo, resolución, etc.
  estado          TEXT NOT NULL DEFAULT 'encolado'
                  CHECK (estado IN ('encolado','procesando','exitoso','fallido','cancelado')),
  creditos_costo  INTEGER NOT NULL,
  costo_usd       REAL,                       -- $ reales que cobró Replicate (si aplica)
  proveedor_job_id TEXT,
  error           TEXT,
  resultado       TEXT,                       -- JSON (poster, url, metadata)
  creado_en       TEXT NOT NULL,
  actualizado_en  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_gen_usuario ON generaciones(usuario_id, creado_en DESC);
CREATE INDEX IF NOT EXISTS idx_gen_estado ON generaciones(estado);
`;

export function crearDb(dbPath) {
  // ':memory:' para tests (aislamiento total por instancia).
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), {recursive: true});
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(ESQUEMA);
  // Migración suave: DBs creadas antes de la columna costo_usd (costo
  // real en dólares que cobró Replicate por cada generación).
  try {
    const columnas = db.prepare('PRAGMA table_info(generaciones)').all().map(c => c.name);
    if (!columnas.includes('costo_usd')) {
      db.exec('ALTER TABLE generaciones ADD COLUMN costo_usd REAL;');
    }
  } catch { /* esquema nuevo: ya viene la columna */ }
  return db;
}

export function ahoraISO() {
  return new Date().toISOString();
}
