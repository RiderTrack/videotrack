// ═══════════════════════════════════════════════════════════
// VideoTrack — Autenticación (contexto global)
// login/registro/logout + sesión persistida por JWT.
// ═══════════════════════════════════════════════════════════

import {createContext, useCallback, useContext, useEffect, useState, type ReactNode} from 'react';
import {api, getToken, setToken} from './api';
import type {Usuario} from '../types';

interface RespAuth {token: string; usuario: Usuario}
interface RespMe {usuario: Usuario}

const Ctx = createContext<{
  usuario: Usuario | null;
  cargando: boolean;
  login: (email: string, password: string) => Promise<Usuario>;
  registro: (nombre: string, email: string, password: string) => Promise<Usuario>;
  logout: () => void;
  refrescar: () => Promise<void>;
}>({
  usuario: null, cargando: true,
  login: async () => { throw new Error('sin provider'); },
  registro: async () => { throw new Error('sin provider'); },
  logout: () => {},
  refrescar: async () => {},
});

export function AuthProvider({children}: {children: ReactNode}) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [cargando, setCargando] = useState(true);

  const refrescar = useCallback(async () => {
    if (!getToken()) { setUsuario(null); return; }
    try {
      const {usuario: u} = await api<RespMe>('/api/auth/me');
      setUsuario(u);
    } catch {
      // Token inválido/expirado → cerrar sesión local.
      setToken(null);
      setUsuario(null);
    }
  }, []);

  useEffect(() => {
    refrescar().finally(() => setCargando(false));
  }, [refrescar]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api<RespAuth>('/api/auth/login', {metodo: 'POST', cuerpo: {email, password}, auth: false});
    setToken(res.token);
    setUsuario(res.usuario);
    return res.usuario;
  }, []);

  const registro = useCallback(async (nombre: string, email: string, password: string) => {
    const res = await api<RespAuth>('/api/auth/registro', {metodo: 'POST', cuerpo: {nombre, email, password}, auth: false});
    setToken(res.token);
    setUsuario(res.usuario);
    return res.usuario;
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUsuario(null);
  }, []);

  return (
    <Ctx.Provider value={{usuario, cargando, login, registro, logout, refrescar}}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  return useContext(Ctx);
}
