import React, { useCallback, useEffect, useState } from 'react';
import { Download, FileUp, Send } from 'lucide-react';
import { request, type SecurityUser } from '../../api';
import { useBranding } from '../../branding';
import { FeedbackAlert, type FeedbackTone } from '../../FeedbackAlert';
import { AppExterna, salir } from './AppExterna';
import { CartasAprobacionPanel } from './CartasAprobacionPanel';
import { fecha, leerArchivo, money, nombrePeriodo, parseMoney, type Conciliacion, type ReporteEmpresa } from '../recaudo/recaudo.api';
import { descargar, errorMsg, periodos, Pill, REPORTE } from '../recaudo/recaudo.shared';

type Pago = { idCredito: number; valor: number; novedad: string };
type PeriodoEmpresa = {
  lineaId: number | null; cuentas: Array<{ lineaId: number; linea: string; consecutivo: string }>;
  periodo: string; nombre: string; novedades: Record<string, string>; puedeReportar: boolean; formato: string | null;
  cuenta: { consecutivo: string; total: number; detalle: Array<{ idCredito: number; consecutivo: string; identificacion: string; nombre: string; total: number;
    numeroCuota: number; totalCuotas: number; cuotasPendientes: number }> } | null;
  reporte: (ReporteEmpresa & { pagos: Pago[] }) | null;
};
const E = '/api/v1/empresa-pagos';
const hoy = () => new Date().toLocaleDateString('en-CA');
const numero = (n: number) => n.toLocaleString('es-CO', { maximumFractionDigits: 2 });

