// ═══════════════════════════════════════════════════════════
// VideoTrack — Vigía de actualizaciones
// Al abrir la app consulta en silencio el último release del
// repositorio de VideoTrack en GitHub; si hay una versión más
// nueva muestra el modal (una vez por versión, salvo "Ahora no").
// ═══════════════════════════════════════════════════════════

import {useEffect, useState} from 'react';
import type {InfoActualizacion} from '../core/actualizaciones';
import {actualizacionDescartada, descartarActualizacion, verificarActualizacion} from '../core/actualizaciones';
import ModalActualizacion from './ModalActualizacion';

export default function AvisoActualizacion() {
  const [info, setInfo] = useState<InfoActualizacion | null>(null);

  useEffect(() => {
    let vivo = true;
    (async () => {
      // Pequeña espera para no competir con el arranque de la app.
      await new Promise(r => setTimeout(r, 1500));
      const nueva = await verificarActualizacion();
      if (vivo && nueva && !actualizacionDescartada(nueva.version)) setInfo(nueva);
    })();
    return () => { vivo = false; };
  }, []);

  if (!info) return null;
  return (
    <ModalActualizacion
      info={info}
      onCerrar={() => {
        descartarActualizacion(info.version);
        setInfo(null);
      }}
    />
  );
}
