// ═══════════════════════════════════════════════════════════
// VideoTrack — Vista: Recargar (paquetes, pago SIMULADO)
// Sin pasarela real por ahora: acreditación inmediata marcada
// como simulada. Cuando se conecte Stripe/MercadoPago solo cambia
// el backend; esta pantalla queda igual.
// ═══════════════════════════════════════════════════════════

import {useEffect, useState} from 'react';
import {CheckCircle2, Info, ShoppingCart} from 'lucide-react';
import {useNav} from '../App';
import {useCreditos, listarPaquetes} from '../core/creditos';
import {useToast} from '../core/toast';
import {ApiError} from '../core/api';
import {Header} from '../components/layout';
import {Boton, Tarjeta} from '../components/ui';
import type {Paquete} from '../types';

export default function Recargar() {
  const {volver} = useNav();
  const {saldo, recargar} = useCreditos();
  const {mostrar} = useToast();
  const [paquetes, setPaquetes] = useState<Paquete[]>([]);
  const [comprando, setComprando] = useState<string | null>(null);

  useEffect(() => {
    listarPaquetes().then(setPaquetes).catch(() => mostrar('error', 'No se pudieron cargar los paquetes'));
  }, [mostrar]);

  const comprar = async (p: Paquete) => {
    setComprando(p.id);
    try {
      const acreditados = await recargar(p.id);
      mostrar('exito', `+${acreditados} créditos acreditados (pago simulado)`);
    } catch (err) {
      mostrar('error', err instanceof ApiError ? err.message : 'No se pudo recargar');
    } finally {
      setComprando(null);
    }
  };

  return (
    <div>
      <Header titulo="Recargar créditos" subtitulo={`Saldo actual: ${saldo ?? '…'} cr`} atras={volver} />

      <div className="px-4 pt-4">
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-aviso/30 bg-aviso/8 p-3">
          <Info size={16} className="mt-0.5 shrink-0 text-aviso" />
          <p className="text-[11px] leading-snug text-aviso">
            Modo esqueleto: la recarga se acredita al instante SIN cobro real. La pasarela de pago
            (Stripe / MercadoPago) se conecta después sin cambiar esta pantalla.
          </p>
          <p className="mt-1.5 text-[11px] leading-snug text-texto2">
            💵 IMPORTANTE: los créditos son referencia interna (1 cr = $0.01). Cuando generás video
            con un modelo REAL, el cargo en dólares se hace sobre tu saldo de Replicate
            (replicate.com/account/billing) — la app te muestra el monto exacto en cada detalle.
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          {paquetes.map(p => {
            const total = p.creditos + p.bono;
            const destacado = p.id === 'creador';
            return (
              <Tarjeta key={p.id} className={destacado ? '!border-acento/50 !bg-acento/8' : ''}>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-extrabold">{total}</span>
                      <span className="text-xs text-texto2">créditos</span>
                      {p.bono > 0 && (
                        <span className="rounded-full border border-exito/40 bg-exito/10 px-2 py-0.5 text-[10px] font-bold text-exito">
                          +{p.bono} bono
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-texto2">{p.descripcion}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-base font-bold text-acento-suave">US$ {p.precioUsd.toFixed(0)}</div>
                    <Boton className="mt-1.5" cargando={comprando === p.id} onClick={() => comprar(p)} disabled={comprando !== null}>
                      <ShoppingCart size={14} /> Comprar
                    </Boton>
                  </div>
                </div>
                {destacado && (
                  <div className="mt-2 flex items-center gap-1 text-[10px] font-bold text-acento-suave">
                    <CheckCircle2 size={12} /> Más elegido por los creadores
                  </div>
                )}
              </Tarjeta>
            );
          })}
          {paquetes.length === 0 && (
            <p className="py-8 text-center text-xs text-texto2">Cargando paquetes…</p>
          )}
        </div>

        <p className="mt-5 text-center text-[11px] leading-relaxed text-texto2">
          Con 100 créditos generás ~19 videos Flash 720p de 5s<br />
          o ~33 borradores rápidos de 5s.
        </p>
      </div>
    </div>
  );
}
