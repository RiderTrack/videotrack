# VideoTrack

App Android/Web para generar videos con IA: subis referencias (fotos/videos), gastas **creditos**, encargas generaciones y seguis la **cola de trabajos** en tiempo real hasta descargar el resultado. Incluye historial, recargas, panel de administracion y modo **proveedor simulado** para desarrollo sin costo (con adaptadores listos para Replicate, BytePlus y fal).

Familia Track - nacida del esqueleto TrackStack: React 19 + Vite 6 + TypeScript + Tailwind 4 + Capacitor 6.

## Estructura

| Ruta | Contenido |
| --- | --- |
| `app/` | App React (web) y proyecto Android generado por Capacitor |
| `app/android/` | Proyecto Gradle nativo + herramientas del repo |
| `backend/` | API Node.js/Express con SQLite (`node:sqlite`), JWT y tests |

## Requisitos

- **Node.js >= 22.5** (el backend usa `node:sqlite`)
- **Python 3** - solo para restaurar los binarios del proyecto Android (un comando, una vez)
- Para compilar el APK: **JDK 17+** y **Android SDK** (API 34+)

## Backend (API)

```bash
cd backend
npm install

# Opcional: configurar entorno
cp .env.example .env   # editar JWT_SECRET (obligatorio en produccion)
npm run dev            # http://localhost:4000
```

> `.env` no se carga solo: usar `node --env-file=.env src/index.js` o exportar las variables.

Tests (base de datos en memoria, sin estado):

```bash
npm test
```

Grupos de endpoints: `/api/auth` (registro/login), `/api/usuarios`, `/api/creditos`, `/api/generaciones` (cola + resultados), `/api/referencias` (subida de archivos), `/api/admin`.

## App web

```bash
cd app
npm install
npm run dev      # http://localhost:3320
npm run build    # genera dist/
```

La app permite configurar la URL del servidor (pantalla de bienvenida y Configuracion).

## APK Android

```bash
cd app
npm run build
npx cap sync android

# Restaurar binarios (iconos, splash, gradle-wrapper.jar) - una sola vez
python3 android/herramientas/restaurar-binarios.py

cd android
./gradlew assembleDebug
# APK resultante: app/build/outputs/apk/debug/app-debug.apk
```

### APK firmado (release)

El repositorio **no incluye** el keystore ni sus claves (por seguridad). Para firmar:

1. Conseguir `videotrack.keystore` y su clave (se entregan aparte junto al APK v1.0).
2. Ubicarlo en `videotrack/firma/` (fuera del repo) o ajustar la ruta.
3. `cp android/keystore.properties.example android/keystore.properties` y completar las claves.
4. `./gradlew assembleRelease`

### Por que un restaurador de binarios

Los PNG (iconos y splash) y `gradle-wrapper.jar` viajan en el repo codificados en base64 (`app/android/herramientas/binarios/`) con verificacion SHA-256 por archivo, para que un solo comando los deje exactos en su lugar tras clonar.

## Actualizaciones automáticas

Desde la **v1.1.0** la app se actualiza sola:

- Al abrirla, consulta en silencio el último release público de este repositorio (`releases/latest`).
- Si hay una versión más nueva, muestra una tarjeta con las novedades y un botón de descarga.
- El botón abre el APK del release en el navegador; Android lo instala encima sin perder datos (misma firma).
- También se puede buscar manualmente desde **Configuración → Actualización de la app**.

Para publicar una versión nueva: subir `version` en `app/package.json` y `versionCode`/`versionName` en `app/android/app/build.gradle`, compilar y crear un release con el APK adjunto.

## Video real con Replicate

Desde la **v1.2.0** la app genera video/imagen REALES:

- En **Panel Admin → Proveedores** se pega el token `r8_…` de Replicate: se valida al instante contra la API y queda guardado en la tabla `proveedores_tokens` (sobrevive reinicios). El token completo nunca vuelve a la app: solo una máscara `r8_••••1234`.
- Con Replicate conectado aparecen en **Crear** los modelos reales: Seedance 2.6 Flash, Seedance 2.0 Pro y Seedream 4 (ByteDance), con precios en créditos equivalentes al costo real por segundo.
- Los MP4/JPG resultantes se guardan en el servidor (`uploads/resultados/`) y la app los reproduce integrados.
- Si el proveedor falla, cancela o queda desconectado, los créditos se reembolsan solos.

También se puede precargar el token con la variable de entorno `REPLICATE_API_TOKEN` (opcional; el guardado desde la app tiene prioridad).

## APKs oficiales

| Versión | Archivo | SHA-256 |
| --- | --- | --- |
| 1.2.0 | `videotrack-v1.2.0.apk` | `73b047c5f3581faa1c46798b60ebd70c972a21fc9d47f006402492d584078f67` |
| 1.1.0 | `videotrack-v1.1.0.apk` | `1928536d4f3a557df485ad820d4483330f802cf60c6a6590981217e5a1c27c5f` |
| 1.0 | `videotrack-v1.0.apk` | `51961c81d5ac478271e172c84d5921bb70e06983ee535e11575ba29378d61317` |

Firma: esquemas v1 + v2/v3, keystore propio (`videotrack`, alias `videotrack`). Cada versión se instala encima de la anterior sin desinstalar (mismo certificado).

## Seguridad

- `.env`, `keystore.properties` y `*.keystore` estan ignorados: **nunca** al repo.
- El secreto JWT vive solo en el servidor (ver `backend/.env.example`).
- El token de Replicate se guarda SOLO en el servidor (tabla `proveedores_tokens`): la app nunca lo ve completo ni lo incluye en el APK.
