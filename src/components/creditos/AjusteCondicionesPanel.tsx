import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, SlidersHorizontal } from 'lucide-react';
import { api, type CondicionesCredito, type SimulacionCondiciones } from '../../api';

type Props = {
  token: string;
  creditoId: number;
  readOnly?: boolean;
  /** Changes when a study is saved, so the maximum installment and maximum loan are reloaded. */
  refreshKey: number;
  formatMoney: (val?: number | null) => string;
  formatDateTime: (val?: string | null) => string;
};

const toNumber = (text: string) => Number(text.replace(/[^\d]/g, '')) || 0;
const ESTADO = { PENDIENTE: 'Esperando al cliente', ACEPTADA: 'Aceptada', RECHAZADA: 'Rechazada', ANULADA: 'Retirada' } as const;

/** Adjust disbursement, term and fianza rating; the API calculates everything and the client approves in the portal. */
export const AjusteCondicionesPanel: React.FC<Props> = ({ token, creditoId, readOnly = false, refreshKey, formatMoney, formatDateTime }) => {
  const [datos, setDatos] = useState<CondicionesCredito | null>(null);
  const [monto, setMonto] = useState(0);
  const [plazo, setPlazo] = useState(0);
  const [fianza, setFianza] = useState('');
  // With an installment typed, the API answers the largest amount whose installment fits it.
  const [cuota, setCuota] = useState(0);
  const porCuota = cuota > 0;
  const [sim, setSim] = useState<SimulacionCondiciones | null>(null);
  const [simError, setSimError] = useState('');
  const [calculando, setCalculando] = useState(false);
  const [observacion, setObservacion] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState<{ tono: 'ok' | 'warn'; texto: string } | null>(null);

  const aplicar = useCallback((d: CondicionesCredito) => {
    setDatos(d);
    setMonto(d.actual.monto);
    setPlazo(d.actual.plazo);
    setFianza(d.actual.fianza?.id ? String(d.actual.fianza.id) : '');
  }, []);

  useEffect(() => {
    api.condicionesCredito(token, creditoId).then(aplicar).catch((e) => setError(e instanceof Error ? e.message : 'No se pudieron cargar las condiciones'));
  }, [token, creditoId, refreshKey, aplicar]);

  useEffect(() => {
    if (!datos || !(porCuota || monto > 0) || !(plazo > 0)) { setSim(null); return; }
    setCalculando(true);
    const t = window.setTimeout(() => {
      api.simularCondiciones(token, creditoId, { ...(porCuota ? { cuota } : { monto }), plazo, idFianzaCalificacion: fianza ? Number(fianza) : null })
        .then((r) => { setSim(r); setSimError(''); })
        .catch((e) => { setSim(null); setSimError(e instanceof Error ? e.message : 'No se pudo calcular'); })
        .finally(() => setCalculando(false));
    }, 400);
    return () => window.clearTimeout(t);
  }, [token, creditoId, datos, monto, plazo, fianza, cuota, porCuota]);

  if (!datos) return error ? <p className="estudio-error" role="alert">{error}</p> : null;

  const pendiente = datos.propuestas.find((p) => p.estado === 'PENDIENTE');
  const bloqueado = readOnly || !datos.editable;
  const { limites } = datos;

  const enviar = async () => {
    setSaving(true); setError(''); setAviso(null);
    try {
      const r = await api.crearPropuesta(token, creditoId, { monto: porCuota && sim ? sim.monto : monto, plazo, idFianzaCalificacion: fianza ? Number(fianza) : null, observacion: observacion.trim() || null });
      setDatos(r);
      setObservacion('');
      setAviso(r.notificacion.enviado
        ? { tono: 'ok', texto: `Propuesta enviada. Correo ${r.notificacion.detalle}. La solicitud queda en espera de la respuesta del cliente.` }
        : { tono: 'warn', texto: `Propuesta registrada, pero no se envió el correo (${r.notificacion.detalle}). El cliente la verá al entrar al portal.` });
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo enviar la propuesta'); }
    finally { setSaving(false); }
  };

  const retirar = async (id: number) => {
    setSaving(true); setError(''); setAviso(null);
    try { aplicar(await api.anularPropuesta(token, creditoId, id)); setAviso({ tono: 'ok', texto: 'Propuesta retirada. La solicitud conserva sus condiciones actuales.' }); }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo retirar la propuesta'); }
    finally { setSaving(false); }
  };

  return (
    <section className="estudio-panel ajuste-panel" aria-labelledby="ajuste-title">
      <header className="estudio-header">
        <div>
          <h3 id="ajuste-title"><SlidersHorizontal size={18} aria-hidden="true" /> Ajustar condiciones del crédito</h3>
          <p>{bloqueado ? 'Etapa cerrada: solo consulta.' : 'Cambia el valor de desembolso, el plazo o la fianza. El cliente debe aprobar el cambio en el portal.'}</p>
        </div>
      </header>

      {pendiente && (
        <div className="ajuste-pendiente" role="status">
          <Clock size={18} aria-hidden="true" />
          <div>
            <strong>Esperando la respuesta del cliente</strong>
            <span>{formatMoney(pendiente.monto)} a {pendiente.plazo} meses · cuota {formatMoney(pendiente.cuota)}{pendiente.fianza ? ` · fianza ${pendiente.fianza.nombre} (${pendiente.fianza.porcentaje}%)` : ''}. Enviada el {formatDateTime(pendiente.fecha)} · La etapa no se puede aprobar hasta que responda.</span>
          </div>
          {!bloqueado && <button type="button" className="stage-btn-outline" disabled={saving} onClick={() => retirar(pendiente.id)}>Retirar propuesta</button>}
        </div>
      )}

      {datos.cuotaMaxima == null && <p className="ajuste-nota">Guarda el estudio de capacidad de pago para calcular el valor máximo del préstamo y poder enviar propuestas.</p>}

      <div className="estudio-grid">
        <fieldset className="estudio-inputs" disabled={bloqueado}>
          <label className="estudio-field">
            <span>Valor de desembolso</span>
            <div className="estudio-money"><i aria-hidden="true">$</i><input inputMode="numeric" value={porCuota ? (sim && !calculando ? sim.monto.toLocaleString('es-CO') : '') : monto ? monto.toLocaleString('es-CO') : ''} onChange={(e) => { setCuota(0); setMonto(toNumber(e.target.value)); }} placeholder={porCuota ? 'Se calcula con la cuota' : '0'} /></div>
            <small>Solicitado: {formatMoney(datos.actual.monto)}{limites.montoMinimo || limites.montoMaximo ? ` · Producto: ${limites.montoMinimo ? formatMoney(limites.montoMinimo) : '—'} a ${limites.montoMaximo ? formatMoney(limites.montoMaximo) : 'sin tope'}` : ''}</small>
          </label>
          <label className="estudio-field">
            <span>Plazo (meses)</span>
            <div className="estudio-money"><input inputMode="numeric" value={plazo || ''} onChange={(e) => setPlazo(toNumber(e.target.value))} placeholder="0" /></div>
            <small>Solicitado: {datos.actual.plazo} meses{limites.plazoMinimo || limites.plazoMaximo ? ` · Producto: ${limites.plazoMinimo ?? 1} a ${limites.plazoMaximo ?? '—'} meses` : ''}</small>
          </label>
          <label className="estudio-field">
            <span>Cuota deseada (opcional)</span>
            <div className="estudio-money"><i aria-hidden="true">$</i><input inputMode="numeric" value={cuota ? cuota.toLocaleString('es-CO') : ''} onChange={(e) => setCuota(toNumber(e.target.value))} placeholder="Escribe la cuota para saber cuánto se presta" /></div>
            <small>{porCuota ? 'El valor de desembolso se calcula con esta cuota. Bórrala para escribir el valor.' : 'Si la escribes, se calcula cuánto se puede prestar.'}</small>
          </label>
          <label className="estudio-field">
            <span>Fianza</span>
            <select value={fianza} onChange={(e) => setFianza(e.target.value)}>
              <option value="">La del producto</option>
              {datos.fianzas.map((f) => <option key={f.id} value={f.id}>{f.nombre} · {f.porcentaje}%</option>)}
            </select>
            <small>Los porcentajes vienen de Fianzas y calificaciones.</small>
          </label>
        </fieldset>

        <div className="estudio-result" aria-live="polite" aria-busy={calculando}>
          {simError && <p className="estudio-verdict bad"><AlertTriangle size={16} aria-hidden="true" />{simError}</p>}
          {sim && (
            <>
              <dl>
                {sim.conceptos.map((c) => <div key={c.nombre}><dt>{c.nombre}{c.porcentaje != null ? ` (${c.porcentaje}%)` : ''} <small>· {c.clase}</small></dt><dd>{formatMoney(c.valor)}</dd></div>)}
                <div><dt>Valor del crédito</dt><dd>{formatMoney(sim.valorCredito)}</dd></div>
              </dl>
              <div className="estudio-total"><span>Cuota mensual</span><strong>{formatMoney(sim.cuota)}</strong></div>
              {sim.cuotaMaxima != null && <div className="estudio-compare"><span>Cuota máxima del estudio</span><strong>{formatMoney(sim.cuotaMaxima)}</strong></div>}
              {sim.cuotaMaxima != null && (
                <div className="estudio-compare">
                  <span>Valor máximo de préstamo a {sim.plazo} meses</span>
                  <strong>{sim.valorMaximo != null ? formatMoney(sim.valorMaximo) : 'No alcanza'}</strong>
                </div>
              )}
              {sim.valorMaximo != null && sim.valorMaximo !== sim.monto && !bloqueado && (
                <button type="button" className="estudio-link" onClick={() => { setCuota(0); setMonto(sim.valorMaximo!); }}>Usar el valor máximo ({formatMoney(sim.valorMaximo)})</button>
              )}
              {sim.viable != null && (
                <p className={`estudio-verdict ${sim.viable ? 'ok' : 'bad'}`}>
                  {sim.viable ? <CheckCircle2 size={16} aria-hidden="true" /> : <AlertTriangle size={16} aria-hidden="true" />}
                  {sim.viable ? 'La cuota cabe en la capacidad de pago.' : 'La cuota supera la capacidad de pago: baja el valor o aumenta el plazo.'}
                </p>
              )}
            </>
          )}
        </div>
      </div>

      {!bloqueado && (
        <div className="estudio-actions">
          <label className="estudio-field estudio-obs">
            <span>Mensaje para el cliente (opcional)</span>
            <textarea rows={2} maxLength={1000} value={observacion} onChange={(e) => setObservacion(e.target.value)} placeholder="Ej.: según tu capacidad de pago, te ofrecemos este valor." />
          </label>
          <button type="button" className="stage-btn-primary" disabled={saving || calculando || !sim?.viable} onClick={enviar}>
            {saving ? 'Enviando…' : pendiente ? 'Reemplazar propuesta' : 'Enviar propuesta al cliente'}
          </button>
        </div>
      )}
      {aviso && <p className={`estudio-verdict ${aviso.tono === 'ok' ? 'ok' : 'bad'}`} role="status">{aviso.texto}</p>}
      {error && <p className="estudio-error" role="alert">{error}</p>}

      {datos.propuestas.length > 0 && (
        <div className="estudio-history">
          <h4>Propuestas al cliente</h4>
          <ul>
            {datos.propuestas.map((p) => (
              <li key={p.id}>
                <span className={`chip ${p.estado === 'ACEPTADA' ? 'ok' : p.estado === 'PENDIENTE' ? 'warn' : 'bad'}`}>{ESTADO[p.estado]}</span>
                <span>{formatMoney(p.montoAnterior)} / {p.plazoAnterior}m → {formatMoney(p.monto)} / {p.plazo}m{p.fianza ? ` · ${p.fianza.nombre}` : ''}</span>
                <strong>{formatMoney(p.cuota)}</strong>
                <small>{formatDateTime(p.fecha)}{p.usuario ? ` · ${p.usuario}` : ''}{p.respuesta ? ` · “${p.respuesta}”` : ''}</small>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
