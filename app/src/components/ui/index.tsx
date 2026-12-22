// ═══════════════════════════════════════════════════════════
// VideoTrack — Componentes UI base
// Boton · Campo · Tarjeta · Modal · Estado · Spinner · KPI · Vacia
// ═══════════════════════════════════════════════════════════

import {type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes, useEffect} from 'react';
import {X} from 'lucide-react';
import type {EstadoGeneracion} from '../../types';

/* ── Boton ─────────────────────────────────────────────── */
type Variante = 'primario' | 'secundario' | 'fantasma' | 'peligro' | 'exito';

interface PropsBoton extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante;
  cargando?: boolean;
  ancho?: boolean;
}

const ESTILOS: Record<Variante, string> = {
  primario: 'bg-acento text-white hover:bg-acento-suave active:scale-[0.98] shadow-lg shadow-acento/25',
  secundario: 'bg-superficie2 text-texto border border-borde hover:border-acento/60 active:scale-[0.98]',
  fantasma: 'bg-transparent text-texto2 hover:text-texto hover:bg-superficie2/60',
  peligro: 'bg-error/15 text-error border border-error/30 hover:bg-error/25',
  exito: 'bg-exito/15 text-exito border border-exito/30 hover:bg-exito/25',
};

export function Boton({variante = 'primario', cargando = false, ancho = false, className = '', children, disabled, ...resto}: PropsBoton) {
  return (
    <button
      disabled={disabled || cargando}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all
        disabled:cursor-not-allowed disabled:opacity-50 ${ESTILOS[variante]} ${ancho ? 'w-full' : ''} ${className}`}
      {...resto}
    >
      {cargando && <Spinner />}
      {children}
    </button>
  );
}

/* ── Spinner ───────────────────────────────────────────── */
export function Spinner({className = ''}: {className?: string}) {
  return (
    <span className={`animar-girar inline-block h-4 w-4 rounded-full border-2 border-current border-t-transparent ${className}`} />
  );
}

/* ── Campo (input) ─────────────────────────────────────── */
interface PropsCampo extends InputHTMLAttributes<HTMLInputElement> {
  etiqueta: string;
  error?: string;
}

export function Campo({etiqueta, error, className = '', ...resto}: PropsCampo) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold tracking-wide text-texto2">{etiqueta}</span>
      <input
        className={`w-full rounded-xl border bg-superficie2/70 px-3.5 py-2.5 text-sm text-texto placeholder:texto2/50 outline-none
          transition-colors focus:border-acento ${error ? 'border-error/60' : 'border-borde'} ${className}`}
        {...resto}
      />
      {error && <span className="mt-1 block text-xs text-error">{error}</span>}
    </label>
  );
}

/* ── AreaTexto (textarea) ──────────────────────────────── */
interface PropsArea extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  etiqueta: string;
  contador?: number;
}

export function AreaTexto({etiqueta, contador, className = '', ...resto}: PropsArea) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold tracking-wide text-texto2">{etiqueta}</span>
      <textarea
        className={`w-full resize-none rounded-xl border border-borde bg-superficie2/70 px-3.5 py-2.5 text-sm text-texto
          placeholder:texto2/50 outline-none transition-colors focus:border-acento ${className}`}
        {...resto}
      />
      {contador !== undefined && (
        <span className="mt-1 block text-right text-[11px] text-texto2/70">{contador}/2000</span>
      )}
    </label>
  );
}

/* ── Tarjeta ───────────────────────────────────────────── */
export function Tarjeta({children, className = '', onClick}: {children: ReactNode; className?: string; onClick?: () => void}) {
  const interactiva = Boolean(onClick);
  return (
    <div
      onClick={onClick}
      className={`rounded-2xl border border-borde bg-superficie p-4 ${interactiva ? 'cursor-pointer transition-all hover:border-acento/50 hover:bg-superficie2/60 active:scale-[0.99]' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

/* ── Modal ─────────────────────────────────────────────── */
export function Modal({abierto, titulo, onCerrar, children}: {abierto: boolean; titulo: string; onCerrar: () => void; children: ReactNode}) {
  useEffect(() => {
    if (!abierto) return;
    const escapar = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar(); };
    window.addEventListener('keydown', escapar);
    return () => window.removeEventListener('keydown', escapar);
  }, [abierto, onCerrar]);

  if (!abierto) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center" onClick={onCerrar}>
      <div
        className="animar-entrada max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-borde bg-superficie p-5 sm:rounded-2xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-bold">{titulo}</h3>
          <button onClick={onCerrar} className="rounded-lg p-1.5 text-texto2 hover:bg-superficie2 hover:text-texto" aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ── Estado (badge de generación) ──────────────────────── */
const ETIQUETAS: Record<EstadoGeneracion, {texto: string; clase: string}> = {
  encolado: {texto: 'Encolado', clase: 'bg-aviso/15 text-aviso border-aviso/30'},
  procesando: {texto: 'Procesando', clase: 'bg-acento2/15 text-acento2 border-acento2/30'},
  exitoso: {texto: 'Exitoso', clase: 'bg-exito/15 text-exito border-exito/30'},
  fallido: {texto: 'Fallido', clase: 'bg-error/15 text-error border-error/30'},
  cancelado: {texto: 'Cancelado', clase: 'bg-superficie2 text-texto2 border-borde'},
};

export function Estado({estado}: {estado: EstadoGeneracion}) {
  const e = ETIQUETAS[estado];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${e.clase}`}>
      {(estado === 'encolado' || estado === 'procesando') && <span className="animar-pulso h-1.5 w-1.5 rounded-full bg-current" />}
      {e.texto}
    </span>
  );
}

/* ── KPI (tarjeta métrica) ─────────────────────────────── */
export function KPI({icono, valor, etiqueta, acento = 'text-acento'}: {icono: ReactNode; valor: ReactNode; etiqueta: string; acento?: string}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-borde bg-superficie p-3.5">
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-superficie2 ${acento}`}>{icono}</div>
      <div className="min-w-0">
        <div className="truncate text-lg font-bold leading-tight">{valor}</div>
        <div className="truncate text-xs text-texto2">{etiqueta}</div>
      </div>
    </div>
  );
}

/* ── Vacia (estado vacío) ──────────────────────────────── */
export function Vacia({icono, titulo, texto, accion}: {icono: ReactNode; titulo: string; texto: string; accion?: ReactNode}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-borde/70 px-6 py-10 text-center">
      <div className="text-texto2/60">{icono}</div>
      <div className="text-sm font-semibold text-texto">{titulo}</div>
      <p className="max-w-xs text-xs leading-relaxed text-texto2">{texto}</p>
      {accion}
    </div>
  );
}
