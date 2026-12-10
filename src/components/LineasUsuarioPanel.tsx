import React, { useEffect, useState } from 'react';
import { api, type LineaNegocio } from '../api';

/** Business lines a user may see. None checked = sees every line; the API enforces it. */
export const LineasUsuarioPanel: React.FC<{ token: string; userId: number }> = ({ token, userId }) => {
  const [lineas, setLineas] = useState<LineaNegocio[]>([]);
  const [marcadas, setMarcadas] = useState<number[]>([]);
  const [estado, setEstado] = useState<{ tono: 'ok' | 'error'; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    setEstado(null);
    Promise.all([api.listLineasNegocio(token), api.getLineasUsuario(token, userId)])
      .then(([todas, delUsuario]) => { setLineas(todas); setMarcadas(delUsuario); })
      .catch((e) => setEstado({ tono: 'error', texto: e instanceof Error ? e.message : 'No se pudieron cargar las líneas' }));
  }, [token, userId]);

  const guardar = async () => {
    setGuardando(true); setEstado(null);
    try {
      await api.updateLineasUsuario(token, userId, marcadas);
      setEstado({ tono: 'ok', texto: marcadas.length ? 'Líneas actualizadas: solo verá créditos de las líneas marcadas.' : 'Sin líneas: verá los créditos de todas las líneas.' });
    } catch (e) { setEstado({ tono: 'error', texto: e instanceof Error ? e.message : 'No se pudieron guardar las líneas' }); }
    finally { setGuardando(false); }
  };

  return (
    <fieldset className="lineas-usuario">
      <legend>Líneas de negocio</legend>
      <small>Sin ninguna marcada, el usuario ve todas las líneas.</small>
      <div className="check-stack">
        {lineas.map((l) => (
          <label key={l.id} className="compact-check">
            <input type="checkbox" checked={marcadas.includes(l.id)}
              onChange={() => setMarcadas((m) => (m.includes(l.id) ? m.filter((x) => x !== l.id) : [...m, l.id]))} />
            <span>{l.nombre}</span>
          </label>
        ))}
      </div>
      <button type="button" onClick={guardar} disabled={guardando}>{guardando ? 'Guardando…' : 'Aplicar líneas'}</button>
      {estado && <p className={estado.tono === 'ok' ? 'lineas-ok' : 'lineas-error'} role={estado.tono === 'error' ? 'alert' : 'status'}>{estado.texto}</p>}
    </fieldset>
  );
};
