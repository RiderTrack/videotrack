// ═══════════════════════════════════════════════════════════
// VideoTrack — Contexto de créditos (saldo + movimientos)
// Se sincroniza tras cada generación/recarga para que el saldo
// visible en toda la app esté siempre fresco.
// ═══════════════════════════════════════════════════════════

import {createContext, useCallback, useContext, useState, type ReactNode} from 'react';
import {api} from './api';
import type {Movimiento, Paquete} from '../types';

interface RespCreditos {saldo: number; movimientos: Movimiento[]}
interface RespPaquetes {paquetes: Paquete[]; simulado: boolean}
interface RespRecarga {saldo: number; acreditados: number}

const Ctx = createContext<{
  saldo: number | null;
  movimientos: Movimiento[];
  refrescar: () => Promise<void>;
  recargar: (paqueteId: string) => Promise<number>;
}>({
  saldo: null, movimientos: [],
  refrescar: async () => {},
  recargar: async () => 0,
});

export function CreditosProvider({children}: {children: ReactNode}) {
  const [saldo, setSaldo] = useState<number | null>(null);
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);

  const refrescar = useCallback(async () => {
    try {
      const res = await api<RespCreditos>('/api/creditos');
      setSaldo(res.saldo);
      setMovimientos(res.movimientos);
    } catch {
      setSaldo(null);
    }
  }, []);

  const recargar = useCallback(async (paqueteId: string) => {
    const res = await api<RespRecarga>('/api/creditos/recargar', {metodo: 'POST', cuerpo: {paqueteId}});
    setSaldo(res.saldo);
    await refrescar();
    return res.acreditados;
  }, [refrescar]);

  return (
    <Ctx.Provider value={{saldo, movimientos, refrescar, recargar}}>
      {children}
    </Ctx.Provider>
  );
}

export function useCreditos() {
  return useContext(Ctx);
}

export async function listarPaquetes(): Promise<Paquete[]> {
  const res = await api<RespPaquetes>('/api/creditos/paquetes', {auth: false});
  return res.paquetes;
}
