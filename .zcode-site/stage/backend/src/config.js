// ═══════════════════════════════════════════════════════════
// VideoTrack — Configuración del backend
// Todas las variables se pueden sobrescribir por entorno (.env o process.env).
// NUNCA hardcodear claves de proveedores reales aquí: cuando se conecten
// (Replicate, BytePlus, fal), sus tokens vivirán SOLO en variables de
// entorno del servidor, nunca dentro de la app Android.
// ═══════════════════════════════════════════════════════════

import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function crearConfig(overrides = {}) {
  return {
    puerto: Number(process.env.PORT ?? 4000),
    // Secreto JWT: en producción definir JWT_SECRET. Si se usa el default
    // de desarrollo, el backend imprime una advertencia al arrancar.
    jwtSecret: process.env.JWT_SECRET ?? 'videotrack-dev-secret-cambiar',
    // Expiración del JWT: default generoso (90 días) para que la
    // sesión de la app NO se pierda cada semana (antes: 7d → el
    // usuario tenía que volver a entrar seguido). Si querés otra
    // duración, definí JWT_EXPIRA en el .env del servidor.
    tokenExpira: process.env.JWT_EXPIRA ?? '90d',
    dbPath: process.env.DB_PATH ?? path.join(__dirname, '..', 'data', 'videotrack.db'),
    uploadsDir: process.env.UPLOADS_DIR ?? path.join(__dirname, '..', 'uploads'),
    // Frontend web (dist de Vite): si está definido, el mismo servidor
    // entrega la app web además de la API (despliegue de un solo origen).
    frontendDir: process.env.FRONTEND_DIR ?? null,
    // Créditos de bienvenida para cada cuenta nueva (datos simulados).
    creditosBienvenida: Number(process.env.CREDITOS_BIENVENIDA ?? 100),
    // Proveedor simulado: tasa de fallo y tiempos de "generación".
    sim: {
      tasaFallo: Number(process.env.SIM_TASA_FALLO ?? 0.12),
      minMs: Number(process.env.SIM_MIN_MS ?? 4000),
      maxMs: Number(process.env.SIM_MAX_MS ?? 9000),
    },
    // Límites de subida de referencias (fotos/videos del usuario).
    subidaMaxMB: Number(process.env.SUBIDA_MAX_MB ?? 25),
    // Rate limit simple por IP (ventana de 60 s).
    rateLimitVentanaMs: 60_000,
    rateLimitMax: Number(process.env.RATE_LIMIT_MAX ?? 240),
    ...overrides,
  };
}
