// ═══════════════════════════════════════════════════════════
// VideoTrack — Versión de la app
// Se inyecta al compilar desde package.json (version y versionCode).
// versionCode tiene que coincidir con android/app/build.gradle y
// subir +1 en cada release: con eso funciona el aviso de actualización.
// ═══════════════════════════════════════════════════════════

declare const __APP_VERSION__: string;
declare const __APP_VERSION_CODE__: string | number;

const codigoCrudo = Number(__APP_VERSION_CODE__);

export const VERSION_APP: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '1.1.0';
export const VERSION_CODE: number = Number.isFinite(codigoCrudo) ? codigoCrudo : 2;
