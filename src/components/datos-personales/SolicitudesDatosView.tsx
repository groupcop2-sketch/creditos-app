import React, { useEffect, useState } from 'react';
import { request } from '../../api';

type Solicitud = {
  id: number; identificacion: string; nombre: string; correo: string | null; tipo: string; tipoNombre: string; detalle: string;
  estado: 'RADICADA' | 'RESPONDIDA'; fechaLimite: string; respuesta: string | null; fechaRespuesta: string | null; fecha: string;
};
type Props = { token: string; notify: (text: string, tone?: 'info' | 'success' | 'warning' | 'error') => void };

const fecha = (v: string) => v.slice(0, 10).split('-').reverse().join('/');
const hoy = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date());

/** Requests from data subjects (Ley 1581): consultas in 10 business days, reclamos in 15. The API computes the deadline. */
export const SolicitudesDatosView: React.FC<Props> = ({ token, notify }) => {
  const [solicitudes, setSolicitudes] = useState<Solicitud[] | null>(null);
  const [abierta, setAbierta] = useState<number | null>(null);
  const [respuesta, setRespuesta] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    request<Solicitud[]>('/api/v1/datos-personales/solicitudes', {}, token)
      .then(setSolicitudes)
      .catch((err) => notify(err instanceof Error ? err.message : 'No se pudieron cargar las solicitudes', 'error'));
  }, [token]); // notify is not stable in App; reloading on it would loop

  const responder = async (id: number) => {
    setGuardando(true);
    try {
      const s = await request<Solicitud>(`/api/v1/datos-personales/solicitudes/${id}/respuesta`, { method: 'POST', body: JSON.stringify({ respuesta }) }, token);
      setSolicitudes((lista) => lista?.map((x) => (x.id === id ? s : x)) ?? null);
      setAbierta(null);
      setRespuesta('');
      notify(s.correo ? `Respuesta guardada y enviada a ${s.correo}` : 'Respuesta guardada. El titular no tiene correo: contáctelo por otro medio.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'No se pudo guardar la respuesta', 'error');
    } finally {
      setGuardando(false);
    }
  };

  const pendientes = solicitudes?.filter((s) => s.estado === 'RADICADA') ?? [];
  const vencidas = pendientes.filter((s) => s.fechaLimite < hoy());
  return (
    <section className="rec-panel flush">
      <div className="rec-panel-head">
        <h2>Solicitudes de titulares</h2>
        <span className="rec-hint">{!solicitudes ? 'Cargando…' : `${pendientes.length} por responder`}</span>
      </div>
      {vencidas.length > 0 && <p className="rec-callout bad">{vencidas.length} solicitud(es) pasaron su fecha límite. Responderlas tarde puede dar lugar a sanciones de la SIC.</p>}
      {solicitudes?.length === 0 && <p className="muted-note">Todavía no hay solicitudes. Los clientes las radican desde el portal, en Mis datos personales.</p>}
      {!!solicitudes?.length && (
        <div className="rec-tscroll">
          <table className="rec-table">
            <thead><tr><th>#</th><th>Titular</th><th>Solicitud</th><th>Radicada</th><th>Responder antes de</th><th>Estado</th><th /></tr></thead>
            <tbody>
              {solicitudes.map((s) => (
                <React.Fragment key={s.id}>
                  <tr>
                    <td>{s.id}</td>
                    <td>{s.nombre}<br /><small>{s.identificacion}{s.correo ? ` · ${s.correo}` : ''}</small></td>
                    <td><strong>{s.tipoNombre}</strong><br /><small>{s.detalle}</small></td>
                    <td>{fecha(s.fecha)}</td>
                    <td className={s.estado === 'RADICADA' && s.fechaLimite < hoy() ? 'datos-vencida' : ''}>{fecha(s.fechaLimite)}</td>
                    <td>{s.estado === 'RESPONDIDA' ? `Respondida ${s.fechaRespuesta ? fecha(s.fechaRespuesta) : ''}` : 'Por responder'}</td>
                    <td>{s.estado === 'RADICADA' && abierta !== s.id && <button type="button" className="rec-btn" onClick={() => { setAbierta(s.id); setRespuesta(''); }}>Responder</button>}</td>
                  </tr>
                  {abierta === s.id && (
                    <tr>
                      <td colSpan={7}>
                        <label className="rec-field">
                          <span>Respuesta al titular (se le envía por correo)</span>
                          <textarea rows={4} value={respuesta} onChange={(e) => setRespuesta(e.target.value)} maxLength={5000} />
                        </label>
                        {s.tipo === 'REVOCATORIA' && <p className="rec-hint">Al responder, la autorización queda revocada: el portal le pedirá autorizar de nuevo si quiere seguir usándolo.</p>}
                        <div className="rec-actions">
                          <button type="button" className="rec-btn link" onClick={() => setAbierta(null)} disabled={guardando}>Cancelar</button>
                          <button type="button" className="rec-btn primary" onClick={() => void responder(s.id)} disabled={guardando || respuesta.trim().length < 10}>{guardando ? 'Guardando…' : 'Guardar y enviar'}</button>
                        </div>
                      </td>
                    </tr>
                  )}
                  {s.respuesta && abierta !== s.id && <tr><td /><td colSpan={6}><small>Respuesta: {s.respuesta}</small></td></tr>}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
