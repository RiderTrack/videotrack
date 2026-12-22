// ═══════════════════════════════════════════════════════════
// VideoTrack — Vista: Créditos (saldo + libro mayor)
// ═══════════════════════════════════════════════════════════

import {ArrowDownLeft, ArrowUpRight, Coins, Plus, RefreshCw, Undo2, Wallet} from 'lucide-react';
import {useNav} from '../App';
import {useCreditos} from '../core/creditos';
import {Header} from '../components/layout';
import {Boton, Tarjeta} from '../components/ui';
import type {TipoMovimiento} from '../types';

const ICONOS: Record<TipoMovimiento, typeof Coins> = {
  recarga: ArrowDownLeft,
  consumo: ArrowUpRight,
  reembolso: Undo2,
  ajuste: Coins,
};

const COLORES: Record<TipoMovimiento, string> = {
  recarga: 'text-exito bg-exito/12',
  consumo: 'text-acento-suave bg-acento/12',
  reembolso: 'text-aviso bg-aviso/12',
  ajuste: 'text-texto2 bg-superficie2',
};

function fechaCorta(iso: string): string {
  return new Date(iso).toLocaleString('es-PE', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'});
}

export default function Creditos() {
  const {ir} = useNav();
  const {saldo, movimientos, refrescar} = useCreditos();

  return (
    <div>
      <Header titulo="Créditos" subtitulo="Saldo y movimientos" saldo={saldo} onSaldo={() => refrescar()} />

      <div className="px-4 pt-4">
        {/* Saldo */}
        <div className="relative overflow-hidden rounded-2xl border border-acento/30 bg-gradient-to-br from-acento/15 via-superficie to-superficie p-5">
          <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-acento/20 blur-2xl" />
          <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-texto2">
            <Wallet size={14} /> SALDO DISPONIBLE
          </div>
          <div className="mt-2 flex items-end gap-2">
            <span className="text-4xl font-extrabold tracking-tight text-acento-suave">{saldo ?? '…'}</span>
            <span className="pb-1 text-sm text-texto2">créditos</span>
          </div>
          <p className="mt-1 text-[11px] text-texto2">1 crédito ≈ US$0.01 de referencia</p>
          <div className="mt-4 flex gap-2">
            <Boton onClick={() => ir('recargar')}><Plus size={16} /> Recargar</Boton>
            <Boton variante="secundario" onClick={() => refrescar()}><RefreshCw size={16} /> Actualizar</Boton>
          </div>
        </div>

        {/* Movimientos */}
        <h2 className="mb-2 mt-6 text-sm font-bold">Movimientos</h2>
        {movimientos.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-borde/70 py-8 text-center text-xs text-texto2">
            Todavía no hay movimientos.
          </p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {movimientos.map(m => {
              const Icono = ICONOS[m.tipo];
              const positivo = m.amount > 0;
              return (
                <Tarjeta key={m.id} className="!p-3">
                  <div className="flex items-center gap-3">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${COLORES[m.tipo]}`}>
                      <Icono size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold capitalize">{m.tipo}</p>
                      <p className="truncate text-[11px] text-texto2" title={m.descripcion ?? ''}>{m.descripcion}</p>
                    </div>
                    <div className="text-right">
                      <div className={`text-sm font-bold ${positivo ? 'text-exito' : 'text-texto'}`}>
                        {positivo ? '+' : ''}{m.amount}
                      </div>
                      <div className="text-[10px] text-texto2">{fechaCorta(m.creado_en)}</div>
                    </div>
                  </div>
                </Tarjeta>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
