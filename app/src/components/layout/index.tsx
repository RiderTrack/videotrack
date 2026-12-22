// ═══════════════════════════════════════════════════════════
// VideoTrack — Layout: Header (con saldo vivo) + BottomNav
// ═══════════════════════════════════════════════════════════

import {Coins, Film, History, Home, Settings, Sparkles, Wallet} from 'lucide-react';
import type {ReactNode} from 'react';

export interface Pestaña {id: string; etiqueta: string; icono: ReactNode}

export const PESTANAS: Pestaña[] = [
  {id: 'inicio', etiqueta: 'Inicio', icono: <Home size={20} />},
  {id: 'crear', etiqueta: 'Crear', icono: <Sparkles size={20} />},
  {id: 'historial', etiqueta: 'Historial', icono: <History size={20} />},
  {id: 'creditos', etiqueta: 'Créditos', icono: <Wallet size={20} />},
  {id: 'perfil', etiqueta: 'Perfil', icono: <Settings size={20} />},
];

export function Header({
  titulo, saldo, onSaldo, atras, subtitulo,
}: {titulo: string; subtitulo?: string; saldo?: number | null; onSaldo?: () => void; atras?: () => void}) {
  return (
    <header className="sticky top-0 z-30 border-b border-borde/60 bg-fondo/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-lg items-center gap-3 px-4 pb-3 pt-4">
        {atras && (
          <button onClick={atras} className="-ml-1 rounded-lg p-1.5 text-texto2 hover:bg-superficie2 hover:text-texto" aria-label="Volver">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5" /><path d="m12 19-7-7 7-7" />
            </svg>
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold leading-tight">{titulo}</h1>
          {subtitulo && <p className="truncate text-xs text-texto2">{subtitulo}</p>}
        </div>
        {saldo !== undefined && saldo !== null && onSaldo && (
          <button
            onClick={onSaldo}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-acento/40 bg-acento/10 px-3 py-1.5 text-sm font-bold text-acento-suave transition-colors hover:bg-acento/20"
          >
            <Coins size={14} />
            {saldo}
          </button>
        )}
        {titulo === 'VideoTrack' && <Film size={22} className="shrink-0 text-acento" />}
      </div>
    </header>
  );
}

export function BottomNav({activa, onCambiar}: {activa: string; onCambiar: (id: string) => void}) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-borde/60 bg-fondo/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-lg">
        {PESTANAS.map(p => {
          const activo = p.id === activa;
          return (
            <button
              key={p.id}
              onClick={() => onCambiar(p.id)}
              className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold transition-colors ${
                activo ? 'text-acento' : 'text-texto2 hover:text-texto'
              }`}
            >
              <span className={`relative ${activo ? 'drop-shadow-[0_0_8px_rgba(139,92,246,0.6)]' : ''}`}>{p.icono}</span>
              {p.etiqueta}
              {activo && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-acento" />}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