/** The whole app for a company login: report what was deducted from each employee this month. */
export const EmpresaPagosView: React.FC<{ token: string; user: SecurityUser }> = ({ token, user }) => {
  const branding = useBranding();
  const [periodo, setPeriodo] = useState(hoy().slice(0, 7));
  /** Business line of the chosen notice; null = the first one. */
  const [lineaId, setLineaId] = useState<number | null>(null);
  const [data, setData] = useState<PeriodoEmpresa | null>(null);
  const [valores, setValores] = useState<Record<number, { valor: string; novedad: string }>>({});
  const [fechaGiro, setFechaGiro] = useState(hoy());
  const [observacion, setObservacion] = useState('');
  const [busy, setBusy] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; tono: FeedbackTone }>({ texto: '', tono: 'info' });

  const fallo = useCallback((e: unknown, texto: string) => {
    if ((e as { status?: number })?.status === 401) return salir();
    setAviso({ texto: errorMsg(e, texto), tono: 'error' });
  }, []);

  const mostrar = (d: PeriodoEmpresa) => {
    const previos = new Map(d.reporte?.pagos.map((p) => [p.idCredito, p]));
    setData(d);
    setValores(Object.fromEntries((d.cuenta?.detalle ?? []).map((x) => {
      const p = previos.get(x.idCredito);
      return [x.idCredito, { valor: numero(p?.valor ?? x.total), novedad: p?.novedad ?? '' }];
    })));
    setFechaGiro(d.reporte?.fechaGiro ?? hoy());
    setObservacion(d.reporte?.observacion ?? '');
  };

  useEffect(() => {
    let vigente = true;
    setData(null);
    request<PeriodoEmpresa>(`${E}/periodos/${periodo}${lineaId ? `?lineaId=${lineaId}` : ''}`, {}, token)
      .then((d) => { if (vigente) mostrar(d); })
      .catch((e) => { if (vigente) fallo(e, 'No se pudo cargar el periodo'); });
    return () => { vigente = false; };
  }, [token, periodo, lineaId, fallo]);

  const detalle = data?.cuenta?.detalle ?? [];
  const pagos: Pago[] = detalle.map((d) => ({ idCredito: d.idCredito, valor: parseMoney(valores[d.idCredito]?.valor || '0'), novedad: valores[d.idCredito]?.novedad ?? '' }));
  const invalidos = pagos.some((p) => !Number.isFinite(p.valor) || p.valor < 0);
  const total = pagos.reduce((s, p) => s + (Number.isFinite(p.valor) ? p.valor : 0), 0);
  const editable = Boolean(data?.puedeReportar) && !busy;

  const leer = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const c = await request<Conciliacion>(`${E}/leer-archivo`, { method: 'POST', body: JSON.stringify({ periodo, lineaId: data?.lineaId, texto: await leerArchivo(file) }) }, token);
      const leidos = c.items.filter((i) => i.fila != null && i.idCredito != null && i.resultado !== 'DUPLICADO');
      const porCredito = new Map(leidos.map((i) => [i.idCredito, i]));
      setValores(Object.fromEntries(detalle.map((d) => {
        const i = porCredito.get(d.idCredito);
        return [d.idCredito, { valor: numero(i?.valor ?? 0), novedad: i?.novedad ?? '' }];
      })));
      const problemas = [
        ...c.errores.map((e) => `fila ${e.fila}: ${e.motivo}`),
        ...c.items.filter((i) => ['NO_ENCONTRADO', 'DUPLICADO'].includes(i.resultado)).map((i) => `fila ${i.fila}: ${i.identificacion}, ${i.detalle.toLowerCase()}`)
      ];
      setAviso(problemas.length
        ? { texto: `Se leyeron ${leidos.length} empleados. No se incluyeron ${problemas.length} filas: ${problemas.slice(0, 5).join(' · ')}${problemas.length > 5 ? '…' : ''}`, tono: 'warning' }
        : { texto: `Se leyeron ${leidos.length} de ${detalle.length} empleados. Los que no venían en el archivo quedaron en $0. Revisa y envía.`, tono: 'success' });
    } catch (e) { fallo(e, 'No se pudo leer el archivo'); }
    finally { setBusy(false); }
  };

  const enviar = async () => {
    setBusy(true);
    try {
      mostrar(await request<PeriodoEmpresa>(`${E}/reportes`, { method: 'POST', body: JSON.stringify({ periodo, lineaId: data?.lineaId, fechaGiro, observacion: observacion || null, pagos }) }, token));
      setAviso({ texto: `Reporte enviado a ${branding.nombreComercial} por ${money(total)}.`, tono: 'success' });
    } catch (e) { fallo(e, 'No se pudo enviar el reporte'); }
    finally { setBusy(false); }
  };

  const reporte = data?.reporte;
  return (
    <AppExterna titulo={user.empresa?.nombre} subtitulo="Cartas de aprobación y reporte de pagos de empleados">
      <FeedbackAlert message={aviso.texto} tone={aviso.tono} onDismiss={() => setAviso({ texto: '', tono: 'info' })} />
      <CartasAprobacionPanel token={token} onAviso={(texto, tono) => setAviso({ texto, tono })} />
      <section className="rec-panel">
        <div className="rec-form-grid">
          <label className="rec-field"><span>Periodo de nómina</span>
            <select value={periodo} disabled={busy} onChange={(e) => { setAviso({ texto: '', tono: 'info' }); setPeriodo(e.target.value); }}>
              {periodos().map((p) => <option key={p} value={p}>{nombrePeriodo(p)}</option>)}
            </select>
          </label>
          {(data?.cuentas.length ?? 0) > 1 && <label className="rec-field"><span>Línea de crédito</span>
            <select value={data?.lineaId ?? ''} disabled={busy} onChange={(e) => { setAviso({ texto: '', tono: 'info' }); setLineaId(Number(e.target.value)); }}>
              {data!.cuentas.map((c) => <option key={c.lineaId} value={c.lineaId}>{c.linea} · {c.consecutivo}</option>)}
            </select>
          </label>}
          {data?.cuenta && <div className="rec-field"><span>Cuenta de cobro</span><strong className="rec-static">{data.cuenta.consecutivo} · {money(data.cuenta.total)}</strong></div>}
          {reporte && <div className="rec-field"><span>Último reporte</span><span className="rec-static"><Pill tone={REPORTE[reporte.estado][1]}>{REPORTE[reporte.estado][0]}</Pill> {fecha(reporte.fecha)}</span></div>}
        </div>
        {!data ? <p className="muted-note">Cargando…</p>
          : !data.cuenta ? <p className="rec-callout warn">{branding.nombreComercial} todavía no ha generado la cuenta de cobro de {data.nombre}. Cuando esté lista verás aquí a tus empleados.</p>
            : reporte?.estado === 'DEVUELTO' ? <p className="rec-callout bad">Te devolvieron el reporte: {reporte.motivo}. Corrígelo y envíalo de nuevo.</p>
              : !data.puedeReportar ? <p className="rec-callout good">Los pagos de {data.nombre} ya fueron registrados. No necesitas hacer nada más.</p>
                : reporte ? <p className="rec-callout good">Reporte enviado por {money(reporte.total)}. Si algo cambió, corrígelo aquí y vuelve a enviarlo: reemplaza al anterior.</p>
                  : <p className="rec-hint">Escribe lo que le descontaste a cada empleado o sube tu archivo de nómina. Después envía el reporte.</p>}
        {data?.puedeReportar && (
          <div className="rec-actions">
            <button type="button" className="rec-btn" onClick={() => descargar(new Blob(['\uFEFF' + data.formato], { type: 'text/csv' }), `pagos-${periodo}.csv`)}><Download size={15} aria-hidden="true" /> Descargar formato</button>
            <label className="rec-file"><span className="rec-btn"><FileUp size={15} aria-hidden="true" /> Subir archivo (Excel, CSV o TXT)</span>
              <input type="file" aria-label="Subir archivo de pagos" accept=".csv,.txt,text/csv,text/plain,.xls,.xlsx" disabled={!editable} onChange={(e) => { void leer(e.target.files?.[0]); e.target.value = ''; }} /></label>
          </div>
        )}
      </section>

      {data?.cuenta && (
        <section className="rec-panel flush">
          <div className="rec-tscroll">
            <table className="rec-table">
              <thead><tr><th>Empleado</th><th>Crédito</th><th>Cuota</th><th className="num">Valor cuota</th><th className="num">Descontado</th><th>Novedad</th></tr></thead>
              <tbody>
                {detalle.map((d) => {
                  const v = valores[d.idCredito] ?? { valor: '', novedad: '' };
                  const set = (patch: Partial<typeof v>) => setValores((c) => ({ ...c, [d.idCredito]: { ...v, ...patch } }));
                  return (
                    <tr key={d.idCredito}>
                      <td><strong>{d.nombre}</strong><small>{d.identificacion}</small></td>
                      <td>{d.consecutivo}</td>
                      <td>{d.numeroCuota} de {d.totalCuotas}{d.cuotasPendientes > 1 && <small>Incluye {d.cuotasPendientes} cuotas pendientes</small>}</td>
                      <td className="num">{money(d.total)}</td>
                      <td className="num"><input className="empresa-valor" inputMode="decimal" aria-label={`Descontado a ${d.nombre}`} aria-invalid={!Number.isFinite(parseMoney(v.valor || '0'))} disabled={!editable} value={v.valor} onChange={(e) => set({ valor: e.target.value })} /></td>
                      <td><select aria-label={`Novedad de ${d.nombre}`} disabled={!editable} value={v.novedad} onChange={(e) => set({ novedad: e.target.value })}>
                        <option value="">Sin novedad</option>
                        {Object.entries(data.novedades).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                      </select></td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot><tr><td colSpan={2}>Total</td><td className="num">{money(data.cuenta.total)}</td><td className="num">{money(total)}</td><td /></tr></tfoot>
            </table>
          </div>
        </section>
      )}

      {data?.puedeReportar && (
        <section className="rec-panel">
          <div className="rec-form-grid">
            <label className="rec-field"><span>Fecha del giro</span><input type="date" max={hoy()} value={fechaGiro} onChange={(e) => setFechaGiro(e.target.value)} /></label>
            <label className="rec-field"><span>Observación (opcional)</span><input maxLength={1000} value={observacion} onChange={(e) => setObservacion(e.target.value)} /></label>
          </div>
          <div className="rec-actions">
            <span className="rec-spacer rec-hint">{invalidos ? 'Hay valores que no son un número.' : 'El total debe ser igual al valor que giraste.'}</span>
            <button type="button" className="rec-btn primary" disabled={!editable || invalidos || !fechaGiro} onClick={enviar}><Send size={15} aria-hidden="true" /> {busy ? 'Enviando…' : `Enviar reporte por ${money(total)}`}</button>
          </div>
        </section>
      )}
    </AppExterna>
  );
};
