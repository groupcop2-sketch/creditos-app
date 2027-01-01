import React, { useEffect, useState } from 'react';
import { HandCoins } from 'lucide-react';
import { money, parseMoney, recaudoApi, type DetalleCobro } from './recaudo.api';
import { errorMsg, type Ctx } from './recaudo.shared';

const hoy = () => new Date().toISOString().slice(0, 10);

/** Payment typed by hand for one or more people of the notice, for when the company sends no file. */
export const PagoManual: React.FC<{ ctx: Ctx; cuentaId: number; empresaId: number; lineaId: number; onAplicado: () => Promise<unknown> }> = ({ ctx, cuentaId, empresaId, lineaId, onAplicado }) => {
  const [pendientes, setPendientes] = useState<DetalleCobro[]>([]);
  const [valores, setValores] = useState<Record<number, string>>({});
  const [fechaGiro, setFechaGiro] = useState(hoy());
  const [observacion, setObservacion] = useState('');
  const [busy, setBusy] = useState(false);

  const cargar = () => recaudoApi.cuenta(ctx.token, cuentaId)
    .then((c) => { setPendientes(c.detalle.filter((d) => !d.pagado)); setValores({}); })
    .catch(() => setPendientes([]));
  useEffect(() => { void cargar(); }, [ctx.token, cuentaId]);

  const elegidos = Object.entries(valores).map(([id, v]) => ({ idCredito: Number(id), valor: parseMoney(v) }));
  const validos = elegidos.length > 0 && elegidos.every((p) => Number.isFinite(p.valor) && p.valor > 0);
  const suma = validos ? elegidos.reduce((s, p) => s + p.valor, 0) : 0;

  const marcar = (d: DetalleCobro, on: boolean) => setValores((m) => {
    const n = { ...m };
    if (on) n[d.idCredito] = String(d.total); else delete n[d.idCredito];
    return n;
  });

  const aplicar = async () => {
    setBusy(true);
    try {
      await recaudoApi.pagoManual(ctx.token, { empresaId, lineaId, periodo: ctx.periodo, fechaGiro, observacion: observacion.trim() || null, pagos: elegidos });
      ctx.notify(`Pago manual aplicado a ${elegidos.length} ${elegidos.length === 1 ? 'crédito' : 'créditos'}`, 'success');
      setObservacion('');
      await Promise.all([onAplicado(), cargar()]);
    } catch (e) { ctx.notify(errorMsg(e, 'No se pudo aplicar el pago manual'), 'error'); }
    finally { setBusy(false); }
  };

  return (
    <details className="rec-details rec-manual">
      <summary>Registrar pago manual (sin archivo de la empresa)</summary>
      {!pendientes.length ? <p className="muted-note">Todos los créditos de esta cuenta de cobro ya tienen pago.</p> : (
        <>
          <div className="rec-tscroll">
            <table className="rec-table">
              <thead><tr><th className="rec-check-col" aria-label="Elegir" /><th className="num">Identificación</th><th>Empleado</th><th>Crédito</th><th className="num">A cobrar</th><th className="num">Valor pagado</th></tr></thead>
              <tbody>
                {pendientes.map((d) => {
                  const on = d.idCredito in valores;
                  return (
                    <tr key={d.idCredito}>
                      <td className="rec-check-col"><input type="checkbox" aria-label={`Pagar ${d.nombre}`} checked={on} onChange={(e) => marcar(d, e.target.checked)} /></td>
                      <td className="num">{d.identificacion}</td><td>{d.nombre}</td><td>{d.consecutivo}</td>
                      <td className="num">{money(d.total)}</td>
                      <td className="num">{on && <input className="rec-manual-valor" inputMode="decimal" aria-label={`Valor pagado por ${d.nombre}`} value={valores[d.idCredito]} onChange={(e) => setValores((m) => ({ ...m, [d.idCredito]: e.target.value }))} />}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="rec-form-grid">
            <label className="rec-field" htmlFor="manual-fecha"><span>Fecha del giro</span><input id="manual-fecha" type="date" max={hoy()} value={fechaGiro} onChange={(e) => setFechaGiro(e.target.value)} /></label>
            <label className="rec-field" htmlFor="manual-obs"><span>Observación (opcional)</span><input id="manual-obs" maxLength={200} placeholder="Ej. consignación del 5 de enero" value={observacion} onChange={(e) => setObservacion(e.target.value)} /></label>
          </div>
          <div className="rec-actions"><span className="rec-spacer rec-hint">{validos ? `Total: ${money(suma)}` : elegidos.length ? 'Revisa los valores: deben ser mayores que cero.' : 'Marca las personas que pagaron.'}</span>
            <button type="button" className="rec-btn primary" disabled={!validos || !fechaGiro || busy} onClick={aplicar}><HandCoins size={15} aria-hidden="true" /> Aplicar pago manual</button></div>
        </>
      )}
    </details>
  );
};
