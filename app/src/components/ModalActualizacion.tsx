// ═══════════════════════════════════════════════════════════
// VideoTrack — Modal de actualización disponible
// Tarjeta cinematográfica con las novedades de la versión y la
// descarga del APK (vía navegador del sistema).
// ═══════════════════════════════════════════════════════════

import {useState} from 'react';
import {ArrowDown, CheckCircle2, Download, Sparkles} from 'lucide-react';
import type {InfoActualizacion} from '../core/actualizaciones';
import {abrirDescargaApk, VERSION_APP} from '../core/actualizaciones';

interface Props {
  info: InfoActualizacion;
  onCerrar: () => void;
}

function notasEnLista(notas: string): string[] {
  return notas
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(l => /^[-*]\s+/.test(l))
    .map(l => l.replace(/^[-*]\s+/, ''))
    .filter(Boolean);
}

export default function ModalActualizacion({info, onCerrar}: Props) {
  const [descargaIniciada, setDescargaIniciada] = useState(false);
  const [error, setError] = useState(false);
  const novedades = notasEnLista(info.notas);

  const descargar = async () => {
    setError(false);
    try {
      await abrirDescargaApk(info.urlApk);
      setDescargaIniciada(true);
    } catch {
      setError(true);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-5 backdrop-blur-sm"
      onClick={onCerrar}
    >
      <div
        className="animar-modal-pop w-full max-w-sm overflow-hidden rounded-3xl border border-borde bg-superficie shadow-2xl shadow-black/60"
        onClick={e => e.stopPropagation()}
      >
        {/* Cabecera con brillo cinematográfico */}
        <div
          className="relative flex flex-col items-center px-6 pb-4 pt-7 text-center"
          style={{background: 'radial-gradient(320px 150px at 50% -25%, rgba(139, 92, 246, 0.35), transparent 70%)'}}
        >
          <div className="relative mb-3">
            <span className="animar-anillo absolute inset-0 rounded-2xl bg-acento/40" />
            <div className="animar-flotar relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-acento to-acento2 shadow-lg shadow-acento/30">
              <Download size={27} className="text-white" />
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-acento-suave">
            <Sparkles size={12} /> Actualización disponible
          </div>
          <h2 className="mt-1.5 text-xl font-bold">Versión {info.version}</h2>
          <p className="mt-1 text-xs leading-relaxed text-texto2">
            Tenés la <span className="font-semibold">v{VERSION_APP}</span> instalada — pasate a la nueva con un toque.
          </p>
        </div>

        {!descargaIniciada ? (
          <div className="px-6 pb-6">
            {novedades.length > 0 && (
              <div className="mb-4 rounded-2xl border border-borde/70 bg-superficie2/50 p-3.5">
                <div className="mb-2 text-[11px] font-bold tracking-wide text-texto2">NOVEDADES</div>
                <ul className="flex flex-col gap-2">
                  {novedades.map((n, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs leading-relaxed text-texto">
                      <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-exito" />
                      <span>{n}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <button
              onClick={descargar}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-acento to-acento2 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-acento/30 transition-all hover:opacity-95 active:scale-[0.98]"
            >
              <ArrowDown size={16} /> Descargar e instalar
            </button>
            {info.tamanoMb !== undefined && (
              <p className="mt-2 text-center text-[11px] text-texto2/70">APK de ~{info.tamanoMb} MB · se abre tu navegador</p>
            )}
            {error && <p className="mt-2 text-center text-[11px] text-error">No se pudo abrir el navegador. Tocá de nuevo.</p>}
            <button
              onClick={onCerrar}
              className="mt-3 w-full py-1 text-xs font-semibold text-texto2 transition-colors hover:text-texto"
            >
              Ahora no
            </button>
          </div>
        ) : (
          <div className="px-6 pb-6">
            <div className="rounded-2xl border border-borde/70 bg-superficie2/50 p-4">
              <ol className="flex flex-col gap-3 text-xs leading-relaxed text-texto">
                <li className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-acento/20 text-[10px] font-bold text-acento-suave">1</span>
                  Dejá que tu navegador termine de bajar el APK.
                </li>
                <li className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-acento/20 text-[10px] font-bold text-acento-suave">2</span>
                  Tocá la descarga y aceptá <span className="font-semibold">Instalar</span> (Android te puede pedir permiso una sola vez).
                </li>
                <li className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-acento/20 text-[10px] font-bold text-acento-suave">3</span>
                  Listo: la app queda actualizada sin perder tus datos ni tu sesión.
                </li>
              </ol>
            </div>
            <button
              onClick={descargar}
              className="mt-4 w-full py-2 text-xs font-semibold text-texto2 transition-colors hover:text-texto"
            >
              Volver a abrir la descarga
            </button>
            <button
              onClick={onCerrar}
              className="mt-1 w-full rounded-xl border border-borde bg-superficie2 px-4 py-2.5 text-sm font-semibold text-texto transition-all hover:border-acento/60 active:scale-[0.98]"
            >
              Entendido
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
