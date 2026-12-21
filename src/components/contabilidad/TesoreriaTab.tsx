import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, FileUp, Link2, Lock, LockOpen, Plus, Printer, Trash2, Unlink, Wand2 } from 'lucide-react';
import {
  contableApi, hoy, movimientosApi, numeroComprobante, saldo, tesoreriaApi, valor,
  type Arqueo, type Catalogo, type ComprobanteDetalle, type Conciliacion, type ConciliacionItem, type Cuenta, type CuentaTesoreria, type Tercero
} from './contabilidad.api';
import { adivinarMapeo, filasExtracto, leerCsv, type Mapeo } from './extracto';
import { Recibo } from './Recibo';
import { fecha, MESES } from '../recaudo/recaudo.api';
import { errorMsg, Pill, type Notify } from '../recaudo/recaudo.shared';

type Props = { token: string; notify: Notify; puedeOperar: boolean; abrirComprobante: (id: number) => void };
type Seccion = 'RC' | 'CE' | 'arqueo' | 'conciliacion';

const DENOMINACIONES = [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50];
const num = (v: string) => Number(v.includes(',') ? v.replace(/\./g, '').replace(',', '.') : v) || 0;
const centavos = (v: number) => Math.round(v * 100);

/** Catálogos compartidos: cuentas de caja y bancos, cuentas que reciben movimiento y centros de costo. */
function useCatalogos(token: string) {
  const [tesoreria, setTesoreria] = useState<CuentaTesoreria[]>([]);
  const [cuentas, setCuentas] = useState<Cuenta[]>([]);
  const [centros, setCentros] = useState<Catalogo[]>([]);
  const recargar = useCallback(() => tesoreriaApi.cuentas(token).then(setTesoreria).catch(() => setTesoreria([])), [token]);
  useEffect(() => {
    void recargar();
    contableApi.cuentas(token).then(setCuentas).catch(() => setCuentas([]));
    movimientosApi.catalogo(token, 'centros-costo').then((c) => setCentros(c.filter((x) => x.activo))).catch(() => setCentros([]));
  }, [token, recargar]);
  return useMemo(() => {
    const todas = new Map(cuentas.map((c) => [c.codigo, c]));
    const movibles = cuentas.filter((c) => c.activa && c.aceptaMovimiento);
    const nombre = (codigo: string) => {
      const c = todas.get(codigo);
      return c ? [c.codigoPadre && todas.get(c.codigoPadre)?.nombre, c.nombre].filter(Boolean).join(' › ') : '';
    };
    return { tesoreria, movibles, centros, nombre, esMovible: (c: string) => movibles.some((x) => x.codigo === c), recargar };
  }, [tesoreria, cuentas, centros, recargar]);
}
type Cat = ReturnType<typeof useCatalogos>;

const etiquetaCuenta = (c: CuentaTesoreria) => `${c.codigo} · ${c.nombrePadre ? `${c.nombrePadre} › ` : ''}${c.nombre}`;

/** Recibos de caja, comprobantes de egreso, arqueo de caja y conciliación bancaria. */
export const TesoreriaTab: React.FC<Props> = (props) => {
  const [seccion, setSeccion] = useState<Seccion>('RC');
  const cat = useCatalogos(props.token);
  return (
    <>
      <header className="rec-head">
        <div>
          <span className="section-kicker">Contabilidad</span>
          <h1>Tesorería</h1>
          <p className="rec-hint">Caja y bancos: cuentas del disponible (clase 11) que reciben movimiento.</p>
        </div>
      </header>
      <div className="rec-tiles">
        {cat.tesoreria.length ? cat.tesoreria.slice(0, 6).map((c) => (
          <div key={c.codigo}><span>{c.tipo === 'CAJA' ? 'Caja' : 'Banco'} · {c.codigo}</span><strong className={c.saldo < 0 ? 'cb-contra' : ''}>{saldo(c.saldo)}</strong><small className="rec-hint">{c.nombre}</small></div>
        )) : <div><span>Caja y bancos</span><strong>—</strong><small className="rec-hint">Crea auxiliares bajo 1105 (caja) y 1110 (bancos) en el plan de cuentas.</small></div>}
      </div>
      <div className="pc-chips cb-secciones" role="group" aria-label="Secciones de tesorería">
        {([['RC', 'Recibo de caja'], ['CE', 'Comprobante de egreso'], ['arqueo', 'Arqueo de caja'], ['conciliacion', 'Conciliación bancaria']] as const).map(([k, label]) => (
          <button key={k} type="button" className={seccion === k ? 'active' : ''} aria-pressed={seccion === k} onClick={() => setSeccion(k)}>{label}</button>
        ))}
      </div>
      <datalist id="ts-cuentas">{cat.movibles.map((c) => <option key={c.codigo} value={c.codigo}>{cat.nombre(c.codigo)}</option>)}</datalist>
      {(seccion === 'RC' || seccion === 'CE') && <ReciboForm key={seccion} {...props} tipo={seccion} cat={cat} />}
      {seccion === 'arqueo' && <ArqueoSeccion {...props} cat={cat} />}
      {seccion === 'conciliacion' && <ConciliacionSeccion {...props} cat={cat} />}
    </>
  );
};

