// ═══════════════════════════════════════════════════════════
// VideoTrack — Entrada del backend
// Arranca el servidor, recupera generaciones huérfanas tras reinicios
// e imprime el banner de arranque.
// ═══════════════════════════════════════════════════════════

import {crearApp} from './server.js';
import {listarModelos} from './providers/pricing.js';

const {app, config, cola} = crearApp();

const servidor = app.listen(config.puerto, () => {
  const esDevSecret = config.jwtSecret === 'videotrack-dev-secret-cambiar';
  console.log('╔════════════════════════════════════════════════════╗');
  console.log('║  VIDEOTRACK BACKEND                                ║');
  console.log('╠════════════════════════════════════════════════════╣');
  console.log(`║  API:        http://localhost:${String(config.puerto).padEnd(18)}║`);
  console.log(`║  Salud:      /api/salud${' '.repeat(38)}║`);
  console.log(`║  Modelos:    ${String(listarModelos().length).padStart(2)} (${listarModelos().map(m => m.id.split('-').slice(1).join('-')).join(', ')})${' '.repeat(Math.max(0, 7))}║`);
  console.log(`║  Proveedor:  simulado (fallo ${Math.round(config.sim.tasaFallo * 100)}%)${' '.repeat(21)}║`);
  console.log(`║  Bienvenida: ${config.creditosBienvenida} créditos por cuenta nueva${' '.repeat(22)}║`);
  if (esDevSecret) {
    console.log('║  ⚠ JWT_SECRET por defecto — definirlo en producción ║');
  }
  console.log('╚════════════════════════════════════════════════════╝');

  // Recuperación: reembolsa trabajos que quedaron colgados por un reinicio.
  cola.recuperarHuerfanos().then(n => {
    if (n > 0) console.log(`♻ Recuperados ${n} trabajos huérfanos (reembolsados).`);
  }).catch(console.error);
});

for (const senal of ['SIGINT', 'SIGTERM']) {
  process.on(senal, () => {
    console.log(`\n${senal} recibido — cerrando…`);
    servidor.close(() => process.exit(0));
  });
}
