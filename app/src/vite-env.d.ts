/// <reference types="vite/client" />

// Versión de la app inyectada en build time desde package.json
// (ver `define` en vite.config.ts). La usa el sistema de
// auto-actualización para comparar con el último release.
declare const __APP_VERSION__: string;
