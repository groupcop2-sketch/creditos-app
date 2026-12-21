import React, { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import {
  contableApi, finMes, inicioMes, movimientosApi, NIVELES, numeroComprobante, saldo, valor,
  type Balance, type Catalogo, type Cuenta, type DiarioComprobante, type Mayor
} from './contabilidad.api';
import { fecha } from '../recaudo/recaudo.api';
import { errorMsg } from '../recaudo/recaudo.shared';
import { TablaLineas } from './ComprobantesTab';

type Props = { token: string };

/** Carga un reporte cada vez que cambian sus filtros y expone el resultado o el error. */
export function useReporte<T>(cargar: () => Promise<T>, deps: unknown[], listo = true) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!listo) { setData(null); return; }
    let vigente = true;
    setData(null);
    cargar().then((r) => { if (vigente) { setData(r); setError(''); } }).catch((e) => { if (vigente) setError(errorMsg(e, 'No se pudo generar el reporte')); });
    return () => { vigente = false; };
  }, deps);
  return { data, error };
}

export const Rango: React.FC<{ id: string; desde: string; hasta: string; onChange: (r: { desde: string; hasta: string }) => void; children?: React.ReactNode }> = ({ id, desde, hasta, onChange, children }) => (
  <div className="pc-toolbar cb-filtros">
    <label className="rec-field" htmlFor={`${id}-desde`}><span>Desde</span><input id={`${id}-desde`} type="date" value={desde} onChange={(e) => onChange({ desde: e.target.value, hasta })} /></label>
    <label className="rec-field" htmlFor={`${id}-hasta`}><span>Hasta</span><input id={`${id}-hasta`} type="date" value={hasta} onChange={(e) => onChange({ desde, hasta: e.target.value })} /></label>
    {children}
  </div>
);

export const Encabezado: React.FC<{ titulo: string; hint: string }> = ({ titulo, hint }) => (
  <header className="rec-head"><div><span className="section-kicker">Contabilidad</span><h1>{titulo}</h1><p className="rec-hint">{hint}</p></div></header>
);

/* ---------- Libro diario ---------- */
export const LibroDiario: React.FC<Props> = ({ token }) => {
  const [r, setR] = useState({ desde: inicioMes(), hasta: finMes() });
  const [tipo, setTipo] = useState('');
  const [tipos, setTipos] = useState<Catalogo[]>([]);
  useEffect(() => { movimientosApi.catalogo(token, 'tipos-comprobante').then(setTipos).catch(() => setTipos([])); }, [token]);
  const { data, error } = useReporte<DiarioComprobante[]>(() => movimientosApi.diario(token, { ...r, tipo }), [token, r.desde, r.hasta, tipo], Boolean(r.desde && r.hasta));
  const total = data?.reduce((s, c) => s + c.total, 0) ?? 0;
  return (
    <>
      <Encabezado titulo="Libro diario" hint="Comprobantes contabilizados en orden cronológico. Los anulados no aparecen. Máximo tres meses por consulta." />
      <section className="rec-panel flush">
        <Rango id="ld" {...r} onChange={setR}>
          <label className="rec-field" htmlFor="ld-tipo"><span>Tipo</span>
            <select id="ld-tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
              <option value="">Todos</option>{tipos.map((t) => <option key={t.codigo} value={t.codigo}>{t.codigo} · {t.nombre}</option>)}
            </select>
          </label>
        </Rango>
        {error && <p className="rec-callout bad cb-inset" role="alert">{error}</p>}
        {!data && !error && <div className="rec-empty">Generando libro diario…</div>}
        {data && !data.length && <div className="rec-empty"><BookOpen size={26} aria-hidden="true" /><span>No hay comprobantes contabilizados en este rango.</span></div>}
      </section>
      {data?.map((c) => (
        <section key={c.id} className="rec-panel flush">
          <div className="rec-panel-head"><h2>{numeroComprobante(c)} · {fecha(c.fecha)}</h2><span className="rec-hint">{c.descripcion}</span></div>
          <TablaLineas lineas={c.lineas} />
        </section>
      ))}
      {data && data.length > 0 && <p className="rec-hint">{data.length} comprobantes · total movido {valor(total)}</p>}
    </>
  );
};