const CuentaInput: React.FC<{ id: string; label: string; value: string; cat: Cat; onChange: (v: string) => void; required?: boolean }> = ({ id, label, value, cat, onChange, required }) => (
  <label className="rec-field cb-cuenta" htmlFor={id}><span>{label}</span>
    <input id={id} list="ts-cuentas" inputMode="numeric" required={required} value={value} aria-invalid={Boolean(value) && !cat.esMovible(value)}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} />
    <small className="rec-hint">{value ? cat.nombre(value) || 'No existe o no recibe movimiento' : ''}</small>
  </label>
);

/* ---------- Recibo de caja / comprobante de egreso ---------- */
type Concepto = { key: number; cuenta: string; detalle: string; valor: string; centroCosto: string };
let k = 1;
const concepto = (): Concepto => ({ key: k++, cuenta: '', detalle: '', valor: '', centroCosto: '' });

const ReciboForm: React.FC<Props & { tipo: 'RC' | 'CE'; cat: Cat }> = ({ token, notify, puedeOperar, tipo, cat }) => {
  const [caja, setCaja] = useState('');
  const [f, setF] = useState(hoy());
  const [tercero, setTercero] = useState({ identificacion: '', nombre: '' });
  const [terceros, setTerceros] = useState<Tercero[]>([]);
  const [descripcion, setDescripcion] = useState('');
  const [conceptos, setConceptos] = useState<Concepto[]>([concepto()]);
  const [hecho, setHecho] = useState<ComprobanteDetalle | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const busqueda = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { if (!caja && cat.tesoreria[0]) setCaja(cat.tesoreria[0].codigo); }, [cat.tesoreria, caja]);

  const total = conceptos.reduce((s, c) => s + centavos(num(c.valor)), 0);
  const entra = tipo === 'RC';
  const set = (key: number, p: Partial<Concepto>) => setConceptos((cs) => cs.map((c) => (c.key === key ? { ...c, ...p } : c)));
  const buscarTercero = (identificacion: string) => {
    const conocido = terceros.find((t) => t.identificacion === identificacion);
    setTercero({ identificacion, nombre: conocido ? conocido.nombre : tercero.nombre });
    clearTimeout(busqueda.current);
    if (identificacion.trim().length >= 2 && !conocido) busqueda.current = setTimeout(() => { movimientosApi.terceros(token, identificacion.trim()).then(setTerceros).catch(() => undefined); }, 250);
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!total) { setError('Escribe el valor de al menos un concepto'); return; }
    setBusy(true); setError('');
    const t = { terceroIdentificacion: tercero.identificacion.trim() || null, terceroNombre: tercero.nombre.trim() || null };
    const usados = conceptos.filter((c) => num(c.valor) > 0);
    try {
      const c = await movimientosApi.crear(token, {
        tipo, fecha: f, descripcion,
        lineas: [
          { cuenta: caja, ...t, centroCosto: null, descripcion: descripcion.slice(0, 300), debito: entra ? total / 100 : 0, credito: entra ? 0 : total / 100 },
          ...usados.map((x) => ({
            cuenta: x.cuenta, ...t, centroCosto: x.centroCosto || null, descripcion: (x.detalle || descripcion).slice(0, 300),
            debito: entra ? 0 : num(x.valor), credito: entra ? num(x.valor) : 0
          }))
        ]
      });
      notify(`${numeroComprobante(c)} registrado`, 'success');
      setHecho(c);
      void cat.recargar();
    } catch (err) { setError(errorMsg(err, 'No se pudo registrar')); }
    finally { setBusy(false); }
  };

  if (hecho) {
    return (
      <section className="rec-panel">
        <div className="rec-actions">
          <button type="button" className="rec-btn primary" onClick={() => window.print()}><Printer size={15} aria-hidden="true" /> Imprimir</button>
          <button type="button" className="rec-btn" onClick={() => { setHecho(null); setConceptos([concepto()]); setDescripcion(''); setTercero({ identificacion: '', nombre: '' }); }}>
            <Plus size={15} aria-hidden="true" /> Nuevo {entra ? 'recibo' : 'egreso'}
          </button>
        </div>
        <div className="cb-print"><Recibo c={hecho} /></div>
      </section>
    );
  }
  if (!puedeOperar) return <p className="rec-callout warn">Tu rol no tiene permiso para registrar comprobantes.</p>;
  return (
    <form className="rec-stack" onSubmit={guardar}>
      <section className="rec-panel">
        <div className="rec-form-grid">
          <label className="rec-field" htmlFor="ts-caja"><span>{entra ? 'Ingresa a *' : 'Sale de *'}</span>
            <select id="ts-caja" required value={caja} onChange={(e) => setCaja(e.target.value)}>
              {!cat.tesoreria.length && <option value="">No hay cuentas de caja o bancos</option>}
              {cat.tesoreria.map((c) => <option key={c.codigo} value={c.codigo}>{etiquetaCuenta(c)}</option>)}
            </select>
          </label>
          <label className="rec-field" htmlFor="ts-fecha"><span>Fecha *</span><input id="ts-fecha" type="date" required value={f} onChange={(e) => setF(e.target.value)} /></label>
          <label className="rec-field" htmlFor="ts-tid"><span>{entra ? 'Recibido de' : 'Pagado a'} (identificación) *</span>
            <input id="ts-tid" list="ts-terceros" required maxLength={20} value={tercero.identificacion} onChange={(e) => buscarTercero(e.target.value)} />
            <datalist id="ts-terceros">{terceros.map((t) => <option key={t.identificacion} value={t.identificacion}>{t.nombre} · {t.origen}</option>)}</datalist>
          </label>
          <label className="rec-field" htmlFor="ts-tnom"><span>Nombre *</span>
            <input id="ts-tnom" required maxLength={200} value={tercero.nombre} onChange={(e) => setTercero({ ...tercero, nombre: e.target.value })} />
          </label>
          <label className="rec-field cb-span2" htmlFor="ts-desc"><span>Por concepto de *</span>
            <input id="ts-desc" required minLength={3} maxLength={300} value={descripcion} placeholder={entra ? 'Ej: Abono a crédito, reintegro…' : 'Ej: Pago de arriendo de diciembre'} onChange={(e) => setDescripcion(e.target.value)} />
          </label>
        </div>
      </section>
      <section className="rec-panel flush">
        <div className="rec-panel-head"><h2>Imputación</h2><span className="rec-hint">{entra ? 'Cuentas que se acreditan' : 'Cuentas que se debitan'}; la caja o el banco se mueve por el total.</span></div>
        <div className="rec-tscroll">
          <table className="rec-table cb-lineas">
            <thead><tr><th>Cuenta</th><th>Detalle</th><th>C. costo</th><th className="num">Valor</th><th><span className="sr-only">Acciones</span></th></tr></thead>
            <tbody>
              {conceptos.map((c, i) => (
                <tr key={c.key}>
                  <td className="cb-cuenta">
                    <input list="ts-cuentas" inputMode="numeric" required aria-label={`Cuenta ${i + 1}`} value={c.cuenta} aria-invalid={Boolean(c.cuenta) && !cat.esMovible(c.cuenta)}
                      onChange={(e) => set(c.key, { cuenta: e.target.value.replace(/\D/g, '') })} />
                    <small>{c.cuenta ? cat.nombre(c.cuenta) || 'No existe o no recibe movimiento' : ''}</small>
                  </td>
                  <td><input aria-label={`Detalle ${i + 1}`} maxLength={300} value={c.detalle} onChange={(e) => set(c.key, { detalle: e.target.value })} /></td>
                  <td>
                    <select aria-label={`Centro de costo ${i + 1}`} value={c.centroCosto} onChange={(e) => set(c.key, { centroCosto: e.target.value })}>
                      <option value="">—</option>{cat.centros.map((x) => <option key={x.codigo} value={x.codigo}>{x.codigo}</option>)}
                    </select>
                  </td>
                  <td className="num"><input className="cb-valor" inputMode="decimal" required aria-label={`Valor ${i + 1}`} value={c.valor} placeholder="0,00"
                    onChange={(e) => set(c.key, { valor: e.target.value.replace(/[^\d.,]/g, '') })} /></td>
                  <td><button type="button" className="rec-btn link danger" disabled={conceptos.length === 1} aria-label={`Quitar concepto ${i + 1}`}
                    onClick={() => setConceptos((cs) => cs.filter((x) => x.key !== c.key))}><Trash2 size={14} aria-hidden="true" /></button></td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr>
              <td colSpan={3}><button type="button" className="rec-btn" onClick={() => setConceptos((cs) => [...cs, concepto()])}><Plus size={15} aria-hidden="true" /> Agregar concepto</button></td>
              <td className="num">{valor(total / 100)}</td><td />
            </tr></tfoot>
          </table>
        </div>
      </section>
      {error && <p className="rec-callout bad" role="alert">{error}</p>}
      <div className="rec-actions">
        <span className="rec-spacer" />
        <button type="submit" className="rec-btn primary" disabled={busy || !total || !caja}>{busy ? 'Registrando…' : `Registrar ${entra ? 'recibo' : 'egreso'} por ${valor(total / 100)}`}</button>
      </div>
    </form>
  );
};

/* ---------- Arqueo de caja ---------- */
const ArqueoSeccion: React.FC<Props & { cat: Cat }> = ({ token, notify, puedeOperar, abrirComprobante, cat }) => {
  const cajas = cat.tesoreria.filter((c) => c.tipo === 'CAJA');
  const [caja, setCaja] = useState('');
  const [f, setF] = useState(hoy());
  const [cant, setCant] = useState<Record<number, string>>({});
  const [otros, setOtros] = useState('');
  const [observacion, setObservacion] = useState('');
  const [ajustar, setAjustar] = useState(false);
  const [cuentaAjuste, setCuentaAjuste] = useState('');
  const [libros, setLibros] = useState<number | null>(null);
  const [historial, setHistorial] = useState<Arqueo[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!caja && cajas[0]) setCaja(cajas[0].codigo); }, [cajas, caja]);
  const cargarHistorial = useCallback(() => tesoreriaApi.arqueos(token, caja || undefined).then(setHistorial).catch(() => setHistorial([])), [token, caja]);
  useEffect(() => { void cargarHistorial(); }, [cargarHistorial]);
  useEffect(() => {
    if (!caja || !f) return;
    setLibros(null);
    movimientosApi.mayor(token, { cuenta: caja, desde: f, hasta: f }).then((m) => setLibros(m.saldoFinal)).catch(() => setLibros(null));
  }, [token, caja, f]);

  const contadoC = DENOMINACIONES.reduce((s, d) => s + d * 100 * Math.trunc(Number(cant[d] || 0)), 0) + centavos(num(otros));
  const diferencia = libros === null ? null : contadoC - centavos(libros);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const a = await tesoreriaApi.crearArqueo(token, {
        cuenta: caja, fecha: f, otros: num(otros), observacion,
        denominaciones: Object.fromEntries(Object.entries(cant).filter(([, v]) => Number(v) > 0).map(([d, v]) => [d, Math.trunc(Number(v))])),
        ...(ajustar && cuentaAjuste ? { ajuste: { cuenta: cuentaAjuste } } : {})
      });
      notify(a.diferencia === 0 ? 'Arqueo registrado: la caja cuadra' : `Arqueo registrado con ${a.diferencia > 0 ? 'sobrante' : 'faltante'} de ${valor(Math.abs(a.diferencia))}${a.comprobanteAjuste ? ` (ajuste ${a.comprobanteAjuste})` : ''}`, a.diferencia === 0 ? 'success' : 'warning');
      setCant({}); setOtros(''); setObservacion(''); setAjustar(false);
      await cargarHistorial(); void cat.recargar();
    } catch (err) { notify(errorMsg(err, 'No se pudo registrar el arqueo'), 'error'); }
    finally { setBusy(false); }
  };

  if (!cajas.length) return <p className="rec-callout warn">No hay cuentas de caja (1105) que reciban movimiento. Crea una auxiliar, por ejemplo 11050501 Caja general.</p>;
  return (
    <>
      {puedeOperar && (
        <form className="rec-panel" onSubmit={guardar}>
          <div className="rec-form-grid">
            <label className="rec-field" htmlFor="aq-caja"><span>Caja</span>
              <select id="aq-caja" value={caja} onChange={(e) => setCaja(e.target.value)}>{cajas.map((c) => <option key={c.codigo} value={c.codigo}>{etiquetaCuenta(c)}</option>)}</select>
            </label>
            <label className="rec-field" htmlFor="aq-fecha"><span>Fecha del arqueo</span><input id="aq-fecha" type="date" required max={hoy()} value={f} onChange={(e) => setF(e.target.value)} /></label>
          </div>
          <div className="aq-grid">
            {DENOMINACIONES.map((d) => (
              <label key={d} className="aq-den" htmlFor={`aq-${d}`}>
                <span>{d >= 1000 ? 'Billete' : 'Moneda'} {valor(d).replace(',00', '')}</span>
                <input id={`aq-${d}`} type="number" min={0} step={1} inputMode="numeric" value={cant[d] ?? ''} placeholder="0" onChange={(e) => setCant({ ...cant, [d]: e.target.value })} />
                <small>{valor(d * Math.trunc(Number(cant[d] || 0)))}</small>
              </label>
            ))}
            <label className="aq-den" htmlFor="aq-otros"><span>Cheques y vales</span>
              <input id="aq-otros" inputMode="decimal" value={otros} placeholder="0,00" onChange={(e) => setOtros(e.target.value.replace(/[^\d.,]/g, ''))} /><small />
            </label>
          </div>
          <div className="rec-tiles">
            <div><span>Contado</span><strong>{saldo(contadoC / 100)}</strong></div>
            <div><span>Saldo en libros al {fecha(f)}</span><strong>{libros === null ? '…' : saldo(libros)}</strong></div>
            <div><span>Diferencia</span><strong className={diferencia ? 'cb-contra' : ''}>{diferencia === null ? '…' : `${diferencia > 0 ? 'Sobrante ' : diferencia < 0 ? 'Faltante ' : ''}${saldo(Math.abs(diferencia) / 100)}`}</strong></div>
          </div>
          {diferencia !== null && diferencia !== 0 && (
            <div className="pc-switches">
              <label><input type="checkbox" checked={ajustar} onChange={(e) => setAjustar(e.target.checked)} />
                <span><strong>Registrar el ajuste en libros</strong><small>Crea una nota contable que lleva la caja al valor contado, contra la cuenta que elijas (p. ej. cuenta por cobrar al cajero o gastos diversos).</small></span>
              </label>
              {ajustar && <CuentaInput id="aq-ajuste" label="Cuenta de la contrapartida" value={cuentaAjuste} cat={cat} onChange={setCuentaAjuste} required />}
            </div>
          )}
          <label className="rec-field" htmlFor="aq-obs"><span>Observación</span><input id="aq-obs" maxLength={300} value={observacion} onChange={(e) => setObservacion(e.target.value)} /></label>
          <div className="rec-actions"><span className="rec-spacer" />
            <button type="submit" className="rec-btn primary" disabled={busy || libros === null || (ajustar && !cat.esMovible(cuentaAjuste))}>{busy ? 'Guardando…' : 'Registrar arqueo'}</button>
          </div>
        </form>
      )}
      <section className="rec-panel flush">
        <div className="rec-panel-head"><h2>Arqueos anteriores</h2></div>
        <div className="rec-tscroll">
          <table className="rec-table">
            <thead><tr><th>Fecha</th><th>Caja</th><th className="num">Libros</th><th className="num">Contado</th><th className="num">Diferencia</th><th>Ajuste</th><th>Registró</th></tr></thead>
            <tbody>
              {historial.map((a) => (
                <tr key={a.id}>
                  <td>{fecha(a.fecha)}</td><td className="pc-code">{a.cuenta}</td>
                  <td className="num">{saldo(a.saldoLibros)}</td><td className="num">{saldo(a.contado)}</td>
                  <td className="num">{a.diferencia ? <Pill tone={a.diferencia > 0 ? 'warn' : 'bad'}>{saldo(a.diferencia)}</Pill> : <Pill tone="good">Cuadra</Pill>}</td>
                  <td>{a.idComprobanteAjuste ? <button type="button" className="rec-btn link cb-num" onClick={() => abrirComprobante(a.idComprobanteAjuste!)}>{a.comprobanteAjuste}</button> : '—'}</td>
                  <td>{a.usuario ?? '—'}{a.observacion && <small>{a.observacion}</small>}</td>
                </tr>
              ))}
              {!historial.length && <tr><td colSpan={7} className="rec-muted">Aún no hay arqueos de esta caja.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
};

/* ---------- Conciliación bancaria ---------- */
const ConciliacionSeccion: React.FC<Props & { cat: Cat }> = (props) => {
  const { token, notify, puedeOperar, cat } = props;
  const bancos = cat.tesoreria.filter((c) => c.tipo === 'BANCO');
  const [lista, setLista] = useState<ConciliacionItem[]>([]);
  const [abierta, setAbierta] = useState<number | null>(null);
  const [nueva, setNueva] = useState(() => { const [y, m] = hoy().split('-').map(Number); return { cuenta: '', anio: y, mes: m, saldoExtracto: '' }; });
  const cargar = useCallback(() => tesoreriaApi.conciliaciones(token).then(setLista).catch(() => setLista([])), [token]);
  useEffect(() => { void cargar(); }, [cargar]);
  useEffect(() => { if (!nueva.cuenta && bancos[0]) setNueva((n) => ({ ...n, cuenta: bancos[0].codigo })); }, [bancos, nueva.cuenta]);

  const crear = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { id } = await tesoreriaApi.crearConciliacion(token, { ...nueva, saldoExtracto: num(nueva.saldoExtracto) });
      await cargar();
      setAbierta(id);
    } catch (err) { notify(errorMsg(err, 'No se pudo crear la conciliación'), 'error'); }
  };

  if (abierta) return <DetalleConciliacion {...props} id={abierta} onVolver={() => { setAbierta(null); void cargar(); }} />;
  if (!bancos.length) return <p className="rec-callout warn">No hay cuentas de bancos (1110 o 1120) que reciban movimiento. Crea una auxiliar por cuenta bancaria, por ejemplo 11100501 Bancolombia ahorros.</p>;
  return (
    <>
      {puedeOperar && (
        <form className="rec-panel" onSubmit={crear}>
          <div className="rec-panel-head cb-flush-head"><h2>Nueva conciliación</h2><span className="rec-hint">Una por cuenta y mes. Los movimientos anteriores a la primera conciliación de la cuenta se dan por conciliados.</span></div>
          <div className="rec-form-grid">
            <label className="rec-field" htmlFor="cn-cuenta"><span>Cuenta bancaria</span>
              <select id="cn-cuenta" value={nueva.cuenta} onChange={(e) => setNueva({ ...nueva, cuenta: e.target.value })}>{bancos.map((c) => <option key={c.codigo} value={c.codigo}>{etiquetaCuenta(c)}</option>)}</select>
            </label>
            <label className="rec-field" htmlFor="cn-mes"><span>Mes</span>
              <select id="cn-mes" value={nueva.mes} onChange={(e) => setNueva({ ...nueva, mes: Number(e.target.value) })}>{MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
            </label>
            <label className="rec-field" htmlFor="cn-anio"><span>Año</span><input id="cn-anio" type="number" min={2000} max={2100} value={nueva.anio} onChange={(e) => setNueva({ ...nueva, anio: Number(e.target.value) })} /></label>
            <label className="rec-field" htmlFor="cn-saldo"><span>Saldo final del extracto</span><input id="cn-saldo" inputMode="decimal" value={nueva.saldoExtracto} placeholder="0,00" onChange={(e) => setNueva({ ...nueva, saldoExtracto: e.target.value.replace(/[^\d.,-]/g, '') })} /></label>
            <button type="submit" className="rec-btn primary"><Plus size={15} aria-hidden="true" /> Crear</button>
          </div>
        </form>
      )}
      <section className="rec-panel flush">
        <div className="rec-panel-head"><h2>Conciliaciones</h2></div>
        <div className="rec-tscroll">
          <table className="rec-table">
            <thead><tr><th>Mes</th><th>Cuenta</th><th className="num">Saldo extracto</th><th>Estado</th></tr></thead>
            <tbody>
              {lista.map((c) => (
                <tr key={c.id}>
                  <td><button type="button" className="rec-btn link cb-num" onClick={() => setAbierta(c.id)}>{MESES[c.mes - 1]} {c.anio}</button></td>
                  <td><span className="pc-code">{c.cuenta}</span><small>{c.nombreCuenta}</small></td>
                  <td className="num">{saldo(c.saldoExtracto)}</td>
                  <td><Pill tone={c.estado === 'CERRADA' ? 'good' : 'info'}>{c.estado === 'CERRADA' ? 'Cerrada' : 'Abierta'}</Pill></td>
                </tr>
              ))}
              {!lista.length && <tr><td colSpan={4} className="rec-muted">Aún no hay conciliaciones.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
};

const DetalleConciliacion: React.FC<Props & { cat: Cat; id: number; onVolver: () => void }> = ({ token, notify, puedeOperar, abrirComprobante, cat, id, onVolver }) => {
  const [d, setD] = useState<Conciliacion | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [registrando, setRegistrando] = useState<{ idExtracto: number; cuenta: string; descripcion: string } | null>(null);
  const [cargando, setCargando] = useState(false);
  const [saldoExt, setSaldoExt] = useState('');
  const [busy, setBusy] = useState(false);

  const correr = useCallback(async (fn: () => Promise<Conciliacion>, ok?: string) => {
    setBusy(true);
    try { const r = await fn(); setD(r); setSaldoExt(String(r.saldoExtracto).replace('.', ',')); if (ok) notify(ok, 'success'); return true; }
    catch (e) { notify(errorMsg(e, 'No se pudo completar la acción'), 'error'); return false; }
    finally { setBusy(false); }
  }, [notify]);
  useEffect(() => { void correr(() => tesoreriaApi.conciliacion(token, id)); }, [token, id, correr]);

  if (!d) return <p className="muted-note">Cargando conciliación…</p>;
  const abierta = d.estado === 'ABIERTA' && puedeOperar;
  const r = d.resumen;
  const extSel = d.extracto.find((e) => e.id === sel);
  const pendientesExtracto = d.extracto.filter((e) => e.idLinea === null).length;
  const pendientesLibro = d.libro.filter((l) => l.idExtracto === null || l.cruceEn !== id).length;

  return (
    <>
      <div><button type="button" className="rec-btn link" onClick={onVolver}>← Volver a conciliaciones</button></div>
      <section className="rec-panel">
        <div className="rec-doc-head">
          <div>
            <span className="section-kicker">Conciliación bancaria</span>
            <h2>{MESES[d.mes - 1]} {d.anio} · {d.cuenta}</h2>
            <small>{d.nombreCuenta}</small>
          </div>
          <div className="rec-actions">
            <Pill tone={d.estado === 'CERRADA' ? 'good' : 'info'}>{d.estado === 'CERRADA' ? 'Cerrada' : 'Abierta'}</Pill>
            {abierta && <button type="button" className="rec-btn" disabled={busy} onClick={() => setCargando(true)}><FileUp size={15} aria-hidden="true" /> Cargar extracto</button>}
            {abierta && <button type="button" className="rec-btn" disabled={busy || !pendientesExtracto} onClick={() => void correr(async () => { const x = await tesoreriaApi.auto(token, id); notify(`${x.cruces} cruces automáticos`, x.cruces ? 'success' : 'info'); return x.detalle; })}><Wand2 size={15} aria-hidden="true" /> Cruce automático</button>}
            {abierta && <button type="button" className="rec-btn primary" disabled={busy || r.diferencia !== 0} title={r.diferencia ? 'La diferencia debe ser cero' : ''} onClick={() => void correr(() => tesoreriaApi.cerrar(token, id), 'Conciliación cerrada')}><Lock size={15} aria-hidden="true" /> Cerrar</button>}
            {d.estado === 'CERRADA' && puedeOperar && <button type="button" className="rec-btn" disabled={busy} onClick={() => void correr(() => tesoreriaApi.reabrir(token, id), 'Conciliación reabierta')}><LockOpen size={15} aria-hidden="true" /> Reabrir</button>}
            <button type="button" className="rec-btn" onClick={() => window.print()}><Printer size={15} aria-hidden="true" /> Imprimir</button>
          </div>
        </div>

        <div className="cb-print cn-resumen">
          <h3 className="cb-print-only">Conciliación bancaria {MESES[d.mes - 1]} {d.anio} · {d.cuenta} {d.nombreCuenta}</h3>
          <table className="rec-table">
            <tbody>
              <tr><td>Saldo en libros al {fecha(d.fin)}</td><td className="num">{saldo(r.saldoLibros)}</td></tr>
              <tr><td>(−) Consignaciones en libros que el banco aún no refleja</td><td className="num">{saldo(-r.librosNoEnBancoEntradas)}</td></tr>
              <tr><td>(+) Cheques y egresos en libros que el banco aún no refleja</td><td className="num">{saldo(-r.librosNoEnBancoSalidas)}</td></tr>
              <tr><td>(+) Abonos del banco sin registrar en libros</td><td className="num">{saldo(r.bancoNoEnLibrosEntradas)}</td></tr>
              <tr><td>(−) Cargos del banco sin registrar en libros</td><td className="num">{saldo(r.bancoNoEnLibrosSalidas)}</td></tr>
              <tr className="cb-saldo-ini"><td>Saldo conciliado</td><td className="num">{saldo(r.saldoCalculado)}</td></tr>
              <tr><td>
                Saldo según extracto
                {abierta && (
                  <span className="cn-saldo">
                    <input aria-label="Saldo final del extracto" inputMode="decimal" value={saldoExt} onChange={(e) => setSaldoExt(e.target.value.replace(/[^\d.,-]/g, ''))} />
                    <button type="button" className="rec-btn link" disabled={busy || num(saldoExt) === d.saldoExtracto} onClick={() => void correr(() => tesoreriaApi.saldoExtracto(token, id, num(saldoExt)))}>Guardar</button>
                  </span>
                )}
              </td><td className="num">{saldo(r.saldoExtracto)}</td></tr>
            </tbody>
            <tfoot><tr><td>Diferencia</td><td className={`num ${r.diferencia ? 'cb-contra' : ''}`}>{saldo(r.diferencia)}</td></tr></tfoot>
          </table>
          {r.diferencia !== 0 && <p className="rec-callout warn">La diferencia debe ser cero para cerrar: revisa el saldo del extracto, que el extracto esté completo y que todo lo del banco esté en libros.</p>}
        </div>
        {d.estado === 'CERRADA' && <p className="rec-hint">Resumen guardado al cerrar. Para cambiar cruces, reabre la conciliación.</p>}
      </section>

      {cargando && <CargaExtracto onCancel={() => setCargando(false)} onCargar={async (lineas, reemplazar) => {
        if (await correr(() => tesoreriaApi.cargarExtracto(token, id, lineas, reemplazar), `${lineas.length} líneas cargadas`)) setCargando(false);
      }} />}

      <div className="rec-two cn-two">
        <section className="rec-panel flush">
          <div className="rec-panel-head"><h2>Extracto</h2><span className="rec-hint">{pendientesExtracto} sin cruzar{sel ? ' · elige la línea del libro' : ''}</span></div>
          <div className="rec-tscroll">
            <table className="rec-table cn-table">
              <thead><tr><th>Fecha</th><th>Descripción</th><th className="num">Valor</th><th><span className="sr-only">Acciones</span></th></tr></thead>
              <tbody>
                {d.extracto.map((e) => (
                  <React.Fragment key={e.id}>
                    <tr className={`${e.idLinea ? 'cn-ok' : ''} ${sel === e.id ? 'cn-sel' : ''}`}>
                      <td>{fecha(e.fecha)}{e.idConciliacion !== id && <small>mes anterior</small>}</td>
                      <td>{e.descripcion}{e.referencia && <small>{e.referencia}</small>}</td>
                      <td className="num">{saldo(e.valor)}</td>
                      <td><div className="rec-row-actions">
                        {e.idLinea ? (
                          <>
                            <Check size={15} className="cn-check" aria-label="Cruzada" />
                            {abierta && <button type="button" className="rec-btn link" title="Descruzar" aria-label="Descruzar" disabled={busy} onClick={() => void correr(() => tesoreriaApi.cruzar(token, id, e.id, null))}><Unlink size={14} aria-hidden="true" /></button>}
                          </>
                        ) : abierta && (
                          <>
                            <button type="button" className="rec-btn link" aria-pressed={sel === e.id} onClick={() => setSel(sel === e.id ? null : e.id)}><Link2 size={14} aria-hidden="true" /> {sel === e.id ? 'Cancelar' : 'Cruzar'}</button>
                            <button type="button" className="rec-btn link" onClick={() => setRegistrando({ idExtracto: e.id, cuenta: '', descripcion: e.descripcion })}>Registrar</button>
                          </>
                        )}
                      </div></td>
                    </tr>
                    {registrando?.idExtracto === e.id && (
                      <tr><td colSpan={4}>
                        <div className="cn-registrar">
                          <CuentaInput id="cn-reg-cuenta" label={`Contrapartida (${e.valor > 0 ? 'se acredita' : 'se debita'})`} value={registrando.cuenta} cat={cat} onChange={(v) => setRegistrando({ ...registrando, cuenta: v })} required />
                          <label className="rec-field" htmlFor="cn-reg-desc"><span>Descripción</span><input id="cn-reg-desc" maxLength={300} value={registrando.descripcion} onChange={(ev) => setRegistrando({ ...registrando, descripcion: ev.target.value })} /></label>
                          <div className="rec-actions">
                            <button type="button" className="rec-btn primary" disabled={busy || !cat.esMovible(registrando.cuenta)}
                              onClick={() => void correr(() => tesoreriaApi.registrar(token, id, e.id, { cuenta: registrando.cuenta, descripcion: registrando.descripcion }), 'Nota bancaria registrada y cruzada').then((ok) => ok && setRegistrando(null))}>Registrar nota bancaria</button>
                            <button type="button" className="rec-btn link" onClick={() => setRegistrando(null)}>Cancelar</button>
                          </div>
                        </div>
                      </td></tr>
                    )}
                  </React.Fragment>
                ))}
                {!d.extracto.length && <tr><td colSpan={4} className="rec-muted">Carga el extracto del banco para empezar.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rec-panel flush">
          <div className="rec-panel-head"><h2>Libro</h2><span className="rec-hint">{pendientesLibro} sin cruzar</span></div>
          <div className="rec-tscroll">
            <table className="rec-table cn-table">
              <thead><tr><th>Fecha</th><th>Comprobante</th><th className="num">Valor</th><th><span className="sr-only">Acciones</span></th></tr></thead>
              <tbody>
                {d.libro.map((l) => {
                  const aqui = l.idExtracto !== null && l.cruceEn === id;
                  const otroMes = l.idExtracto !== null && l.cruceEn !== id;
                  const puedeCruzar = abierta && extSel && !l.idExtracto && centavos(l.valor) === centavos(extSel.valor);
                  return (
                    <tr key={l.id} className={`${aqui ? 'cn-ok' : ''} ${puedeCruzar ? 'cn-candidato' : ''}`}>
                      <td>{fecha(l.fecha)}</td>
                      <td><button type="button" className="rec-btn link cb-num" onClick={() => abrirComprobante(l.idComprobante)}>{l.comprobante}</button><small>{l.tercero ?? l.descripcion}</small></td>
                      <td className="num">{saldo(l.valor)}</td>
                      <td><div className="rec-row-actions">
                        {aqui && <Check size={15} className="cn-check" aria-label="Cruzada" />}
                        {otroMes && <small className="rec-hint">cruzada en un mes posterior</small>}
                        {puedeCruzar && <button type="button" className="rec-btn link" disabled={busy} onClick={() => void correr(() => tesoreriaApi.cruzar(token, id, extSel.id, l.id)).then((ok) => ok && setSel(null))}><Link2 size={14} aria-hidden="true" /> Cruzar aquí</button>}
                      </div></td>
                    </tr>
                  );
                })}
                {!d.libro.length && <tr><td colSpan={4} className="rec-muted">No hay movimientos de esta cuenta en el periodo.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
};

/* ---------- Carga del extracto ---------- */
const CargaExtracto: React.FC<{ onCancel: () => void; onCargar: (lineas: ReturnType<typeof filasExtracto>['lineas'], reemplazar: boolean) => Promise<void> }> = ({ onCancel, onCargar }) => {
  const [texto, setTexto] = useState('');
  const [mapeo, setMapeo] = useState<Mapeo | null>(null);
  const [reemplazar, setReemplazar] = useState(true);
  const filas = useMemo(() => leerCsv(texto), [texto]);
  useEffect(() => { setMapeo(filas.length ? adivinarMapeo(filas[0]) : null); }, [filas]);
  const resultado = useMemo(() => (mapeo && filas.length > 1 ? filasExtracto(filas.slice(1), mapeo) : null), [filas, mapeo]);
  const leerArchivo = async (f: File | undefined) => { if (f) setTexto(await f.text()); };
  const encabezado = filas[0] ?? [];
  const sel = (campo: keyof Mapeo, label: string, opcional = false) => (
    <label className="rec-field" htmlFor={`ex-${campo}`}><span>{label}</span>
      <select id={`ex-${campo}`} value={mapeo?.[campo] ?? ''} onChange={(e) => mapeo && setMapeo({ ...mapeo, [campo]: e.target.value === '' ? null : Number(e.target.value) })}>
        {opcional && <option value="">—</option>}
        {encabezado.map((h, i) => <option key={i} value={i}>{h || `Columna ${i + 1}`}</option>)}
      </select>
    </label>
  );
  const total = resultado?.lineas.reduce((s, l) => s + centavos(l.valor), 0) ?? 0;

  return (
    <section className="rec-panel">
      <div className="rec-panel-head cb-flush-head"><h2>Cargar extracto</h2><span className="rec-hint">CSV del banco o filas copiadas de Excel, con encabezado. Valores positivos: entra dinero; negativos o en columna de débitos: sale.</span></div>
      <div className="rec-actions">
        <label className="rec-file"><span className="rec-btn"><FileUp size={15} aria-hidden="true" /> Elegir archivo CSV</span>
          <input type="file" accept=".csv,.txt,text/csv,text/plain" aria-label="Archivo del extracto" onChange={(e) => void leerArchivo(e.target.files?.[0])} />
        </label>
        <span className="rec-hint">o pégalo abajo</span>
      </div>
      <label className="rec-field" htmlFor="ex-texto"><span>Contenido</span><textarea id="ex-texto" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={'Fecha;Descripción;Débito;Crédito\n01/12/2026;GMF 4X1000;4.000;\n02/12/2026;ABONO NOMINA;;1.000.000'} /></label>
      {mapeo && (
        <>
          <div className="rec-form-grid">
            {sel('fecha', 'Columna de fecha')}
            {sel('descripcion', 'Descripción')}
            {sel('referencia', 'Referencia', true)}
            {sel('valor', 'Valor con signo', true)}
            {mapeo.valor === null && sel('entradas', 'Entradas (créditos)', true)}
            {mapeo.valor === null && sel('salidas', 'Salidas (débitos)', true)}
          </div>
          {resultado && (
            <p className={`rec-callout ${resultado.errores.length ? 'warn' : 'good'}`}>
              {resultado.lineas.length} líneas válidas · neto {saldo(total / 100)}
              {resultado.errores.length > 0 && <span>{resultado.errores.length} filas no se cargarán: {resultado.errores.slice(0, 3).join('; ')}{resultado.errores.length > 3 ? '…' : ''}</span>}
            </p>
          )}
        </>
      )}
      <div className="rec-actions">
        <label className="pc-check"><input type="checkbox" checked={reemplazar} onChange={(e) => setReemplazar(e.target.checked)} /> Reemplazar el extracto ya cargado de este mes</label>
        <span className="rec-spacer" />
        <button type="button" className="rec-btn link" onClick={onCancel}>Cancelar</button>
        <button type="button" className="rec-btn primary" disabled={!resultado?.lineas.length} onClick={() => resultado && void onCargar(resultado.lineas, reemplazar)}>Cargar {resultado?.lineas.length ?? 0} líneas</button>
      </div>
    </section>
  );
};
