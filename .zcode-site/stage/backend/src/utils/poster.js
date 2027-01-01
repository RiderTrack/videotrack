// ═══════════════════════════════════════════════════════════
// VideoTrack — Generador de pósters simulados (SVG)
// El proveedor simulado "entrega" estos SVG como resultado de cada
// generación: es lo que la app muestra en la vista previa. Cuando se
// conecten proveedores reales, el resultado será un MP4/PNG real y este
// módulo dejará de usarse (queda solo para desarrollo offline).
// ═══════════════════════════════════════════════════════════

import fs from 'node:fs';
import path from 'node:path';
import {recortar} from './id.js';

const PALETAS = [
  ['#1e1b4b', '#7c3aed', '#06b6d4'],
  ['#0f172a', '#4338ca', '#ec4899'],
  ['#111827', '#7c2d12', '#f59e0b'],
  ['#052e16', '#15803d', '#22d3ee'],
  ['#2a0a18', '#9d174d', '#a78bfa'],
];

function escaparXML(texto) {
  return String(texto ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/**
 * Genera un póster SVG único para una generación y lo guarda en
 * uploads/resultados/<id>.svg. Devuelve la ruta relativa servida
 * públicamente (p. ej. /archivos/resultados/gen_xxx.svg).
 */
export function generarPoster({id, prompt, tipo, modelo, duracion, resolucion}, uploadsDir) {
  const paleta = PALETAS[Math.floor(Math.random() * PALETAS.length)];
  const [c1, c2, c3] = paleta;
  const w = 1280, h = tipo === 'video' ? 720 : 720;
  const titulo = escaparXML(recortar(prompt, 60));
  const etiqueta = tipo === 'video' ? `VIDEO · ${duracion ?? 5}s · ${resolucion ?? '720p'}` : `IMAGEN · ${resolucion ?? '1024x1024'}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="fondo" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${c1}"/>
      <stop offset="0.55" stop-color="${c2}"/>
      <stop offset="1" stop-color="${c3}"/>
    </linearGradient>
    <radialGradient id="brillo" cx="0.3" cy="0.25" r="0.9">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.35"/>
      <stop offset="0.4" stop-color="#ffffff" stop-opacity="0.08"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#fondo)"/>
  <rect width="${w}" height="${h}" fill="url(#brillo)"/>
  <circle cx="${200 + Math.random() * 900}" cy="${150 + Math.random() * 400}" r="${180 + Math.random() * 160}" fill="#000000" opacity="0.18"/>
  <text x="48" y="84" font-family="sans-serif" font-size="26" fill="#ffffff" opacity="0.85" letter-spacing="6">VIDEOTRACK · RESULTADO SIMULADO</text>
  <text x="48" y="${h / 2}" font-family="sans-serif" font-size="46" font-weight="bold" fill="#ffffff">${titulo}</text>
  <text x="48" y="${h - 96}" font-family="sans-serif" font-size="28" fill="#ffffff" opacity="0.8">${etiqueta}</text>
  <text x="48" y="${h - 48}" font-family="sans-serif" font-size="22" fill="#ffffff" opacity="0.55">${escaparXML(modelo)}</text>
  <text x="${w - 48}" y="${h - 48}" text-anchor="end" font-family="sans-serif" font-size="22" fill="#ffffff" opacity="0.55">${id}</text>
</svg>`;

  const dir = path.join(uploadsDir, 'resultados');
  fs.mkdirSync(dir, {recursive: true});
  const archivo = path.join(dir, `${id}.svg`);
  fs.writeFileSync(archivo, svg, 'utf8');
  return `/archivos/resultados/${id}.svg`;
}
