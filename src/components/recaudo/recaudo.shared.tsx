import React from 'react';
import { money, type DetalleCobro, type EmpresaPeriodo, type ReporteEmpresa, type ResumenPeriodo } from './recaudo.api';

export type Tab = 'resumen' | 'cobro' | 'carga' | 'formatos' | 'cierre';
export type Notify = (text: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;

/** What every tab receives from the module shell. */
export type Ctx = {
  token: string;
  notify: Notify;
  periodo: string;
  resumen: ResumenPeriodo | null;
  reportes: ReporteEmpresa[];
  recargar: () => Promise<void>;
  ir: (tab: Tab, empresaId?: number, lineaId?: number) => void;
  empresaId: number | null;
  lineaId: number | null;
  elegir: (empresaId: number, lineaId?: number | null) => void;
  puede: (permiso: string) => boolean;
  cerrado: boolean;
};

/** The company and business line being worked on; the first one of the period by default. */
export const filaElegida = (ctx: Ctx): EmpresaPeriodo | null => {
  const filas = ctx.resumen?.empresas ?? [];
  return filas.find((e) => e.id === ctx.empresaId && e.lineaId === ctx.lineaId) ?? filas.find((e) => e.id === ctx.empresaId) ?? filas[0] ?? null;
};

/** From next month back one year. */
export function periodos() {
  const [y, m] = new Date().toISOString().slice(0, 7).split('-').map(Number);
  return Array.from({ length: 14 }, (_, i) => new Date(Date.UTC(y, m - i, 1)).toISOString().slice(0, 7));
}

export const REPORTE: Record<ReporteEmpresa['estado'], [string, string]> = { ENVIADO: ['Por revisar', 'info'], APLICADO: ['Aplicado', 'good'], DEVUELTO: ['Devuelto', 'bad'] };

export const Pill: React.FC<{ tone: string; children: React.ReactNode }> = ({ tone, children }) => (
  <span className={`rec-pill rec-${tone}`}>{children}</span>
);

export const errorMsg = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

export function descargar(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

type OpcionEmpresa = { id: number; lineaId?: number; linea?: string; nombre: string; extra?: string };
const clave = (e: { id: number; lineaId?: number | null }) => `${e.id}-${e.lineaId ?? ''}`;
export const EmpresaSelect: React.FC<{ id: string; value: { id: number; lineaId?: number } | null; onChange: (id: number, lineaId?: number) => void; empresas: OpcionEmpresa[] }> = ({ id, value, onChange, empresas }) => (
  <label className="rec-field" htmlFor={id}>
    <span>Pagaduría</span>
    <select id={id} value={value ? clave(value) : ''} onChange={(e) => { const x = empresas.find((o) => clave(o) === e.target.value); if (x) onChange(x.id, x.lineaId); }}>
      <option value="" disabled>Selecciona una empresa</option>
      {empresas.map((e) => <option key={clave(e)} value={clave(e)}>{e.nombre}{e.linea ? ` · ${e.linea}` : ''}{e.extra ? ` (${e.extra})` : ''}</option>)}
    </select>
  </label>
);

/** `elegidos` + `onElegir`: checkbox per row, to bill only some people. */
export const TablaDetalle: React.FC<{ detalle: DetalleCobro[]; total: number; elegidos?: Set<number>; onElegir?: (ids: Set<number>) => void }> = ({ detalle, total, elegidos, onElegir }) => (
  <div className="rec-tscroll">
    <table className="rec-table">
      <thead><tr>{onElegir && elegidos && <th className="rec-check-col"><input type="checkbox" aria-label="Elegir todos" checked={elegidos.size === detalle.length} onChange={(e) => onElegir(new Set(e.target.checked ? detalle.map((d) => d.idCredito) : []))} /></th>}<th className="num">Identificación</th><th>Empleado</th><th>Crédito</th><th className="num">Cuota</th><th className="num">Valor cuota</th><th className="num">Mora</th><th className="num">Total a descontar</th><th className="num">Saldo capital</th></tr></thead>
      <tbody>
        {detalle.map((d) => (
          <tr key={d.idCredito}>
            {onElegir && elegidos && <td className="rec-check-col"><input type="checkbox" aria-label={`Incluir a ${d.nombre}`} checked={elegidos.has(d.idCredito)} onChange={(e) => { const s = new Set(elegidos); if (e.target.checked) s.add(d.idCredito); else s.delete(d.idCredito); onElegir(s); }} /></td>}
            <td className="num">{d.identificacion}</td>
            <td>{d.nombre}</td>
            <td>{d.consecutivo}</td>
            <td className="num">{d.numeroCuota} de {d.totalCuotas}{d.cuotasPendientes > 1 && <small>{d.cuotasPendientes} cuotas pendientes</small>}</td>
            <td className="num">{money(d.valorCuota)}</td>
            <td className="num">{d.mora ? money(d.mora) : '—'}</td>
            <td className="num"><strong>{money(d.total)}</strong></td>
            <td className="num">{money(d.saldoCapital)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot><tr><td colSpan={onElegir ? 7 : 6}>Total</td><td className="num">{money(total)}</td><td /></tr></tfoot>
    </table>
  </div>
);

/** Inline confirmation with a required reason (no window.confirm). */
export const MotivoBox: React.FC<{ id: string; label: string; boton: string; placeholder?: string; onConfirm: (motivo: string) => Promise<void> | void; onCancel: () => void }> = ({ id, label, boton, placeholder, onConfirm, onCancel }) => {
  const [motivo, setMotivo] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  return (
    <div className="rec-confirm">
      <label className="rec-field" htmlFor={id}><span>{label}</span><input id={id} autoFocus value={motivo} placeholder={placeholder} onChange={(e) => setMotivo(e.target.value)} /></label>
      <div className="rec-actions">
        <button type="button" className="rec-btn danger" disabled={busy || motivo.trim().length < 5} onClick={async () => { setBusy(true); try { await onConfirm(motivo.trim()); } finally { setBusy(false); } }}>{boton}</button>
        <button type="button" className="rec-btn link" onClick={onCancel}>Cancelar</button>
        <small className="rec-hint">Mínimo 5 caracteres; queda registrado.</small>
      </div>
    </div>
  );
};