/* ---------- Libro mayor ---------- */
export const LibroMayor: React.FC<Props> = ({ token }) => {
  const [r, setR] = useState({ desde: inicioMes(), hasta: finMes() });
  const [cuenta, setCuenta] = useState('');
  const [tercero, setTercero] = useState('');
  const [cuentas, setCuentas] = useState<Cuenta[]>([]);
  useEffect(() => { contableApi.cuentas(token).then(setCuentas).catch(() => setCuentas([])); }, [token]);
  const existe = cuentas.some((c) => c.codigo === cuenta);
  const { data, error } = useReporte<Mayor>(() => movimientosApi.mayor(token, { ...r, cuenta, tercero: tercero.trim() }), [token, r.desde, r.hasta, cuenta, tercero], existe && Boolean(r.desde && r.hasta));
  return (
    <>
      <Encabezado titulo="Libro mayor" hint="Movimientos de una cuenta y de todas sus subcuentas, con el saldo corrido según su naturaleza." />
      <section className="rec-panel flush">
        <Rango id="lm" {...r} onChange={setR}>
          <label className="rec-field cb-cuenta-filtro" htmlFor="lm-cuenta"><span>Cuenta</span>
            <input id="lm-cuenta" list="lm-cuentas" inputMode="numeric" value={cuenta} placeholder="Ej: 1105, 130505" onChange={(e) => setCuenta(e.target.value.replace(/\D/g, ''))} />
            <datalist id="lm-cuentas">{cuentas.map((c) => <option key={c.codigo} value={c.codigo}>{c.nombre}</option>)}</datalist>
          </label>
          <label className="rec-field" htmlFor="lm-tercero"><span>Tercero (opcional)</span><input id="lm-tercero" value={tercero} placeholder="Identificación" onChange={(e) => setTercero(e.target.value)} /></label>
        </Rango>
        {!existe && <div className="rec-empty"><BookOpen size={26} aria-hidden="true" /><span>{cuenta ? 'Esa cuenta no existe en el plan de cuentas.' : 'Escribe o elige una cuenta para ver su mayor.'}</span></div>}
        {error && <p className="rec-callout bad cb-inset" role="alert">{error}</p>}
        {existe && !data && !error && <div className="rec-empty">Generando libro mayor…</div>}
        {data && (
          <>
            <div className="rec-panel-head"><h2>{data.cuenta.codigo} · {data.cuenta.nombre}</h2><span className="rec-hint">Naturaleza {data.cuenta.naturaleza === 'D' ? 'débito' : 'crédito'}</span></div>
            <div className="rec-tscroll">
              <table className="rec-table">
                <thead><tr><th>Fecha</th><th>Comprobante</th><th>Cuenta</th><th>Tercero</th><th>Detalle</th><th className="num">Débito</th><th className="num">Crédito</th><th className="num">Saldo</th></tr></thead>
                <tbody>
                  <tr className="cb-saldo-ini"><td colSpan={7}>Saldo inicial al {fecha(r.desde)}</td><td className="num">{saldo(data.saldoInicial)}</td></tr>
                  {data.movimientos.map((m, i) => (
                    <tr key={i}>
                      <td>{fecha(m.fecha)}</td>
                      <td>{numeroComprobante(m)}</td>
                      <td className="pc-code">{m.cuenta}</td>
                      <td>{m.terceroNombre ?? '—'}{m.terceroIdentificacion && <small>{m.terceroIdentificacion}</small>}</td>
                      <td>{m.descripcion}</td>
                      <td className="num">{valor(m.debito)}</td>
                      <td className="num">{valor(m.credito)}</td>
                      <td className="num">{saldo(m.saldo)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr><td colSpan={5}>Saldo final al {fecha(r.hasta)}</td><td className="num">{valor(data.debitos)}</td><td className="num">{valor(data.creditos)}</td><td className="num">{saldo(data.saldoFinal)}</td></tr></tfoot>
              </table>
            </div>
            {data.truncado && <p className="rec-callout warn cb-inset">Se muestran los primeros 5.000 movimientos; los totales y el saldo final cubren solo esos. Acorta el rango.</p>}
          </>
        )}
      </section>
    </>
  );
};

/* ---------- Balance de comprobación ---------- */
export const BalanceComprobacion: React.FC<Props> = ({ token }) => {
  const [r, setR] = useState({ desde: inicioMes(), hasta: finMes() });
  const [nivel, setNivel] = useState(4);
  const { data, error } = useReporte<Balance>(() => movimientosApi.balance(token, { ...r, nivel }), [token, r.desde, r.hasta, nivel], Boolean(r.desde && r.hasta));
  const cuadra = data ? Math.round(data.totales.debitos * 100) === Math.round(data.totales.creditos * 100) : true;
  return (
    <>
      <Encabezado titulo="Balance de comprobación" hint="Saldo inicial, movimientos del rango y saldo final por cuenta. Los saldos van en el sentido de la naturaleza de cada cuenta." />
      <section className="rec-panel flush">
        <Rango id="bc" {...r} onChange={setR}>
          <label className="rec-field" htmlFor="bc-nivel"><span>Nivel de detalle</span>
            <select id="bc-nivel" value={nivel} onChange={(e) => setNivel(Number(e.target.value))}>
              {Object.entries(NIVELES).map(([n, label]) => <option key={n} value={n}>Hasta {label.toLowerCase()}</option>)}
            </select>
          </label>
        </Rango>
        {error && <p className="rec-callout bad cb-inset" role="alert">{error}</p>}
        {!data && !error && <div className="rec-empty">Generando balance…</div>}
        {data && !data.filas.length && <div className="rec-empty"><BookOpen size={26} aria-hidden="true" /><span>No hay saldos ni movimientos hasta esta fecha.</span></div>}
        {data && data.filas.length > 0 && (
          <div className="rec-tscroll pc-scroll">
            <table className="rec-table pc-table">
              <thead><tr><th>Código</th><th>Cuenta</th><th className="num">Saldo inicial</th><th className="num">Débitos</th><th className="num">Créditos</th><th className="num">Saldo final</th></tr></thead>
              <tbody>
                {data.filas.map((f) => (
                  <tr key={f.codigo} className={`pc-n${f.nivel}`}>
                    <td className="pc-code" style={{ paddingLeft: 14 + (f.nivel - 1) * 14 }}>{f.codigo}</td>
                    <td className="pc-name">{f.nombre}</td>
                    <td className="num">{saldo(f.saldoInicial)}</td>
                    <td className="num">{valor(f.debitos)}</td>
                    <td className="num">{valor(f.creditos)}</td>
                    <td className={`num ${f.saldoFinal < 0 ? 'cb-contra' : ''}`}>{saldo(f.saldoFinal)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><td colSpan={3}>Sumas del rango {cuadra ? '(cuadran)' : '(no cuadran: revisa los comprobantes)'}</td><td className="num">{valor(data.totales.debitos)}</td><td className="num">{valor(data.totales.creditos)}</td><td /></tr></tfoot>
            </table>
          </div>
        )}
      </section>
      {data && data.filas.some((f) => f.saldoFinal < 0) && <p className="rec-hint">Los saldos negativos (en rojo) van contra la naturaleza de la cuenta.</p>}
    </>
  );
};
